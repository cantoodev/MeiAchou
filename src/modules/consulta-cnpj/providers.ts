import "server-only";
import { z } from "zod";
import { safeExternalFetchJson } from "@/lib/security/ssrf";
import { sanitizePlainText } from "@/lib/security/sanitize";
import type { CnpjProvider, CompanyLookupResult, CompanyPorte } from "./types";

const rawCnpjResponseSchema = z.object({
  cnpj: z.string().optional(),
  razao_social: z.string().min(1),
  nome_fantasia: z.string().nullable().optional(),
  municipio: z.string().min(1),
  uf: z.string().min(2).max(2),
  porte: z.string().nullable().optional(),
  opcao_pelo_mei: z.boolean().nullable().optional(),
  descricao_situacao_cadastral: z.string().nullable().optional(),
  cnae_fiscal: z.union([z.number(), z.string()]).nullable().optional(),
  cnae_fiscal_descricao: z.string().nullable().optional(),
  cnaes_secundarios: z
    .array(
      z.object({
        codigo: z.union([z.number(), z.string()]),
        descricao: z.string(),
      }),
    )
    .nullable()
    .optional(),
});

function normalizePorte(
  rawPorte: string | null | undefined,
  opcaoMei: boolean | null | undefined,
): CompanyPorte {
  if (opcaoMei === true) return "MEI";
  const upper = (rawPorte ?? "").toUpperCase();
  if (upper.includes("MEI")) return "MEI";
  if (upper.includes("MICRO EMPRESA") || upper === "ME") return "ME";
  if (upper.includes("PEQUENO PORTE") || upper === "EPP") return "EPP";
  return "OUTRO";
}

function normalizeCnaeCode(code: string | number): string {
  return String(code).replace(/\D/g, "").padStart(7, "0").slice(0, 7);
}

function parseProviderPayload(
  cnpjDigits: string,
  payload: unknown,
  source: "brasilapi" | "minhareceita",
): CompanyLookupResult | null {
  const parsed = rawCnpjResponseSchema.safeParse(payload);
  if (!parsed.success) return null;

  const data = parsed.data;
  const cnaes: CompanyLookupResult["cnaes"] = [];

  if (data.cnae_fiscal) {
    cnaes.push({
      code: normalizeCnaeCode(data.cnae_fiscal),
      description: sanitizePlainText(data.cnae_fiscal_descricao ?? "CNAE principal", 200),
      isPrimary: true,
    });
  }

  for (const sec of data.cnaes_secundarios ?? []) {
    const code = normalizeCnaeCode(sec.codigo);
    if (!code || code === "0000000") continue;
    if (cnaes.some((c) => c.code === code)) continue;
    cnaes.push({
      code,
      description: sanitizePlainText(sec.descricao, 200),
      isPrimary: false,
    });
  }

  return {
    cnpj: cnpjDigits,
    razaoSocial: sanitizePlainText(data.razao_social, 200),
    nomeFantasia: data.nome_fantasia ? sanitizePlainText(data.nome_fantasia, 200) : null,
    municipio: sanitizePlainText(data.municipio, 120),
    uf: sanitizePlainText(data.uf, 2).toUpperCase(),
    porte: normalizePorte(data.porte, data.opcao_pelo_mei),
    situacaoCadastral: sanitizePlainText(
      data.descricao_situacao_cadastral ?? "NAO_INFORMADA",
      60,
    ).toUpperCase(),
    cnaes,
    source,
    fetchedAt: new Date().toISOString(),
  };
}

export class BrasilApiCnpjProvider implements CnpjProvider {
  readonly name = "brasilapi" as const;

  async lookup(cnpjDigits: string): Promise<CompanyLookupResult | null> {
    const url = `https://brasilapi.com.br/api/cnpj/v1/${cnpjDigits}`;
    const res = await safeExternalFetchJson(url, {
      timeoutMs: 4000,
      allowedHosts: ["brasilapi.com.br"],
    });
    if (!res.ok || !res.data) return null;
    return parseProviderPayload(cnpjDigits, res.data, this.name);
  }
}

export class MinhaReceitaCnpjProvider implements CnpjProvider {
  readonly name = "minhareceita" as const;

  async lookup(cnpjDigits: string): Promise<CompanyLookupResult | null> {
    const url = `https://minhareceita.org/${cnpjDigits}`;
    const res = await safeExternalFetchJson(url, {
      timeoutMs: 4000,
      allowedHosts: ["minhareceita.org"],
    });
    if (!res.ok || !res.data) return null;
    return parseProviderPayload(cnpjDigits, res.data, this.name);
  }
}
