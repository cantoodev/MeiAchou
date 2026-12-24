import "server-only";
import { and, desc, eq, gte, inArray, isNull, ne, or } from "drizzle-orm";
import { getDb, getOptionalDb, schema } from "@/db";
import { requireCompanyMember } from "@/lib/security/session";
import { SecurityHttpError } from "@/lib/security/auth-guard";
import { logSecurityEvent } from "@/lib/security/audit";
import { DEFAULT_CNAE_TERM_RULES } from "./cnae-rules";
import { evaluateOpportunityMatch } from "./engine";
import type {
  CnaeNature,
  CnaeTermRule,
  CompanyMatchProfile,
  OpportunityCandidate,
} from "./types";
import type { CompanyPorte } from "@/modules/consulta-cnpj/types";
import type { OpportunityNature } from "@/modules/ingestao-pncp/types";

export async function loadActiveCnaeRules(): Promise<CnaeTermRule[]> {
  const db = getOptionalDb();
  if (!db) return [...DEFAULT_CNAE_TERM_RULES];

  const rows = await db
    .select()
    .from(schema.cnaeTermRules)
    .where(eq(schema.cnaeTermRules.active, true));

  const customRules: CnaeTermRule[] = rows.map((row) => ({
    cnaeCode: row.cnaeCode,
    segment:
      row.segment === "fornecedores_recorrentes"
        ? "fornecedores_recorrentes"
        : "manutencao_reparos_pintura",
    nature:
      row.nature === "material" || row.nature === "misto"
        ? (row.nature as CnaeNature)
        : "servico",
    positiveTerms: row.positiveTerms,
    negativeTerms: row.negativeTerms,
  }));

  const merged = new Map<string, CnaeTermRule>();
  for (const def of DEFAULT_CNAE_TERM_RULES) merged.set(def.cnaeCode, def);
  for (const custom of customRules) merged.set(custom.cnaeCode, custom);

  return Array.from(merged.values());
}

export interface PersistMatchesSummary {
  companyId: string;
  evaluatedCount: number;
  persistedCount: number;
  valeCount: number;
  avalieCount: number;
  ignoreCount: number;
}

/**
 * Recalcula e persiste matches de uma empresa contra oportunidades ABERTAS da sua UF no Neon.
 * Preserva o status de feedback do usuário (`interested`, `ignored`, `submitted`, etc.).
 */
export async function computeAndPersistMatchesForCompany(
  companyId: string,
  limitOpportunities = 500,
): Promise<PersistMatchesSummary> {
  const db = getDb();
  const now = new Date();

  const company = await db.query.companies.findFirst({
    where: eq(schema.companies.id, companyId),
  });
  if (!company) {
    throw new SecurityHttpError(404, "COMPANY_NOT_FOUND", "Empresa não encontrada.");
  }

  const [cnaes, docs, membership, rules, openOpportunities] = await Promise.all([
    db.query.companyCnaes.findMany({
      where: eq(schema.companyCnaes.companyId, companyId),
    }),
    db.query.documents.findMany({
      where: and(
        eq(schema.documents.companyId, companyId),
        ne(schema.documents.status, "valid"),
      ),
    }),
    db.query.companyMemberships.findFirst({
      where: eq(schema.companyMemberships.companyId, companyId),
    }),
    loadActiveCnaeRules(),
    db
      .select()
      .from(schema.opportunities)
      .where(
        and(
          eq(schema.opportunities.uf, company.uf),
          or(
            isNull(schema.opportunities.dataEncerramento),
            gte(schema.opportunities.dataEncerramento, now),
          ),
        ),
      )
      .orderBy(desc(schema.opportunities.createdAt))
      .limit(Math.min(Math.max(limitOpportunities, 1), 500)),
  ]);

  const ownerProfile = membership
    ? await db.query.userProfiles.findFirst({
        where: eq(schema.userProfiles.userId, membership.userId),
      })
    : null;

  const prefs = ownerProfile?.preferences;
  const companyProfile: CompanyMatchProfile = {
    uf: company.uf,
    municipio: company.municipio,
    porte: company.porte as CompanyPorte,
    cnaeCodes: cnaes.map((c) => c.code),
    cnaeDescriptions: cnaes.map((c) => c.description),
    radiusKm: prefs?.radiusKm ?? 80,
    minValue: prefs?.minValue ?? null,
    maxValue: prefs?.maxValue ?? null,
    includedTerms: prefs?.includedTerms ?? [],
    excludedTerms: prefs?.excludedTerms ?? [],
    expiredDocsCount: docs.length,
  };

  let persistedCount = 0;
  let valeCount = 0;
  let avalieCount = 0;
  let ignoreCount = 0;

  for (const opp of openOpportunities) {
    const rawEssential = (opp.rawEssential ?? {}) as { nature?: OpportunityNature };
    const candidate: OpportunityCandidate = {
      numeroControlePncp: opp.numeroControlePncp,
      uf: opp.uf,
      municipio: opp.municipio,
      objeto: opp.objeto,
      nature: rawEssential.nature,
      valorEstimado: opp.valorEstimado !== null ? Number(opp.valorEstimado) : null,
      dataEncerramento: opp.dataEncerramento,
      linkSistemaOrigem: opp.linkSistemaOrigem,
      exclusivoMeEpp: opp.exclusivoMeEpp,
    };

    const evaluation = evaluateOpportunityMatch(companyProfile, candidate, rules, now);

    if (evaluation.semaforo === "vale") valeCount += 1;
    else if (evaluation.semaforo === "avalie") avalieCount += 1;
    else ignoreCount += 1;

    await db
      .insert(schema.matches)
      .values({
        companyId,
        opportunityId: opp.id,
        score: evaluation.score,
        semaforo: evaluation.semaforo,
        reasons: evaluation.reasons,
        status: "new",
      })
      .onConflictDoUpdate({
        target: [schema.matches.companyId, schema.matches.opportunityId],
        set: {
          score: evaluation.score,
          semaforo: evaluation.semaforo,
          reasons: evaluation.reasons,
          updatedAt: new Date(),
        },
      });

    persistedCount += 1;
  }

  return {
    companyId,
    evaluatedCount: openOpportunities.length,
    persistedCount,
    valeCount,
    avalieCount,
    ignoreCount,
  };
}

