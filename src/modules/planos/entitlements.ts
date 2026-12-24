export type PlanId = "free" | "essencial" | "pronto_para_disputar" | "assessoria";

export type SubscriptionStatus =
  | "inactive"
  | "trialing"
  | "active"
  | "past_due"
  | "cancelled";

export type PlanFeatureKey =
  | "radar_full"
  | "explorar_busca"
  | "mapa_calor"
  | "caronas_arp"
  | "certidoes"
  | "alertas"
  | "fornecedor_360"
  | "proposta_kit"
  | "kanban"
  | "contratos"
  | "copiloto"
  | "jurisprudencia"
  | "inteligencia"
  | "performance"
  | "multi_company";

export const ASSESSORIA_TRIAL_DAYS = 7;
export const ASSESSORIA_TRIAL_MAX_COMPANIES = 3;

export interface PlanDefinition {
  id: PlanId;
  name: string;
  shortLabel: string;
  priceMonthlyBrl: number;
  priceDisplay: string;
  maxCompanies: number;
  radarPreviewLimit: number | null;
  tagline: string;
  features: ReadonlyArray<PlanFeatureKey>;
}

const ESSENCIAL_FEATURES: ReadonlyArray<PlanFeatureKey> = [
  "radar_full",
  "explorar_busca",
  "mapa_calor",
  "caronas_arp",
  "certidoes",
  "alertas",
];

const PRONTO_FEATURES: ReadonlyArray<PlanFeatureKey> = [
  ...ESSENCIAL_FEATURES,
  "fornecedor_360",
  "proposta_kit",
  "kanban",
  "contratos",
  "copiloto",
  "jurisprudencia",
  "inteligencia",
  "performance",
];

const ASSESSORIA_FEATURES: ReadonlyArray<PlanFeatureKey> = [
  ...PRONTO_FEATURES,
  "multi_company",
];

export const PLAN_CATALOG: Record<PlanId, PlanDefinition> = {
  free: {
    id: "free",
    name: "Teste Grátis",
    shortLabel: "Teste Grátis",
    priceMonthlyBrl: 0,
    priceDisplay: "Grátis",
    maxCompanies: 1,
    radarPreviewLimit: 3,
    tagline: "Conheça o painel com 1 CNPJ, prévia do Radar e visão inicial das certidões.",
    features: ["certidoes"],
  },
  essencial: {
    id: "essencial",
    name: "Essencial",
    shortLabel: "Essencial",
    priceMonthlyBrl: 49.9,
    priceDisplay: "R$ 49,90/mês",
    maxCompanies: 1,
    radarPreviewLimit: null,
    tagline: "Radar completo em MG, busca livre, mapa de calor, caronas ARP e alertas.",
    features: ESSENCIAL_FEATURES,
  },
  pronto_para_disputar: {
    id: "pronto_para_disputar",
    name: "Pronto para Disputar",
    shortLabel: "Pronto para Disputar",
    priceMonthlyBrl: 79.9,
    priceDisplay: "R$ 79,90/mês",
    maxCompanies: 1,
    radarPreviewLimit: null,
    tagline: "Tudo do Essencial + Copiloto, Proposta em 3 cenários, Contratos e Inteligência.",
    features: PRONTO_FEATURES,
  },
  assessoria: {
    id: "assessoria",
    name: "Assessoria",
    shortLabel: "Assessoria",
    priceMonthlyBrl: 149.9,
    priceDisplay: "R$ 149,90/mês",
    maxCompanies: 10,
    radarPreviewLimit: null,
    tagline: "Multi-empresa para gerenciar até 10 CNPJs clientes isolados no mesmo login.",
    features: ASSESSORIA_FEATURES,
  },
};

const PLAN_RANK: Record<PlanId, number> = {
  free: 0,
  essencial: 1,
  pronto_para_disputar: 2,
  assessoria: 3,
};

export interface EffectivePlanState {
  planId: PlanId;
  planName: string;
  priceDisplay: string;
  status: SubscriptionStatus;
  maxCompanies: number;
  radarPreviewLimit: number | null;
  features: PlanFeatureKey[];
  bypassedByAdmin: boolean;
  isTrial: boolean;
  trialEndsAt: string | null;
  trialDaysRemaining: number | null;
  trialExpired: boolean;
}

export function normalizePlanId(raw: string | null | undefined): PlanId {
  if (raw === "essencial") return "essencial";
  if (raw === "pronto_para_disputar") return "pronto_para_disputar";
  if (raw === "assessoria") return "assessoria";
  return "free";
}

export function normalizeSubscriptionStatus(
  raw: string | null | undefined,
): SubscriptionStatus {
  if (
    raw === "active" ||
    raw === "trialing" ||
    raw === "past_due" ||
    raw === "cancelled" ||
    raw === "inactive"
  ) {
    return raw;
  }
  return "inactive";
}

export function comparePlans(a: PlanId, b: PlanId): number {
  return PLAN_RANK[a] - PLAN_RANK[b];
}

/**
 * Calcula a janela imutável de 7 dias de trial para Assessoria.
 * Se a conta já possui trial registrado anteriormente, preserva as datas originais
 * (impede reinício ou extensão indevida do período de teste).
 */
