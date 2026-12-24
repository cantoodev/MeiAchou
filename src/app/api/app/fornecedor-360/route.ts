import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { toSafeErrorResponse } from "@/lib/security/auth-guard";
import { safeExternalFetchJson } from "@/lib/security/ssrf";
import { listCompanyDocuments } from "@/modules/documentos/service";
import {
  computeReadiness360Score,
  parseBrasilApiEnrichment,
  type BrasilApiEnrichment,
} from "@/modules/fornecedor/profile360";

interface SanctionsCheckResult {
  mode: "live_api" | "manual_link";
  ceisCount: number | null;
  cnepCount: number | null;
  checkedAt: string | null;
  note: string;
  officialLinks: {
    ceis: string;
    cnep: string;
    tcuConsolidada: string;
  };
}

async function fetchLiveBrasilApi(
  cnpj: string,
  fallbackPorte: string,
): Promise<BrasilApiEnrichment | null> {
  try {
    const res = await safeExternalFetchJson<unknown>(
      `https://brasilapi.com.br/api/cnpj/v1/${encodeURIComponent(cnpj)}`,
      { timeoutMs: 4000, maxBytes: 512_000 },
    );
    if (!res.ok || !res.data) return null;
    return parseBrasilApiEnrichment(res.data, fallbackPorte);
  } catch {
    return null;
  }
}

async function checkPublicSanctions(cnpj: string): Promise<SanctionsCheckResult> {
  const officialLinks = {
    ceis: `https://portaldatransparencia.gov.br/sancoes/ceis?ordenarPor=nomeSancionado&direcao=asc&cpfCnpj=${encodeURIComponent(cnpj)}`,
    cnep: `https://portaldatransparencia.gov.br/sancoes/cnep?ordenarPor=nomeSancionado&direcao=asc&cpfCnpj=${encodeURIComponent(cnpj)}`,
    tcuConsolidada: "https://certidoes-apf.apps.tcu.gov.br/",
  };

  const apiKey = process.env.TRANSPARENCIA_API_KEY?.trim();
  if (!apiKey) {
    return {
      mode: "manual_link",
      ceisCount: null,
      cnepCount: null,
      checkedAt: null,
      note: "Consulta automática via API do Portal da Transparência pronta para ativar com TRANSPARENCIA_API_KEY. Use os links oficiais abaixo para emissão imediata.",
      officialLinks,
    };
  }

  try {
    const headers = { "chave-api-dados": apiKey };
    const [ceisRes, cnepRes] = await Promise.all([
      safeExternalFetchJson<unknown[]>(
        `https://api.portaldatransparencia.gov.br/api-de-dados/ceis?cnpjSancionado=${encodeURIComponent(cnpj)}&pagina=1`,
        { timeoutMs: 4500, maxBytes: 512_000, headers },
      ),
      safeExternalFetchJson<unknown[]>(
        `https://api.portaldatransparencia.gov.br/api-de-dados/cnep?cnpjSancionado=${encodeURIComponent(cnpj)}&pagina=1`,
        { timeoutMs: 4500, maxBytes: 512_000, headers },
      ),
    ]);

    const ceisCount = ceisRes.ok && Array.isArray(ceisRes.data) ? ceisRes.data.length : null;
    const cnepCount = cnepRes.ok && Array.isArray(cnepRes.data) ? cnepRes.data.length : null;

    if (ceisCount === null && cnepCount === null) {
      return {
        mode: "manual_link",
        ceisCount: null,
        cnepCount: null,
        checkedAt: null,
        note: "Portal da Transparência não respondeu a tempo. Confira pelos links oficiais abaixo.",
        officialLinks,
      };
    }

    return {
      mode: "live_api",
      ceisCount: ceisCount ?? 0,
      cnepCount: cnepCount ?? 0,
      checkedAt: new Date().toISOString(),
      note:
        (ceisCount ?? 0) + (cnepCount ?? 0) === 0
          ? "Nenhum apontamento retornado no CEIS e CNEP na consulta de hoje. Para habilitação formal, emita a Certidão Consolidada do TCU."
          : "Foram encontrados apontamentos no Portal da Transparência. Verifique os detalhes diretamente nos links oficiais.",
      officialLinks,
    };
  } catch {
    return {
      mode: "manual_link",
      ceisCount: null,
      cnepCount: null,
      checkedAt: null,
      note: "Falha momentânea ao consultar a API do Portal da Transparência. Use os links oficiais abaixo.",
      officialLinks,
    };
  }
}

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(request.url);
    const validId = z.string().uuid().safeParse(searchParams.get("companyId"));

    if (!validId.success) {
      return NextResponse.json(
        { error: "Empresa inválida.", code: "INVALID_COMPANY_ID" },
        { status: 400 },
      );
    }

    const companyId = validId.data;
    await requireCompanyMember(user.id, companyId);

    const db = getDb();
    const [company, cnaes, docs, matchRows, contractRows] = await Promise.all([
      db.query.companies.findFirst({
        where: eq(schema.companies.id, companyId),
      }),
      db
        .select({
          code: schema.companyCnaes.code,
          description: schema.companyCnaes.description,
          isPrimary: schema.companyCnaes.isPrimary,
        })
        .from(schema.companyCnaes)
        .where(eq(schema.companyCnaes.companyId, companyId))
        .orderBy(desc(schema.companyCnaes.isPrimary)),
      listCompanyDocuments(user.id, companyId),
      db
        .select({ status: schema.matches.status })
        .from(schema.matches)
        .where(eq(schema.matches.companyId, companyId)),
      db
        .select({ status: schema.contracts.status })
        .from(schema.contracts)
        .where(eq(schema.contracts.companyId, companyId)),
    ]);

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    const [enrichment, sanctions] = await Promise.all([
      fetchLiveBrasilApi(company.cnpj, company.porte),
      checkPublicSanctions(company.cnpj),
    ]);

    const validDocsCount = docs.filter((d) => d.status === "valid").length;
    const submittedMatchesCount = matchRows.filter(
      (m) => m.status === "submitted" || m.status === "won" || m.status === "lost",
    ).length;
    const wonMatchesCount = matchRows.filter((m) => m.status === "won").length;
    const activeContractsCount = contractRows.filter(
      (c) => c.status === "ativo" || c.status === "renovado",
    ).length;

    const totalSanctions =
      sanctions.mode === "live_api"
        ? (sanctions.ceisCount ?? 0) + (sanctions.cnepCount ?? 0)
        : null;

    const readiness = computeReadiness360Score({
      situacaoCadastral: company.situacaoCadastral,
      porte: company.porte,
      cnaeCount: cnaes.length,
      validDocsCount,
      totalDocsCount: docs.length,
      submittedMatchesCount,
      wonMatchesCount,
      activeContractsCount,
      sanctionsCount: totalSanctions,
    });

    return NextResponse.json(
      {
        company: {
          id: company.id,
          cnpj: company.cnpj,
          razaoSocial: company.razaoSocial,
          nomeFantasia: company.nomeFantasia,
          municipio: company.municipio,
          uf: company.uf,
          porte: company.porte,
          situacaoCadastral: company.situacaoCadastral,
          source: company.source,
        },
        enrichment,
        cnaes,
        documentsSummary: {
          valid: validDocsCount,
          total: docs.length,
        },
        historySummary: {
          totalMatches: matchRows.length,
          submitted: submittedMatchesCount,
          won: wonMatchesCount,
          activeContracts: activeContractsCount,
        },
        sanctions,
        readiness,
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