export interface BatchRecomputeSummary {
  companiesProcessed: number;
  totalEvaluated: number;
  totalVale: number;
  errors: Array<{ companyId: string; message: string }>;
}

/**
 * Recalcula matches em lote após ingestão horária do PNCP para empresas ativas
 * nas UFs sincronizadas, mantendo o Radar sempre atualizado.
 */
export async function recomputeMatchesForActiveCompanies(options?: {
  ufs?: readonly string[];
  maxCompanies?: number;
  limitOpportunitiesPerCompany?: number;
}): Promise<BatchRecomputeSummary> {
  const db = getOptionalDb();
  if (!db) {
    return { companiesProcessed: 0, totalEvaluated: 0, totalVale: 0, errors: [] };
  }

  const maxCompanies = Math.min(Math.max(options?.maxCompanies ?? 25, 1), 100);
  const limitOpportunities = options?.limitOpportunitiesPerCompany ?? 300;
  const cleanUfs = (options?.ufs ?? [])
    .map((u) => u.trim().toUpperCase())
    .filter((u) => u.length === 2);

  const companyRows = await db
    .select({ id: schema.companies.id })
    .from(schema.companies)
    .where(cleanUfs.length > 0 ? inArray(schema.companies.uf, cleanUfs) : undefined)
    .orderBy(desc(schema.companies.updatedAt))
    .limit(maxCompanies);

  let companiesProcessed = 0;
  let totalEvaluated = 0;
  let totalVale = 0;
  const errors: Array<{ companyId: string; message: string }> = [];

  for (const row of companyRows) {
    try {
      const summary = await computeAndPersistMatchesForCompany(row.id, limitOpportunities);
      companiesProcessed += 1;
      totalEvaluated += summary.evaluatedCount;
      totalVale += summary.valeCount;
    } catch (error) {
      errors.push({
        companyId: row.id,
        message: error instanceof Error ? error.message.slice(0, 180) : "Erro no recálculo",
      });
    }
  }

  return { companiesProcessed, totalEvaluated, totalVale, errors };
}

export type MatchFeedbackResponse =
  | "interested"
  | "wrong_city"
  | "low_value"
  | "wrong_service";

export type MatchOutcome = "submitted" | "won" | "lost";

/**
 * Registra feedback do cliente com verificação dupla de isolamento multi-tenant.
 */
export async function recordMatchFeedback(input: {
  userId: string;
  companyId: string;
  matchId: string;
  response: MatchFeedbackResponse;
  channel: "web" | "whatsapp" | "email";
}): Promise<void> {
  await requireCompanyMember(input.userId, input.companyId);

  const db = getDb();
  const match = await db.query.matches.findFirst({
    where: and(
      eq(schema.matches.id, input.matchId),
      eq(schema.matches.companyId, input.companyId),
    ),
    columns: { id: true },
  });

  if (!match) {
    throw new SecurityHttpError(
      404,
      "MATCH_NOT_FOUND",
      "Oportunidade não encontrada para esta empresa.",
    );
  }

  await db.insert(schema.feedback).values({
    matchId: input.matchId,
    companyId: input.companyId,
    response: input.response,
    channel: input.channel,
  });

  const nextStatus = input.response === "interested" ? "interested" : "ignored";
  await db
    .update(schema.matches)
    .set({ status: nextStatus, updatedAt: new Date() })
    .where(eq(schema.matches.id, input.matchId));

  logSecurityEvent({
    action: "match.feedback_recorded",
    outcome: "allow",
    actorId: input.userId,
    companyId: input.companyId,
    metadata: { response: input.response, channel: input.channel },
  });
}

/**
 * Registra o desfecho da disputa (enviou proposta / ganhou / perdeu),
 * alimentando a métrica norte do produto com isolamento multi-tenant.
 */
export async function recordMatchOutcome(input: {
  userId: string;
  companyId: string;
  matchId: string;
  outcome: MatchOutcome;
}): Promise<void> {
  await requireCompanyMember(input.userId, input.companyId);

  const db = getDb();
  const match = await db.query.matches.findFirst({
    where: and(
      eq(schema.matches.id, input.matchId),
      eq(schema.matches.companyId, input.companyId),
    ),
    columns: { id: true },
  });

  if (!match) {
    throw new SecurityHttpError(
      404,
      "MATCH_NOT_FOUND",
      "Oportunidade não encontrada para esta empresa.",
    );
  }

  await db
    .update(schema.matches)
    .set({ status: input.outcome, updatedAt: new Date() })
    .where(eq(schema.matches.id, input.matchId));

  logSecurityEvent({
    action: "match.outcome_recorded",
    outcome: "allow",
    actorId: input.userId,
    companyId: input.companyId,
    metadata: { matchId: input.matchId, outcome: input.outcome },
  });
}
