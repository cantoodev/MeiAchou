import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { logSecurityEvent } from "@/lib/security/audit";
import { loadActiveCnaeRules } from "@/modules/matching/service";
import {
  PLAN_CATALOG,
  comparePlans,
  resolveEffectivePlan,
  type PlanId,
  type SubscriptionStatus,
} from "@/modules/planos/entitlements";

const termSchema = z
  .string()
  .min(2)
  .max(80)
  .transform((val) => sanitizePlainText(val, 80));

export const upsertCnaeRuleSchema = z.object({
  cnaeCode: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length === 7, "CNAE deve conter exatamente 7 dígitos."),
  segment: z.enum(["manutencao_reparos_pintura", "fornecedores_recorrentes"]),
  nature: z.enum(["material", "servico", "misto"]),
  positiveTerms: z.array(termSchema).min(1).max(40),
  negativeTerms: z.array(termSchema).max(60).default([]),
  active: z.boolean().default(true),
});

export type UpsertCnaeRuleInput = z.infer<typeof upsertCnaeRuleSchema>;

export const adminUpdatePlanSchema = z.object({
  companyId: z.string().uuid("ID da empresa inválido."),
  userId: z.string().min(1, "ID do usuário obrigatório."),
  plan: z.enum(["free", "essencial", "pronto_para_disputar", "assessoria"]),
  status: z.enum(["active", "trialing", "inactive", "past_due", "cancelled"]),
  durationDays: z.number().int().min(1).max(365).default(30),
  paymentMethod: z.enum(["pix_automatico", "card"]).nullable().optional(),
});

export type AdminUpdatePlanInput = z.infer<typeof adminUpdatePlanSchema>;

export const adminUpdateContactSchema = z.object({
  userId: z.string().min(1, "ID do usuário obrigatório."),
  whatsapp: z
    .string()
    .trim()
    .max(24)
    .transform((val) => val.replace(/\D/g, "").slice(0, 15)),
});

export interface AdminMatchRow {
  id: string;
  score: number;
  semaforo: string;
  status: string;
  reasons: string[];
  companyId: string;
  companyName: string;
  companyCity: string;
  opportunityControl: string;
  opportunityObject: string;
  opportunityCity: string;
  opportunityValue: string | null;
  opportunityDeadline: string | null;
  updatedAt: string;
}

export interface AdminOverviewData {
  metrics: {
    opportunitiesMg: number;
    totalMatches: number;
    interestedCount: number;
    ignoredCount: number;
    precisionPercent: number | null;
  };
  funnel: {
    companiesRegistered: number;
    accountsCreated: number;
    activeSubscriptions: number;
    interestedMatches: number;
    submittedProposals: number;
    wonProposals: number;
  };
  recentRuns: Array<{
    id: string;
    source: string;
    status: string;
    fetchedCount: number;
    insertedCount: number;
    updatedCount: number;
    startedAt: string;
  }>;
  matches: AdminMatchRow[];
}

export interface AdminCompanyCardItem {
  id: string;
  displayName: string;
  isAssessoriaGroup: boolean;
  linkedCompaniesCount: number;
  linkedCompanies: Array<{
    id: string;
    cnpj: string;
    razaoSocial: string;
    municipio: string;
    uf: string;
  }>;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  municipio: string;
  uf: string;
  porte: string;
  situacaoCadastral: string;
  createdAt: string;
  ownerUserId: string | null;
  ownerName: string;
  ownerEmail: string;
  ownerWhatsapp: string | null;
  ownerRole: string;
  accountType: "empresa" | "assessoria";
  assessoriaName: string | null;
  planId: PlanId;
  planLabel: string;
  planStatus: SubscriptionStatus;
  planPriceMonthly: number;
  isTrial: boolean;
  trialExpired: boolean;
  trialDaysRemaining: number | null;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  paymentMethod: string | null;
  matchesCount: number;
  interestedCount: number;
  wonCount: number;
}

export interface AdminPlanMixRow {
  planId: Exclude<PlanId, "free">;
  planLabel: string;
  priceMonthly: number;
  activeCount: number;
  trialCount: number;
  mrrBrl: number;
  sharePercent: number;
}

export interface AdminMonthlyPoint {
  monthKey: string;
  label: string;
  newAccounts: number;
  newCompanies: number;
  newPaidSubs: number;
}

