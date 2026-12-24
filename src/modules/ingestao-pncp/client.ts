import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import { safeExternalFetchJson } from "@/lib/security/ssrf";
import { sanitizeExternalUrl, sanitizePlainText } from "@/lib/security/sanitize";
import { classifyOpportunityNature } from "@/modules/matching/cnae-rules";
import type {
  PncpClient,
  PncpFetchPageParams,
  PncpFetchPageResult,
  PncpOpportunityNormalized,
} from "./types";

const pncpRawItemSchema = z.object({
  numeroControlePNCP: z.string().min(5).max(120),
  objetoCompra: z.string().nullable().optional(),
  valorTotalEstimado: z.number().nullable().optional(),
  dataPublicacaoPncp: z.string().nullable().optional(),
  dataEncerramentoProposta: z.string().nullable().optional(),
  modalidadeNome: z.string().nullable().optional(),
  linkSistemaOrigem: z.string().nullable().optional(),
  orgaoEntidade: z
    .object({
      cnpj: z.string().nullable().optional(),
      razaoSocial: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  unidadeOrgao: z
    .object({
      municipioNome: z.string().nullable().optional(),
      ufSigla: z.string().nullable().optional(),
      nomeUnidade: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});

const pncpPageResponseSchema = z.object({
  data: z.array(z.unknown()).default([]),
  totalRegistros: z.number().int().nonnegative().default(0),
  totalPaginas: z.number().int().nonnegative().default(0),
  numeroPagina: z.number().int().nonnegative().default(1),
});

function parseOptionalDate(raw: string | null | undefined): Date | null {
  if (!raw || !raw.trim()) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseOptionalValue(raw: number | null | undefined): number | null {
  // No PNCP, 0 ou null indica valor sigiloso/ausente — nunca inventar valor.
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) {
    return null;
  }
  return Math.round(raw * 100) / 100;
}

function detectExclusivoMeEpp(objeto: string, valorEstimado: number | null): boolean {
  const normalized = objeto.toLowerCase();
  if (
    normalized.includes("exclusiv") &&
    (normalized.includes("me/epp") ||
      normalized.includes("me e epp") ||
      normalized.includes("microempresa") ||
      normalized.includes("mei"))
  ) {
    return true;
  }
  // Apenas sinaliza quando há valor real informado e dentro do teto de R$ 80 mil (LC 123)
  return valorEstimado !== null && valorEstimado <= 80_000;
}

export function computeOpportunityContentHash(fields: {
  numeroControlePncp: string;
  objeto: string;
  valorEstimado: number | null;
  dataEncerramentoIso: string | null;
  linkSistemaOrigem: string | null;
}): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(fields))
    .digest("hex");
}

/**
 * Normaliza item bruto do PNCP preservando integridade:
 * - Nunca inventa prazo, valor ou link ausente (permanecem `null`).
 * - Classifica natureza (`material` / `servico` / `misto` / `indefinido`).
 * - Valida URL de origem estritamente como HTTPS.
 */
export function normalizePncpItem(raw: unknown): PncpOpportunityNormalized | null {
  const parsed = pncpRawItemSchema.safeParse(raw);
  if (!parsed.success) return null;

  const item = parsed.data;
  const numeroControlePncp = sanitizePlainText(item.numeroControlePNCP, 120);
  const objeto = sanitizePlainText(item.objetoCompra ?? "", 2000);
  const uf = sanitizePlainText(item.unidadeOrgao?.ufSigla ?? "", 2).toUpperCase();
  const municipio = sanitizePlainText(
    item.unidadeOrgao?.municipioNome ?? "Não informado",
    120,
  );
  const orgaoNome = sanitizePlainText(
    item.orgaoEntidade?.razaoSocial ??
      item.unidadeOrgao?.nomeUnidade ??
      "Órgão público",
    220,
  );

  if (!numeroControlePncp || !objeto || uf.length !== 2) {
    return null;
  }

  const valorEstimado = parseOptionalValue(item.valorTotalEstimado);
  const dataPublicacao = parseOptionalDate(item.dataPublicacaoPncp);
  const dataEncerramento = parseOptionalDate(item.dataEncerramentoProposta);
  const modalidade = item.modalidadeNome
    ? sanitizePlainText(item.modalidadeNome, 120)
    : null;
  const linkSistemaOrigem = sanitizeExternalUrl(item.linkSistemaOrigem);
  const nature = classifyOpportunityNature(objeto);

  const contentHash = computeOpportunityContentHash({
    numeroControlePncp,
    objeto,
    valorEstimado,
    dataEncerramentoIso: dataEncerramento ? dataEncerramento.toISOString() : null,
    linkSistemaOrigem,
  });

  return {
    numeroControlePncp,
    orgaoNome,
    orgaoCnpj: item.orgaoEntidade?.cnpj
      ? item.orgaoEntidade.cnpj.replace(/\D/g, "").slice(0, 14) || null
      : null,
    municipio,
    uf,
    objeto,
    nature,
    valorEstimado,
    dataPublicacao,
    dataEncerramento,
    modalidade,
    exclusivoMeEpp: detectExclusivoMeEpp(objeto, valorEstimado),
    linkSistemaOrigem,
    contentHash,
    rawEssential: {
      numeroControlePNCP: numeroControlePncp,
      nature,
      modalidade,
      uf,
      municipio,
      valorEstimado,
      dataEncerramento: dataEncerramento?.toISOString() ?? null,
    },
  };
}

/**
 * Cliente oficial de consulta do PNCP protegido pelo wrapper anti-SSRF.
 * A API pública do PNCP não filtra por CNAE ou palavra-chave; coletamos por UF
 * e aplicamos o matching preciso internamente.
 */
export class OfficialPncpClient implements PncpClient {
  async fetchOpenProposalsPage(
    params: PncpFetchPageParams,
  ): Promise<PncpFetchPageResult> {
    const tamanhoPagina = Math.min(Math.max(params.tamanhoPagina ?? 50, 10), 50);
    const search = new URLSearchParams({
      dataFinal: params.dataFinalYyyymmdd,
      uf: params.uf.toUpperCase(),
      pagina: String(Math.max(1, params.pagina)),
      tamanhoPagina: String(tamanhoPagina),
    });

    const url = `https://pncp.gov.br/api/consulta/v1/contratacoes/proposta?${search.toString()}`;
    const res = await safeExternalFetchJson(url, {
      timeoutMs: 8000,
      maxBytes: 2_097_152, // 2 MB por página
      allowedHosts: ["pncp.gov.br"],
    });

    if (!res.ok || !res.data) {
      throw new Error(`PNCP retornou status ${res.status} na página ${params.pagina}.`);
    }

    const parsedPage = pncpPageResponseSchema.safeParse(res.data);
    if (!parsedPage.success) {
      throw new Error("Formato inesperado na resposta de paginação do PNCP.");
    }

    const items: PncpOpportunityNormalized[] = [];
    for (const rawItem of parsedPage.data.data) {
      const normalized = normalizePncpItem(rawItem);
      if (normalized) items.push(normalized);
    }

    return {
      items,
      totalPaginas: parsedPage.data.totalPaginas,
      paginaAtual: parsedPage.data.numeroPagina || params.pagina,
      totalRegistros: parsedPage.data.totalRegistros,
    };
  }
}
