import { describe, expect, it } from "vitest";
import {
  ASSESSORIA_TRIAL_DAYS,
  ASSESSORIA_TRIAL_MAX_COMPANIES,
  canAddAnotherCompany,
  computeAssessoriaTrialWindow,
  getMinimumPlanForFeature,
  hasFeature,
  resolveEffectivePlan,
} from "../src/modules/planos/entitlements";

describe("Motor de Planos, Trava Multi-empresa & Trial Assessoria 7 dias", () => {
  it("limita o plano Teste Grátis a 1 CNPJ e prévia de 3 oportunidades", () => {
    const state = resolveEffectivePlan({ plan: "free", status: "active" });
    expect(state.planId).toBe("free");
    expect(state.maxCompanies).toBe(1);
    expect(state.radarPreviewLimit).toBe(3);
    expect(state.isTrial).toBe(false);
    expect(state.trialExpired).toBe(false);
    expect(hasFeature(state, "certidoes")).toBe(true);
    expect(hasFeature(state, "radar_full")).toBe(false);
    expect(hasFeature(state, "copiloto")).toBe(false);
    expect(hasFeature(state, "multi_company")).toBe(false);
  });

  it("libera radar, busca, mapa e ARP no Essencial, mantendo Copiloto e Multi-empresa travados", () => {
    const state = resolveEffectivePlan({ plan: "essencial", status: "active" });
    expect(state.planId).toBe("essencial");
    expect(state.radarPreviewLimit).toBeNull();
    expect(hasFeature(state, "radar_full")).toBe(true);
    expect(hasFeature(state, "explorar_busca")).toBe(true);
    expect(hasFeature(state, "mapa_calor")).toBe(true);
    expect(hasFeature(state, "caronas_arp")).toBe(true);
    expect(hasFeature(state, "copiloto")).toBe(false);
    expect(hasFeature(state, "proposta_kit")).toBe(false);
    expect(hasFeature(state, "multi_company")).toBe(false);
  });

  it("libera todos os módulos individuais no Pronto para Disputar, mas trava Multi-empresa", () => {
    const state = resolveEffectivePlan({ plan: "pronto_para_disputar", status: "active" });
    expect(hasFeature(state, "copiloto")).toBe(true);
    expect(hasFeature(state, "jurisprudencia")).toBe(true);
    expect(hasFeature(state, "proposta_kit")).toBe(true);
    expect(hasFeature(state, "contratos")).toBe(true);
    expect(hasFeature(state, "inteligencia")).toBe(true);
    expect(hasFeature(state, "multi_company")).toBe(false);

    const firstCompany = canAddAnotherCompany(state, 0);
    expect(firstCompany.allowed).toBe(true);

    const secondCompany = canAddAnotherCompany(state, 1);
    expect(secondCompany.allowed).toBe(false);
    expect(secondCompany.requiredPlan).toBe("assessoria");
  });

  it("libera Multi-empresa até 10 CNPJs no plano Assessoria pago", () => {
    const state = resolveEffectivePlan({ plan: "assessoria", status: "active" });
    expect(state.isTrial).toBe(false);
    expect(state.maxCompanies).toBe(10);
    expect(hasFeature(state, "multi_company")).toBe(true);
    expect(canAddAnotherCompany(state, 1).allowed).toBe(true);
    expect(canAddAnotherCompany(state, 9).allowed).toBe(true);
    expect(canAddAnotherCompany(state, 10).allowed).toBe(false);
  });

  it("ativa o trial de 7 dias da Assessoria limitado a 3 CNPJs enquanto dentro do prazo", () => {
    const now = new Date("2026-05-01T12:00:00Z");
    const trialEndsAt = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

    const state = resolveEffectivePlan({
      plan: "assessoria",
      status: "trialing",
      trialEndsAt,
      now,
    });

    expect(state.planId).toBe("assessoria");
    expect(state.isTrial).toBe(true);
    expect(state.trialExpired).toBe(false);
    expect(state.trialDaysRemaining).toBe(5);
    expect(state.maxCompanies).toBe(ASSESSORIA_TRIAL_MAX_COMPANIES);
    expect(hasFeature(state, "multi_company")).toBe(true);
    expect(canAddAnotherCompany(state, 0).allowed).toBe(true);
    expect(canAddAnotherCompany(state, 2).allowed).toBe(true);
    expect(canAddAnotherCompany(state, 3).allowed).toBe(false);
  });

  it("expira estritamente o trial de 7 dias e faz downgrade automático para free", () => {
    const startedAt = new Date("2026-05-01T12:00:00Z");
    const window = computeAssessoriaTrialWindow({ now: startedAt });
    const after7Days = new Date(
      startedAt.getTime() + ASSESSORIA_TRIAL_DAYS * 24 * 60 * 60 * 1000 + 1000,
    );

    const expired = resolveEffectivePlan({
      plan: "assessoria",
      status: "trialing",
      trialEndsAt: new Date(window.endsAt),
      now: after7Days,
    });

    expect(expired.planId).toBe("free");
    expect(expired.isTrial).toBe(false);
    expect(expired.trialExpired).toBe(true);
    expect(expired.trialDaysRemaining).toBeNull();
    expect(expired.maxCompanies).toBe(1);
    expect(hasFeature(expired, "multi_company")).toBe(false);
    expect(hasFeature(expired, "radar_full")).toBe(false);
    expect(canAddAnotherCompany(expired, 1).allowed).toBe(false);
  });

  it("rejeita status trialing sem trialEndsAt válido (proteção contra abuso)", () => {
    const noEnd = resolveEffectivePlan({
      plan: "assessoria",
      status: "trialing",
      trialEndsAt: null,
    });
    expect(noEnd.planId).toBe("free");
    expect(noEnd.isTrial).toBe(false);
    expect(noEnd.trialExpired).toBe(true);
    expect(hasFeature(noEnd, "multi_company")).toBe(false);
  });

  it("mantém a janela do trial de 7 dias imutável se já usada anteriormente", () => {
    const first = computeAssessoriaTrialWindow({
      now: new Date("2026-05-01T10:00:00Z"),
    });
    expect(first.alreadyUsed).toBe(false);

    const secondAttempt = computeAssessoriaTrialWindow({
      existingStartedAt: first.startedAt,
      existingEndsAt: first.endsAt,
      now: new Date("2026-06-15T10:00:00Z"),
    });
    expect(secondAttempt.alreadyUsed).toBe(true);
    expect(secondAttempt.startedAt).toBe(first.startedAt);
    expect(secondAttempt.endsAt).toBe(first.endsAt);
  });

  it("faz fallback para free quando a assinatura está cancelada", () => {
    const cancelled = resolveEffectivePlan({
      plan: "assessoria",
      status: "cancelled",
    });
    expect(cancelled.planId).toBe("free");
    expect(canAddAnotherCompany(cancelled, 1).allowed).toBe(false);
  });

  it("concede acesso total ao admin para testes locais", () => {
    const adminState = resolveEffectivePlan({ plan: "free", status: "inactive", isAdmin: true });
    expect(adminState.bypassedByAdmin).toBe(true);
    expect(adminState.planId).toBe("assessoria");
    expect(hasFeature(adminState, "multi_company")).toBe(true);
    expect(canAddAnotherCompany(adminState, 5).allowed).toBe(true);
  });

  it("retorna o plano mínimo correto para cada funcionalidade", () => {
    expect(getMinimumPlanForFeature("radar_full")).toBe("essencial");
    expect(getMinimumPlanForFeature("copiloto")).toBe("pronto_para_disputar");
    expect(getMinimumPlanForFeature("multi_company")).toBe("assessoria");
  });
});