export interface AdminAtRiskAccount {
  companyId: string;
  userId: string;
  razaoSocial: string;
  ownerEmail: string;
  ownerWhatsapp: string | null;
  planId: PlanId;
  planLabel: string;
  reason: "past_due" | "trial_expiring" | "trial_expired";
  reasonLabel: string;
  monthlyValueBrl: number;
}

export interface AdminFinancialKpis {
  mrrBrl: number;
  arrBrl: number;
  arpuBrl: number;
  ltvBrl: number;
  potentialTrialMrrBrl: number;
  revenueAtRiskBrl: number;
  payingAccounts: number;
  trialingAccounts: number;
  freeAccounts: number;
  pastDueAccounts: number;
  cancelledAccounts: number;
  trialToPaidConversionPercent: number | null;
  churnRatePercent: number | null;
  totalAccounts: number;
  totalCompanies: number;
  assessoriaAccounts: number;
  avgCompaniesPerAccount: number;
  planBreakdown: AdminPlanMixRow[];
  monthlySeries: AdminMonthlyPoint[];
  atRiskAccounts: AdminAtRiskAccount[];
}

export interface AdminDashboardData {
  companies: AdminCompanyCardItem[];
  financial: AdminFinancialKpis;
}

const MONTH_LABELS_PT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function toMonthKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export async function getAdminOverview(semaforoFilter?: string): Promise<AdminOverviewData> {
  const db = getDb();

  const [
    oppCountRow,
    matchStats,
    companiesCountRow,
    usersCountRow,
    subsCountRow,
    recentRuns,
    matchRows,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(schema.opportunities),
    db
      .select({
        total: sql<number>`count(*)::int`,
        interested: sql<number>`count(*) filter (where ${schema.matches.status} in ('interested', 'submitted', 'won', 'lost'))::int`,
        ignored: sql<number>`count(*) filter (where ${schema.matches.status} = 'ignored')::int`,
        submitted: sql<number>`count(*) filter (where ${schema.matches.status} in ('submitted', 'won', 'lost'))::int`,
        won: sql<number>`count(*) filter (where ${schema.matches.status} = 'won')::int`,
      })
      .from(schema.matches),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.companies),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.user),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.subscriptions)
      .where(sql`${schema.subscriptions.status} in ('active', 'trialing')`),
    db
      .select()
      .from(schema.ingestionRuns)
      .orderBy(desc(schema.ingestionRuns.startedAt))
      .limit(5),
    db
      .select({
        id: schema.matches.id,
        score: schema.matches.score,
        semaforo: schema.matches.semaforo,
        status: schema.matches.status,
        reasons: schema.matches.reasons,
        updatedAt: schema.matches.updatedAt,
        companyId: schema.companies.id,
        companyName: schema.companies.razaoSocial,
        companyCity: schema.companies.municipio,
        opportunityControl: schema.opportunities.numeroControlePncp,
        opportunityObject: schema.opportunities.objeto,
        opportunityCity: schema.opportunities.municipio,
        opportunityValue: schema.opportunities.valorEstimado,
        opportunityDeadline: schema.opportunities.dataEncerramento,
      })
      .from(schema.matches)
      .innerJoin(schema.companies, eq(schema.matches.companyId, schema.companies.id))
      .innerJoin(
        schema.opportunities,
        eq(schema.matches.opportunityId, schema.opportunities.id),
      )
      .where(
        semaforoFilter && ["vale", "avalie", "ignore"].includes(semaforoFilter)
          ? eq(schema.matches.semaforo, semaforoFilter)
          : undefined,
      )
      .orderBy(desc(schema.matches.updatedAt))
      .limit(50),
  ]);

  const totalMatches = matchStats[0]?.total ?? 0;
  const interestedCount = matchStats[0]?.interested ?? 0;
  const ignoredCount = matchStats[0]?.ignored ?? 0;
  const submittedProposals = matchStats[0]?.submitted ?? 0;
  const wonProposals = matchStats[0]?.won ?? 0;
  const feedbackTotal = interestedCount + ignoredCount;
  const precisionPercent =
    feedbackTotal > 0 ? Math.round((interestedCount / feedbackTotal) * 100) : null;

  return {
    metrics: {
      opportunitiesMg: oppCountRow[0]?.count ?? 0,
      totalMatches,
      interestedCount,
      ignoredCount,
      precisionPercent,
    },
    funnel: {
      companiesRegistered: companiesCountRow[0]?.count ?? 0,
      accountsCreated: usersCountRow[0]?.count ?? 0,
      activeSubscriptions: subsCountRow[0]?.count ?? 0,
      interestedMatches: interestedCount,
      submittedProposals,
      wonProposals,
    },
    recentRuns: recentRuns.map((run) => ({
      id: run.id,
      source: run.source,
      status: run.status,
      fetchedCount: run.fetchedCount,
      insertedCount: run.insertedCount,
      updatedCount: run.updatedCount,
      startedAt: run.startedAt.toISOString(),
    })),
    matches: matchRows.map((row) => ({
      id: row.id,
      score: row.score,
      semaforo: row.semaforo,
      status: row.status,
      reasons: row.reasons,
      companyId: row.companyId,
      companyName: row.companyName,
      companyCity: row.companyCity,
      opportunityControl: row.opportunityControl,
      opportunityObject: row.opportunityObject,
      opportunityCity: row.opportunityCity,
      opportunityValue: row.opportunityValue,
      opportunityDeadline: row.opportunityDeadline
        ? row.opportunityDeadline.toISOString()
        : null,
      updatedAt: row.updatedAt.toISOString(),
    })),
  };
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const db = getDb();
  const now = new Date();

  const [companyRows, membershipRows, userRows, profileRows, subRows, matchAggRows] =
    await Promise.all([
      db.select().from(schema.companies).orderBy(desc(schema.companies.createdAt)),
      db.select().from(schema.companyMemberships),
      db
        .select({
          id: schema.user.id,
          name: schema.user.name,
          email: schema.user.email,
          createdAt: schema.user.createdAt,
        })
        .from(schema.user),
      db.select().from(schema.userProfiles),
      db.select().from(schema.subscriptions).orderBy(desc(schema.subscriptions.updatedAt)),
      db
        .select({
          companyId: schema.matches.companyId,
          total: sql<number>`count(*)::int`,
          interested: sql<number>`count(*) filter (where ${schema.matches.status} in ('interested', 'submitted', 'won', 'lost'))::int`,
          won: sql<number>`count(*) filter (where ${schema.matches.status} = 'won')::int`,
        })
        .from(schema.matches)
        .groupBy(schema.matches.companyId),
    ]);

  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const profileMap = new Map(profileRows.map((p) => [p.userId, p]));
  const matchAggMap = new Map(matchAggRows.map((m) => [m.companyId, m]));

  // Mapeia o proprietário principal de cada empresa
  const ownerByCompany = new Map<string, string>();
  for (const m of membershipRows) {
    if (!ownerByCompany.has(m.companyId) || m.role === "owner") {
      ownerByCompany.set(m.companyId, m.userId);
    }
  }

  // Agrupa assinaturas por empresa e por usuário
  const subsByCompany = new Map<string, (typeof subRows)[number]>();
  const subsByUser = new Map<string, Array<(typeof subRows)[number]>>();
  for (const sub of subRows) {
    if (!subsByCompany.has(sub.companyId)) {
      subsByCompany.set(sub.companyId, sub);
    }
    const list = subsByUser.get(sub.userId) ?? [];
    list.push(sub);
    subsByUser.set(sub.userId, list);
  }

  // Resolve estado de plano efetivo de uma conta (deduplicado por userId para KPIs financeiros)
  function resolveAccountBilling(userId: string, preferredCompanyId?: string) {
    const profile = profileMap.get(userId);
    const userSubs = subsByUser.get(userId) ?? [];
    const directSub = preferredCompanyId ? subsByCompany.get(preferredCompanyId) : undefined;

    let bestSub = directSub ?? userSubs[0];
    let bestEffective = resolveEffectivePlan({ plan: "free", status: "active", now });

    for (const s of userSubs) {
      const candidate = resolveEffectivePlan({
        plan: s.plan,
        status: s.status,
        trialEndsAt: s.trialEndsAt,
        now,
      });
      const beats =
        comparePlans(candidate.planId, bestEffective.planId) > 0 ||
        (candidate.planId === bestEffective.planId &&
          !candidate.isTrial &&
          bestEffective.isTrial);
      if (beats) {
        bestEffective = candidate;
        bestSub = s;
      }
    }

    const trialEndsAtPref = profile?.preferences?.assessoriaTrialEndsAt;
    if (trialEndsAtPref) {
      const trialCandidate = resolveEffectivePlan({
        plan: "assessoria",
        status: "trialing",
        trialEndsAt: trialEndsAtPref,
        now,
      });
      if (comparePlans(trialCandidate.planId, bestEffective.planId) > 0) {
        bestEffective = trialCandidate;
      } else if (bestEffective.planId === "free" && trialCandidate.trialExpired) {
        bestEffective = {
          ...bestEffective,
          trialExpired: true,
          trialEndsAt: trialCandidate.trialEndsAt,
        };
      }
    }

    const rawStatus: SubscriptionStatus =
      bestSub && bestEffective.planId !== "free"
        ? (bestSub.status as SubscriptionStatus)
        : bestEffective.isTrial
          ? "trialing"
          : bestSub && (bestSub.status === "past_due" || bestSub.status === "cancelled")
            ? (bestSub.status as SubscriptionStatus)
            : "inactive";

    const def = PLAN_CATALOG[bestEffective.planId];
    return {
      planId: bestEffective.planId,
      planLabel: bestEffective.planName,
      planStatus: rawStatus,
      planPriceMonthly: def.priceMonthlyBrl,
      isTrial: bestEffective.isTrial,
      trialExpired: bestEffective.trialExpired,
      trialDaysRemaining: bestEffective.trialDaysRemaining,
      trialEndsAt: bestEffective.trialEndsAt,
      currentPeriodEnd: bestSub?.currentPeriodEnd
        ? bestSub.currentPeriodEnd.toISOString()
        : null,
      paymentMethod: bestSub?.paymentMethod ?? null,
    };
  }

  // Monta cards: contas Assessoria são agrupadas em 1 card pelo nome da assessoria;
  // empresas individuais (outros planos) aparecem pelo nome do CNPJ.
  const individualCards: AdminCompanyCardItem[] = [];
  const assessoriaBuckets = new Map<
    string,
    {
      ownerId: string;
      rows: Array<(typeof companyRows)[number]>;
    }
  >();

  for (const c of companyRows) {
    const ownerId = ownerByCompany.get(c.id) ?? null;
    const profile = ownerId ? profileMap.get(ownerId) : undefined;
    const billing = ownerId ? resolveAccountBilling(ownerId, c.id) : null;
    const isAssessoria =
      Boolean(ownerId) &&
      (profile?.preferences?.accountType === "assessoria" || billing?.planId === "assessoria");

    if (isAssessoria && ownerId) {
      const bucket = assessoriaBuckets.get(ownerId) ?? { ownerId, rows: [] };
      bucket.rows.push(c);
      assessoriaBuckets.set(ownerId, bucket);
      continue;
    }

    const owner = ownerId ? userMap.get(ownerId) : undefined;
    const agg = matchAggMap.get(c.id);
    const resolvedBilling = billing ?? {
      planId: "free" as PlanId,
      planLabel: "Teste Grátis",
      planStatus: "inactive" as SubscriptionStatus,
      planPriceMonthly: 0,
      isTrial: false,
      trialExpired: false,
      trialDaysRemaining: null,
      trialEndsAt: null,
      currentPeriodEnd: null,
      paymentMethod: null,
    };

    individualCards.push({
      id: c.id,
      displayName: c.razaoSocial,
      isAssessoriaGroup: false,
      linkedCompaniesCount: 1,
      linkedCompanies: [
        {
          id: c.id,
          cnpj: c.cnpj,
          razaoSocial: c.razaoSocial,
          municipio: c.municipio,
          uf: c.uf,
        },
      ],
      cnpj: c.cnpj,
      razaoSocial: c.razaoSocial,
      nomeFantasia: c.nomeFantasia,
      municipio: c.municipio,
      uf: c.uf,
      porte: c.porte,
      situacaoCadastral: c.situacaoCadastral,
      createdAt: c.createdAt.toISOString(),
      ownerUserId: ownerId,
      ownerName: owner?.name ?? "Sem vínculo",
      ownerEmail: owner?.email ?? "—",
      ownerWhatsapp: profile?.whatsapp ?? null,
      ownerRole: profile?.role ?? "customer",
      accountType: "empresa",
      assessoriaName: null,
      ...resolvedBilling,
      matchesCount: agg?.total ?? 0,
      interestedCount: agg?.interested ?? 0,
      wonCount: agg?.won ?? 0,
    });
  }

  const assessoriaCards: AdminCompanyCardItem[] = [];
  for (const [ownerId, bucket] of assessoriaBuckets.entries()) {
    const primary = bucket.rows[0];
    if (!primary) continue;
    const owner = userMap.get(ownerId);
    const profile = profileMap.get(ownerId);
    const billing = resolveAccountBilling(ownerId, primary.id);
    const assessoriaLabel =
      profile?.preferences?.assessoriaName?.trim() ||
      owner?.name ||
      owner?.email ||
      primary.razaoSocial;

    let matchesCount = 0;
    let interestedCount = 0;
    let wonCount = 0;
    for (const r of bucket.rows) {
      const agg = matchAggMap.get(r.id);
      matchesCount += agg?.total ?? 0;
      interestedCount += agg?.interested ?? 0;
      wonCount += agg?.won ?? 0;
    }

    assessoriaCards.push({
      id: primary.id,
      displayName: assessoriaLabel,
      isAssessoriaGroup: true,
      linkedCompaniesCount: bucket.rows.length,
      linkedCompanies: bucket.rows.map((r) => ({
        id: r.id,
        cnpj: r.cnpj,
        razaoSocial: r.razaoSocial,
        municipio: r.municipio,
        uf: r.uf,
      })),
      cnpj: primary.cnpj,
      razaoSocial: primary.razaoSocial,
      nomeFantasia: primary.nomeFantasia,
      municipio: primary.municipio,
      uf: primary.uf,
      porte: primary.porte,
      situacaoCadastral: primary.situacaoCadastral,
      createdAt: primary.createdAt.toISOString(),
      ownerUserId: ownerId,
      ownerName: owner?.name ?? "Sem vínculo",
      ownerEmail: owner?.email ?? "—",
      ownerWhatsapp: profile?.whatsapp ?? null,
      ownerRole: profile?.role ?? "customer",
      accountType: "assessoria",
      assessoriaName: assessoriaLabel,
      ...billing,
      matchesCount,
      interestedCount,
      wonCount,
    });
  }

  const companies: AdminCompanyCardItem[] = [...assessoriaCards, ...individualCards].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  // Cálculos financeiros deduplicados por conta não-admin
  let mrrBrl = 0;
  let potentialTrialMrrBrl = 0;
  let revenueAtRiskBrl = 0;
  let payingAccounts = 0;
  let trialingAccounts = 0;
  let freeAccounts = 0;
  let pastDueAccounts = 0;
  let cancelledAccounts = 0;
  let expiredTrialAccounts = 0;
  let assessoriaAccounts = 0;

  const planCounts: Record<
    Exclude<PlanId, "free">,
    { active: number; trial: number; mrr: number }
  > = {
    essencial: { active: 0, trial: 0, mrr: 0 },
    pronto_para_disputar: { active: 0, trial: 0, mrr: 0 },
    assessoria: { active: 0, trial: 0, mrr: 0 },
  };

  const atRiskAccounts: AdminAtRiskAccount[] = [];
  const firstCompanyByUser = new Map<string, AdminCompanyCardItem>();
  for (const comp of companies) {
    if (comp.ownerUserId && !firstCompanyByUser.has(comp.ownerUserId)) {
      firstCompanyByUser.set(comp.ownerUserId, comp);
    }
  }

  const nonAdminUsers = userRows.filter(
    (u) => (profileMap.get(u.id)?.role ?? "customer") !== "admin",
  );

  for (const u of nonAdminUsers) {
    const profile = profileMap.get(u.id);
    if (profile?.preferences?.accountType === "assessoria") {
      assessoriaAccounts += 1;
    }

    const billing = resolveAccountBilling(u.id);
    const repCompany = firstCompanyByUser.get(u.id);

    if (billing.planStatus === "past_due") {
      pastDueAccounts += 1;
      const riskVal =
        billing.planId !== "free"
          ? PLAN_CATALOG[billing.planId].priceMonthlyBrl
          : PLAN_CATALOG.essencial.priceMonthlyBrl;
      revenueAtRiskBrl += riskVal;
      if (repCompany) {
        atRiskAccounts.push({
          companyId: repCompany.id,
          userId: u.id,
          razaoSocial: repCompany.displayName,
          ownerEmail: u.email,
          ownerWhatsapp: profile?.whatsapp ?? null,
          planId: billing.planId,
          planLabel: billing.planLabel,
          reason: "past_due",
          reasonLabel: "Pagamento pendente",
          monthlyValueBrl: riskVal,
        });
      }
      continue;
    }

    if (billing.planStatus === "cancelled") {
      cancelledAccounts += 1;
      freeAccounts += 1;
      continue;
    }

    if (billing.planId !== "free" && !billing.isTrial && billing.planStatus === "active") {
      payingAccounts += 1;
      const price = PLAN_CATALOG[billing.planId].priceMonthlyBrl;
      mrrBrl += price;
      planCounts[billing.planId].active += 1;
      planCounts[billing.planId].mrr += price;
    } else if (billing.planId !== "free" && billing.isTrial) {
      trialingAccounts += 1;
      const price = PLAN_CATALOG[billing.planId].priceMonthlyBrl;
      potentialTrialMrrBrl += price;
      planCounts[billing.planId].trial += 1;

      if (billing.trialDaysRemaining !== null && billing.trialDaysRemaining <= 3) {
        revenueAtRiskBrl += price;
        if (repCompany) {
          atRiskAccounts.push({
            companyId: repCompany.id,
            userId: u.id,
            razaoSocial: repCompany.displayName,
            ownerEmail: u.email,
            ownerWhatsapp: profile?.whatsapp ?? null,
            planId: billing.planId,
            planLabel: billing.planLabel,
            reason: "trial_expiring",
            reasonLabel:
              billing.trialDaysRemaining <= 1
                ? "Trial vence hoje"
                : `Trial vence em ${billing.trialDaysRemaining}d`,
            monthlyValueBrl: price,
          });
        }
      }
    } else {
      freeAccounts += 1;
      if (billing.trialExpired) {
        expiredTrialAccounts += 1;
        if (repCompany) {
          atRiskAccounts.push({
            companyId: repCompany.id,
            userId: u.id,
            razaoSocial: repCompany.displayName,
            ownerEmail: u.email,
            ownerWhatsapp: profile?.whatsapp ?? null,
            planId: "assessoria",
            planLabel: "Trial expirado",
            reason: "trial_expired",
            reasonLabel: "Trial expirado — oportunidade de reativação",
            monthlyValueBrl: PLAN_CATALOG.assessoria.priceMonthlyBrl,
          });
        }
      }
    }
  }

  const arrBrl = Number((mrrBrl * 12).toFixed(2));
  const arpuBrl = payingAccounts > 0 ? Number((mrrBrl / payingAccounts).toFixed(2)) : 0;
  const churnBase = payingAccounts + cancelledAccounts;
  const churnRatePercent =
    churnBase > 0 ? Number(((cancelledAccounts / churnBase) * 100).toFixed(1)) : null;
  const ltvBrl =
    arpuBrl > 0
      ? churnRatePercent && churnRatePercent > 0
        ? Number((arpuBrl / (churnRatePercent / 100)).toFixed(2))
        : Number((arpuBrl * 12).toFixed(2))
      : 0;

  const conversionBase = payingAccounts + trialingAccounts + expiredTrialAccounts;
  const trialToPaidConversionPercent =
    conversionBase > 0 ? Number(((payingAccounts / conversionBase) * 100).toFixed(1)) : null;

  const planOrder: Array<Exclude<PlanId, "free">> = [
    "essencial",
    "pronto_para_disputar",
    "assessoria",
  ];
  const planBreakdown: AdminPlanMixRow[] = planOrder.map((pid) => {
    const def = PLAN_CATALOG[pid];
    const bucket = planCounts[pid];
    return {
      planId: pid,
      planLabel: def.shortLabel,
      priceMonthly: def.priceMonthlyBrl,
      activeCount: bucket.active,
      trialCount: bucket.trial,
      mrrBrl: Number(bucket.mrr.toFixed(2)),
      sharePercent: mrrBrl > 0 ? Math.round((bucket.mrr / mrrBrl) * 100) : 0,
    };
  });

  // Série mensal dos últimos 6 meses
  const monthlySeries: AdminMonthlyPoint[] = [];
  const monthIndex = new Map<string, AdminMonthlyPoint>();
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const key = toMonthKey(d);
    const point: AdminMonthlyPoint = {
      monthKey: key,
      label: MONTH_LABELS_PT[d.getUTCMonth()] ?? key,
      newAccounts: 0,
      newCompanies: 0,
      newPaidSubs: 0,
    };
    monthlySeries.push(point);
    monthIndex.set(key, point);
  }

  for (const u of nonAdminUsers) {
    const pt = monthIndex.get(toMonthKey(u.createdAt));
    if (pt) pt.newAccounts += 1;
  }
  for (const c of companyRows) {
    const pt = monthIndex.get(toMonthKey(c.createdAt));
    if (pt) pt.newCompanies += 1;
  }
  for (const s of subRows) {
    if (s.status === "active" && s.plan !== "free") {
      const pt = monthIndex.get(toMonthKey(s.createdAt));
      if (pt) pt.newPaidSubs += 1;
    }
  }

  const totalAccounts = nonAdminUsers.length;
  const totalCompanies = companyRows.length;
  const avgCompaniesPerAccount =
    totalAccounts > 0 ? Number((totalCompanies / totalAccounts).toFixed(2)) : 0;

  return {
    companies,
    financial: {
      mrrBrl: Number(mrrBrl.toFixed(2)),
      arrBrl,
      arpuBrl,
      ltvBrl,
      potentialTrialMrrBrl: Number(potentialTrialMrrBrl.toFixed(2)),
      revenueAtRiskBrl: Number(revenueAtRiskBrl.toFixed(2)),
      payingAccounts,
      trialingAccounts,
      freeAccounts,
      pastDueAccounts,
      cancelledAccounts,
      trialToPaidConversionPercent,
      churnRatePercent,
      totalAccounts,
      totalCompanies,
      assessoriaAccounts,
      avgCompaniesPerAccount,
      planBreakdown,
      monthlySeries,
      atRiskAccounts: atRiskAccounts.slice(0, 12),
    },
  };
}

