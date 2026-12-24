"use client";

import Link from "next/link";
import { ArrowRight, Check, Lock } from "lucide-react";
import { PLAN_CATALOG, type PlanId } from "@/modules/planos/entitlements";

interface PlanGateCardProps {
  title: string;
  description: string;
  requiredPlan: PlanId;
  currentPlanName: string;
  highlights?: string[];
  onOpenPlans?: (plan: PlanId) => void;
}

export function PlanGateCard({
  title,
  description,
  requiredPlan,
  currentPlanName,
  highlights,
  onOpenPlans,
}: PlanGateCardProps) {
  const plan = PLAN_CATALOG[requiredPlan];

  return (
    <section className="surface-card p-7 sm:p-9">
      <div className="mx-auto max-w-xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3.5 py-1 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--brand)]">
          <Lock className="h-3.5 w-3.5" />
          Disponível a partir do plano {plan.name}
        </span>

        <h2 className="mt-4 font-display text-[24px] text-[var(--ink)] sm:text-[26px]">
          {title}
        </h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
          {description}
        </p>

        {highlights && highlights.length > 0 && (
          <ul className="mx-auto mt-5 max-w-md space-y-2 rounded-[16px] bg-[var(--surface)] p-4 text-left text-[13.5px] text-[var(--ink-secondary)]">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {onOpenPlans ? (
            <button
              type="button"
              onClick={() => onOpenPlans(requiredPlan)}
              className="btn-primary h-11 px-6 text-[14px]"
            >
              Conhecer plano {plan.name} ({plan.priceDisplay})
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <Link href="/#planos" className="btn-primary h-11 px-6 text-[14px]">
              Conhecer plano {plan.name} ({plan.priceDisplay})
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        <p className="mt-4 text-[12px] text-[var(--ink-muted)]">
          Seu plano atual:{" "}
          <strong className="font-semibold text-[var(--ink-secondary)]">{currentPlanName}</strong>.
        </p>
      </div>
    </section>
  );
}