export function computeAssessoriaTrialWindow(params: {
  existingStartedAt?: string | null;
  existingEndsAt?: string | null;
  now?: Date;
}): {
  startedAt: string;
  endsAt: string;
  alreadyUsed: boolean;
} {
  if (params.existingStartedAt && params.existingEndsAt) {
    return {
      startedAt: params.existingStartedAt,
      endsAt: params.existingEndsAt,
      alreadyUsed: true,
    };
  }

  const now = params.now ?? new Date();
  const ends = new Date(now.getTime() + ASSESSORIA_TRIAL_DAYS * 24 * 60 * 60 * 1000);
  return {
    startedAt: now.toISOString(),
    endsAt: ends.toISOString(),
    alreadyUsed: false,
  };
}

export function resolveEffectivePlan(params: {
  plan?: string | null;
  status?: string | null;
  trialEndsAt?: Date | string | null;
  isAdmin?: boolean;
  now?: Date;
}): EffectivePlanState {
  if (params.isAdmin) {
    const def = PLAN_CATALOG.assessoria;
    return {
      planId: "assessoria",
      planName: "Admin (Acesso Total)",
      priceDisplay: def.priceDisplay,
      status: "active",
      maxCompanies: 99,
      radarPreviewLimit: null,
      features: [...def.features],
      bypassedByAdmin: true,
      isTrial: false,
      trialEndsAt: null,
      trialDaysRemaining: null,
      trialExpired: false,
    };
  }

  const normalizedPlan = normalizePlanId(params.plan);
  const normalizedStatus = normalizeSubscriptionStatus(params.status);
  const now = params.now ?? new Date();

  let isEntitledToPaid = false;
  let isTrial = false;
  let trialExpired = false;
  let parsedTrialEndIso: string | null = null;
  let trialDaysRemaining: number | null = null;

  if (normalizedPlan !== "free") {
    if (normalizedStatus === "active") {
      isEntitledToPaid = true;
    } else if (normalizedStatus === "trialing") {
      if (params.trialEndsAt) {
        const endsAt =
          params.trialEndsAt instanceof Date
            ? params.trialEndsAt
            : new Date(params.trialEndsAt);
        const diffMs = endsAt.getTime() - now.getTime();
        if (Number.isFinite(diffMs) && diffMs > 0) {
          isEntitledToPaid = true;
          isTrial = true;
          parsedTrialEndIso = endsAt.toISOString();
          trialDaysRemaining = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
        } else {
          trialExpired = true;
          parsedTrialEndIso = Number.isFinite(endsAt.getTime()) ? endsAt.toISOString() : null;
        }
      } else {
        // Trial sem data de expiração não é aceito (trava anti-abuso)
        trialExpired = true;
      }
    }
  }

  const effectivePlanId: PlanId = isEntitledToPaid ? normalizedPlan : "free";
  const def = PLAN_CATALOG[effectivePlanId];

  const isAssessoriaTrial = effectivePlanId === "assessoria" && isTrial;
  const maxCompanies = isAssessoriaTrial ? ASSESSORIA_TRIAL_MAX_COMPANIES : def.maxCompanies;
  const planName =
    isTrial && trialDaysRemaining
      ? `Trial ${def.shortLabel} (${trialDaysRemaining}d)`
      : def.name;

  return {
    planId: def.id,
    planName,
    priceDisplay: def.priceDisplay,
    status: effectivePlanId === "free" ? "active" : normalizedStatus,
    maxCompanies,
    radarPreviewLimit: def.radarPreviewLimit,
    features: [...def.features],
    bypassedByAdmin: false,
    isTrial,
    trialEndsAt: parsedTrialEndIso,
    trialDaysRemaining,
    trialExpired,
  };
}

export function hasFeature(
  state: Pick<EffectivePlanState, "features">,
  feature: PlanFeatureKey,
): boolean {
  return state.features.includes(feature);
}

export function getMinimumPlanForFeature(feature: PlanFeatureKey): PlanId {
  const ordered: PlanId[] = ["free", "essencial", "pronto_para_disputar", "assessoria"];
  for (const planId of ordered) {
    if (PLAN_CATALOG[planId].features.includes(feature)) {
      return planId;
    }
  }
  return "assessoria";
}

export function canAddAnotherCompany(
  state: Pick<EffectivePlanState, "planId" | "maxCompanies" | "features" | "isTrial" | "trialExpired">,
  currentCompanyCount: number,
): {
  allowed: boolean;
  reason?: string;
  requiredPlan?: PlanId;
} {
  if (currentCompanyCount < 1) {
    return { allowed: true };
  }

  if (!hasFeature(state, "multi_company")) {
    return {
      allowed: false,
      requiredPlan: "assessoria",
      reason: state.trialExpired
        ? "Seu período de teste de 7 dias do modo Assessoria terminou. Assine o plano Assessoria (R$ 149,90/mês) para continuar gerenciando múltiplos CNPJs."
        : "Gerenciar mais de 1 CNPJ é exclusivo do plano Assessoria (R$ 149,90/mês para até 10 empresas clientes).",
    };
  }

  if (currentCompanyCount >= state.maxCompanies) {
    return {
      allowed: false,
      requiredPlan: "assessoria",
      reason: state.isTrial
        ? `No teste grátis de 7 dias do modo Assessoria você pode testar com até ${state.maxCompanies} CNPJs clientes. Assine o plano Assessoria para liberar até 10 CNPJs.`
        : `Você atingiu o limite de ${state.maxCompanies} CNPJs do plano Assessoria.`,
    };
  }

  return { allowed: true };
}