export async function adminUpdateCompanyPlan(actorId: string, rawInput: unknown) {
  const parsed = adminUpdatePlanSchema.parse(rawInput);
  const db = getDb();
  const now = new Date();
  const periodEnd = new Date(now.getTime() + parsed.durationDays * 24 * 60 * 60 * 1000);

  const existing = await db.query.subscriptions.findFirst({
    where: and(
      eq(schema.subscriptions.userId, parsed.userId),
      eq(schema.subscriptions.companyId, parsed.companyId),
    ),
  });

  const nextTrialEndsAt = parsed.status === "trialing" ? periodEnd : null;
  const nextPeriodEnd =
    parsed.status === "active" || parsed.status === "trialing" ? periodEnd : null;

  if (existing) {
    await db
      .update(schema.subscriptions)
      .set({
        plan: parsed.plan,
        status: parsed.status,
        provider: "manual_dev",
        paymentMethod: parsed.paymentMethod ?? existing.paymentMethod ?? null,
        currentPeriodStart: now,
        currentPeriodEnd: nextPeriodEnd,
        trialEndsAt: nextTrialEndsAt,
        updatedAt: now,
      })
      .where(eq(schema.subscriptions.id, existing.id));
  } else {
    await db.insert(schema.subscriptions).values({
      userId: parsed.userId,
      companyId: parsed.companyId,
      provider: "manual_dev",
      plan: parsed.plan,
      status: parsed.status,
      paymentMethod: parsed.paymentMethod ?? null,
      currentPeriodStart: now,
      currentPeriodEnd: nextPeriodEnd,
      trialEndsAt: nextTrialEndsAt,
      updatedAt: now,
    });
  }

  // Sincroniza preferences.assessoriaTrialEndsAt para evitar conflito com getUserPlanState
  const profile = await db.query.userProfiles.findFirst({
    where: eq(schema.userProfiles.userId, parsed.userId),
    columns: { preferences: true },
  });
  const prefs = profile?.preferences ?? {};

  if (parsed.plan === "assessoria" && parsed.status === "trialing") {
    await db
      .insert(schema.userProfiles)
      .values({
        userId: parsed.userId,
        role: "customer",
        preferences: {
          ...prefs,
          accountType: "assessoria",
          assessoriaTrialStartedAt: prefs.assessoriaTrialStartedAt ?? now.toISOString(),
          assessoriaTrialEndsAt: periodEnd.toISOString(),
        },
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.userProfiles.userId,
        set: {
          preferences: {
            ...prefs,
            accountType: "assessoria",
            assessoriaTrialStartedAt: prefs.assessoriaTrialStartedAt ?? now.toISOString(),
            assessoriaTrialEndsAt: periodEnd.toISOString(),
          },
          updatedAt: now,
        },
      });
  } else if (
    (parsed.plan === "free" || parsed.status === "cancelled" || parsed.status === "inactive") &&
    prefs.assessoriaTrialEndsAt
  ) {
    // Encerra eventual trial de assessoria ainda aberto nas preferences ao rebaixar/cancelar
    const pastIso = new Date(now.getTime() - 60_000).toISOString();
    await db
      .update(schema.userProfiles)
      .set({
        preferences: {
          ...prefs,
          assessoriaTrialEndsAt: pastIso,
        },
        updatedAt: now,
      })
      .where(eq(schema.userProfiles.userId, parsed.userId));
  }

  await db.insert(schema.auditLogs).values({
    actorId,
    action: "admin.plan_updated",
    outcome: "allow",
    metadata: {
      companyId: parsed.companyId,
      targetUserId: parsed.userId,
      plan: parsed.plan,
      status: parsed.status,
      durationDays: parsed.durationDays,
    },
  });

  logSecurityEvent({
    action: "admin.plan_updated",
    outcome: "allow",
    actorId,
    metadata: {
      companyId: parsed.companyId,
      plan: parsed.plan,
      status: parsed.status,
    },
  });

  return { ok: true };
}

