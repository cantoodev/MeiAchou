import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireCompanyMember } from "@/lib/security/session";
import { SecurityHttpError } from "@/lib/security/auth-guard";
import { safeExternalFetchJson } from "@/lib/security/ssrf";
import {
  buildPncpPublicUrl,
  normalizePncpDetailFiles,
  normalizePncpDetailItems,
  parseNumeroControlePncp,
  type NormalizedPncpDetailFile,
  type NormalizedPncpDetailItem,
} from "./details-parser";

export interface OpportunityDetailsView {
  matchId: string;
  opportunityId: string;
  numeroControlePncp: string;
  officialPncpUrl: string | null;
  linkSistemaOrigem: string | null;
  items: NormalizedPncpDetailItem[];
  files: NormalizedPncpDetailFile[];
  fromCache: boolean;
  pncpWarning: string | null;
}

/**
 * Busca itens e arquivos oficiais do PNCP sob demanda (lazy-load + cache no Neon),
 * evitando baixar documentos de oportunidades que nenhum cliente abriu.
 */
export async function getOpportunityDetailsForCompany(input: {
  userId: string;
  companyId: string;
  matchId: string;
}): Promise<OpportunityDetailsView> {
  await requireCompanyMember(input.userId, input.companyId);

  const db = getDb();
  const rows = await db
    .select({
      matchId: schema.matches.id,
      opportunityId: schema.opportunities.id,
      numeroControlePncp: schema.opportunities.numeroControlePncp,
      linkSistemaOrigem: schema.opportunities.linkSistemaOrigem,
    })
    .from(schema.matches)
    .innerJoin(
      schema.opportunities,
      eq(schema.matches.opportunityId, schema.opportunities.id),
    )
    .where(
      and(
        eq(schema.matches.id, input.matchId),
        eq(schema.matches.companyId, input.companyId),
      ),
    )
    .limit(1);

  const found = rows[0];
  if (!found) {
    throw new SecurityHttpError(
      404,
      "MATCH_NOT_FOUND",
      "Oportunidade não encontrada para esta empresa.",
    );
  }

  const parsedControl = parseNumeroControlePncp(found.numeroControlePncp);
  const officialPncpUrl = parsedControl ? buildPncpPublicUrl(parsedControl) : null;

  const [cachedItems, cachedFiles] = await Promise.all([
    db
      .select()
      .from(schema.opportunityItems)
      .where(eq(schema.opportunityItems.opportunityId, found.opportunityId))
      .orderBy(asc(schema.opportunityItems.itemNumber)),
    db
      .select()
      .from(schema.opportunityFiles)
      .where(eq(schema.opportunityFiles.opportunityId, found.opportunityId)),
  ]);

  if (cachedItems.length > 0 || cachedFiles.length > 0) {
    return {
      matchId: found.matchId,
      opportunityId: found.opportunityId,
      numeroControlePncp: found.numeroControlePncp,
      officialPncpUrl,
      linkSistemaOrigem: found.linkSistemaOrigem,
      items: cachedItems.map((it) => ({
        itemNumber: it.itemNumber,
        description: it.description,
        quantity: it.quantity !== null ? Number(it.quantity) : null,
        unit: it.unit,
        unitValue: it.unitValue !== null ? Number(it.unitValue) : null,
        totalValue: it.totalValue !== null ? Number(it.totalValue) : null,
      })),
      files: cachedFiles.map((f) => ({
        title: f.title,
        fileType: f.fileType,
        officialUrl: f.officialUrl,
      })),
      fromCache: true,
      pncpWarning: null,
    };
  }

  if (!parsedControl) {
    return {
      matchId: found.matchId,
      opportunityId: found.opportunityId,
      numeroControlePncp: found.numeroControlePncp,
      officialPncpUrl: null,
      linkSistemaOrigem: found.linkSistemaOrigem,
      items: [],
      files: [],
      fromCache: false,
      pncpWarning:
        "Código de controle PNCP fora do padrão esperado para consulta automática de itens.",
    };
  }

  const basePath = `https://pncp.gov.br/api/pncp/v1/orgaos/${parsedControl.cnpj}/compras/${parsedControl.ano}/${parsedControl.sequencial}`;
  const [itemsRes, filesRes] = await Promise.allSettled([
    safeExternalFetchJson<unknown>(`${basePath}/itens?pagina=1&tamanhoPagina=50`, {
      timeoutMs: 7000,
      maxBytes: 2_097_152,
      allowedHosts: ["pncp.gov.br"],
    }),
    safeExternalFetchJson<unknown>(`${basePath}/arquivos`, {
      timeoutMs: 7000,
      maxBytes: 1_048_576,
      allowedHosts: ["pncp.gov.br"],
    }),
  ]);

  const items =
    itemsRes.status === "fulfilled" && itemsRes.value.ok
      ? normalizePncpDetailItems(itemsRes.value.data)
      : [];

  const files =
    filesRes.status === "fulfilled" && filesRes.value.ok
      ? normalizePncpDetailFiles(filesRes.value.data)
      : [];

  let pncpWarning: string | null = null;
  if (itemsRes.status === "rejected" && filesRes.status === "rejected") {
    pncpWarning =
      "O PNCP não respondeu agora. Use o link oficial abaixo para conferir o edital direto no portal.";
  }

  if (items.length > 0) {
    await db.insert(schema.opportunityItems).values(
      items.map((it) => ({
        opportunityId: found.opportunityId,
        itemNumber: it.itemNumber,
        description: it.description,
        quantity: it.quantity !== null ? String(it.quantity) : null,
        unit: it.unit,
        unitValue: it.unitValue !== null ? String(it.unitValue) : null,
        totalValue: it.totalValue !== null ? String(it.totalValue) : null,
      })),
    );
  }

  if (files.length > 0) {
    await db.insert(schema.opportunityFiles).values(
      files.map((f) => ({
        opportunityId: found.opportunityId,
        title: f.title,
        fileType: f.fileType,
        officialUrl: f.officialUrl,
      })),
    );
  }

  return {
    matchId: found.matchId,
    opportunityId: found.opportunityId,
    numeroControlePncp: found.numeroControlePncp,
    officialPncpUrl,
    linkSistemaOrigem: found.linkSistemaOrigem,
    items,
    files,
    fromCache: false,
    pncpWarning,
  };
}
