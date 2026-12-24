import "server-only";
import { eq } from "drizzle-orm";
import { getOptionalDb, schema } from "@/db";
import { isValidCnpj, maskCnpjForLog, stripCnpj } from "@/lib/security/cnpj";
import { logSecurityEvent } from "@/lib/security/audit";
import { BrasilApiCnpjProvider, MinhaReceitaCnpjProvider } from "./providers";
import type { CnpjProvider, CompanyLookupResult, CompanyPorte } from "./types";

const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias

const defaultProviders: readonly CnpjProvider[] = [
  new BrasilApiCnpjProvider(),
  new MinhaReceitaCnpjProvider(),
];

export async function lookupCompanyByCnpj(
  rawCnpj: string,
  providers: readonly CnpjProvider[] = defaultProviders,
): Promise<CompanyLookupResult | null> {
  const cnpjDigits = stripCnpj(rawCnpj);
  if (!isValidCnpj(cnpjDigits)) {
    return null;
  }

  // 1. Tenta cache no Neon Postgres antes de chamar API externa
  const db = getOptionalDb();
  if (db) {
    const cached = await db.query.companies.findFirst({
      where: eq(schema.companies.cnpj, cnpjDigits),
    });

    if (cached && Date.now() - cached.fetchedAt.getTime() < CACHE_TTL_MS) {
      const cnaes = await db.query.companyCnaes.findMany({
        where: eq(schema.companyCnaes.companyId, cached.id),
      });

      return {
        cnpj: cached.cnpj,
        razaoSocial: cached.razaoSocial,
        nomeFantasia: cached.nomeFantasia,
        municipio: cached.municipio,
        uf: cached.uf,
        porte: cached.porte as CompanyPorte,
        situacaoCadastral: cached.situacaoCadastral,
        cnaes: cnaes.map((c) => ({
          code: c.code,
          description: c.description,
          isPrimary: c.isPrimary,
        })),
        source: "cache",
        fetchedAt: cached.fetchedAt.toISOString(),
      };
    }
  }

  // 2. Consulta provedores em ordem com fallback
  let result: CompanyLookupResult | null = null;
  for (const provider of providers) {
    try {
      const found = await provider.lookup(cnpjDigits);
      if (found) {
        result = found;
        break;
      }
    } catch {
      logSecurityEvent({
        action: "cnpj.provider_error",
        outcome: "error",
        metadata: {
          provider: provider.name,
          cnpj: maskCnpjForLog(cnpjDigits),
        },
      });
    }
  }

  if (!result) return null;

  // 3. Persiste cache atualizado no Neon (se conectado)
  if (db) {
    const [saved] = await db
      .insert(schema.companies)
      .values({
        cnpj: result.cnpj,
        razaoSocial: result.razaoSocial,
        nomeFantasia: result.nomeFantasia,
        municipio: result.municipio,
        uf: result.uf,
        porte: result.porte,
        situacaoCadastral: result.situacaoCadastral,
        source: result.source,
        fetchedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.companies.cnpj,
        set: {
          razaoSocial: result.razaoSocial,
          nomeFantasia: result.nomeFantasia,
          municipio: result.municipio,
          uf: result.uf,
          porte: result.porte,
          situacaoCadastral: result.situacaoCadastral,
          source: result.source,
          fetchedAt: new Date(),
          updatedAt: new Date(),
        },
      })
      .returning({ id: schema.companies.id });

    if (saved && result.cnaes.length > 0) {
      for (const cnae of result.cnaes) {
        await db
          .insert(schema.companyCnaes)
          .values({
            companyId: saved.id,
            code: cnae.code,
            description: cnae.description,
            isPrimary: cnae.isPrimary,
          })
          .onConflictDoNothing();
      }
    }
  }

  return result;
}