export async function adminDeleteCompany(actorId: string, companyId: string) {
  const validId = z.string().uuid("ID da empresa inválido.").parse(companyId);
  const db = getDb();

  const existing = await db.query.companies.findFirst({
    where: eq(schema.companies.id, validId),
    columns: { id: true, cnpj: true, razaoSocial: true },
  });

  if (!existing) {
    throw new Error("Empresa não encontrada.");
  }

  await db.delete(schema.companies).where(eq(schema.companies.id, validId));

  await db.insert(schema.auditLogs).values({
    actorId,
    action: "admin.company_deleted",
    outcome: "allow",
    metadata: {
      companyId: existing.id,
      cnpj: existing.cnpj,
      razaoSocial: existing.razaoSocial,
    },
  });

  logSecurityEvent({
    action: "admin.company_deleted",
    outcome: "allow",
    actorId,
    metadata: { companyId: existing.id },
  });

  return { ok: true, deletedId: existing.id };
}

export async function adminUpdateUserContact(actorId: string, rawInput: unknown) {
  const parsed = adminUpdateContactSchema.parse(rawInput);
  const db = getDb();
  const now = new Date();

  await db
    .insert(schema.userProfiles)
    .values({
      userId: parsed.userId,
      role: "customer",
      whatsapp: parsed.whatsapp || null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.userProfiles.userId,
      set: {
        whatsapp: parsed.whatsapp || null,
        updatedAt: now,
      },
    });

  await db.insert(schema.auditLogs).values({
    actorId,
    action: "admin.contact_updated",
    outcome: "allow",
    metadata: {
      targetUserId: parsed.userId,
      hasWhatsapp: Boolean(parsed.whatsapp),
    },
  });

  return { ok: true, whatsapp: parsed.whatsapp || null };
}

