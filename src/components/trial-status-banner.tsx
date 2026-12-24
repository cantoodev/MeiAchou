"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, Clock, X } from "lucide-react";
import type { EffectivePlanState, PlanId } from "@/modules/planos/entitlements";

interface TrialStatusBannerProps {
  planState: EffectivePlanState;
  companiesCount: number;
  onOpenPlans: (highlight?: PlanId) => void;
}

function formatRemaining(diffMs: number): { label: string; isUrgent: boolean } {
  const totalMinutes = Math.max(1, Math.ceil(diffMs / 60_000));
  if (totalMinutes < 60) {
    return {
      label: `${totalMinutes} ${totalMinutes === 1 ? "minuto" : "minutos"}`,
      isUrgent: true,
    };
  }
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) {
    const remMinutes = totalMinutes % 60;
    return {
      label: remMinutes > 0 ? `${totalHours}h ${remMinutes}min` : `${totalHours}h`,
      isUrgent: true,
    };
  }
  const days = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  return {
    label: `${days} ${days === 1 ? "dia" : "dias"}`,
    isUrgent: days <= 1,
  };
}

export function TrialStatusBanner({
  planState,
  companiesCount,
  onOpenPlans,
}: TrialStatusBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    if (!planState.isTrial || !planState.trialEndsAt) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [planState.isTrial, planState.trialEndsAt]);

  if (planState.bypassedByAdmin) return null;

  const endsMs = planState.trialEndsAt ? new Date(planState.trialEndsAt).getTime() : null;
  const liveExpired =
    planState.isTrial && endsMs !== null && Number.isFinite(endsMs) && nowMs !== null && endsMs <= nowMs;

  const isExpired = planState.trialExpired || liveExpired;
  const isActiveTrial = planState.isTrial && !isExpired;

  if (!isExpired && !isActiveTrial) return null;
  if (isActiveTrial && dismissed) return null;

  if (isExpired) {
    const hasMulti = companiesCount > 1;
    return (
      <div
        role="status"
        className="mb-6 flex flex-col justify-between gap-3.5 rounded-[18px] bg-[var(--danger-soft)] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--danger)]">
            <AlertCircle className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-[var(--ink)]">
              Seu período de teste terminou
            </p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
              {hasMulti
                ? `Seus dados e suas ${companiesCount} empresas continuam salvos. Escolha um plano para reativar o Radar completo e o modo multi-empresa.`
                : "Seus dados continuam salvos. Escolha um plano para reativar o Radar completo, o Mapa e as ferramentas de proposta."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenPlans(hasMulti ? "assessoria" : undefined)}
          className="btn-primary h-9 shrink-0 self-start px-4 text-[13px] sm:self-center"
        >
          Reativar acesso
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  let remainingLabel =
    planState.trialDaysRemaining && planState.trialDaysRemaining > 1
      ? `${planState.trialDaysRemaining} dias`
      : "menos de 1 dia";
  let isUrgent = (planState.trialDaysRemaining ?? 2) <= 1;

  if (endsMs !== null && Number.isFinite(endsMs) && nowMs !== null) {
    const diffMs = Math.max(0, endsMs - nowMs);
    const formatted = formatRemaining(diffMs);
    remainingLabel = formatted.label;
    isUrgent = formatted.isUrgent;
  }

  return (
    <div
      role="status"
      className={`mb-6 flex flex-col justify-between gap-3 rounded-[18px] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5 ${
        isUrgent ? "bg-[var(--warn-soft)]" : "bg-[var(--brand-soft)]"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] ${
            isUrgent ? "text-[var(--warn)]" : "text-[var(--brand)]"
          }`}
        >
          <Clock className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-[var(--ink)]">
            {isUrgent
              ? `Seu teste grátis termina em ${remainingLabel}`
              : `Teste grátis ativo — restam ${remainingLabel}`}
          </p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
            Aproveite todos os recursos liberados do plano{" "}
            <strong className="font-semibold text-[var(--ink)]">{planState.planName}</strong>. Ao
            final do teste, você pode assinar sem perder nenhum dado salvo.
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
        <button
          type="button"
          onClick={() => onOpenPlans(planState.planId === "free" ? undefined : planState.planId)}
          className="btn-primary h-9 px-4 text-[13px]"
        >
          {isUrgent ? "Assinar agora" : "Ver planos"}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        {!isUrgent && (
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Ocultar aviso de teste grátis"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