export async function listAdminCnaeRules() {
  return loadActiveCnaeRules();
}

export async function upsertAdminCnaeRule(actorId: string, rawInput: unknown) {
  const parsed = upsertCnaeRuleSchema.parse(rawInput);
  const db = getDb();

  const [saved] = await db
    .insert(schema.cnaeTermRules)
    .values({
      cnaeCode: parsed.cnaeCode,
      segment: parsed.segment,
      nature: parsed.nature,
      positiveTerms: parsed.positiveTerms,
      negativeTerms: parsed.negativeTerms,
      active: parsed.active,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.cnaeTermRules.cnaeCode,
      set: {
        segment: parsed.segment,
        nature: parsed.nature,
        positiveTerms: parsed.positiveTerms,
        negativeTerms: parsed.negativeTerms,
        active: parsed.active,
        updatedAt: new Date(),
      },
    })
    .returning();

  await db.insert(schema.auditLogs).values({
    actorId,
    action: "admin.cnae_rule_upserted",
    outcome: "allow",
    metadata: {
      cnaeCode: parsed.cnaeCode,
      nature: parsed.nature,
      positiveCount: parsed.positiveTerms.length,
      negativeCount: parsed.negativeTerms.length,
    },
  });

  logSecurityEvent({
    action: "admin.cnae_rule_upserted",
    outcome: "allow",
    actorId,
    metadata: { cnaeCode: parsed.cnaeCode, nature: parsed.nature },
  });

  return saved;
}
