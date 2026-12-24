"use client";

import { BarChart3 } from "lucide-react";
import type { ClientMatchItem } from "@/components/client-portal-workbench";
import { computeCompanyPerformance } from "@/modules/matching/performance";

interface PerformancePanelProps {
  companyName: string;
  matches: ClientMatchItem[];
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function PerformancePanel({ companyName, matches }: PerformancePanelProps) {
  const perf = computeCompanyPerformance(matches);

  const bars = [
    { label: "Vale participar", count: perf.valeCount, color: "bg-[var(--brand)]" },
    { label: "Avalie com cuidado", count: perf.avalieCount, color: "bg-[var(--warn)]" },
    { label: "Provavelmente ignore", count: perf.ignoreCount, color: "bg-[var(--ink-muted)]" },
  ];

  return (
    <section className="mt-5 space-y-5">
      <div className="surface-card p-6 sm:p-7">
        <h2 className="flex items-center gap-2 font-display text-[19px] text-[var(--ink)]">
          <BarChart3 className="h-4 w-4 text-[var(--brand)]" />
          Análise de Performance — {companyName}
        </h2>
        <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
          Acompanhe sua taxa de interesse, propostas enviadas, vitórias e volume disputado em MG.
        </p>

        <div className="mt-6 grid grid-cols-2 divide-y divide-[var(--hairline)] rounded-[18px] bg-[var(--bg)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Taxa de interesse</p>
            <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--ink)]">
              {perf.interestRatePercent}%
            </p>
            <p className="font-mono-num mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
              {perf.interestedCount} de {perf.totalMatches}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Propostas enviadas</p>
            <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--ink)]">
              {perf.submittedCount}
            </p>
            <p className="font-mono-num mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
              {perf.wonCount} ganhas · {perf.lostCount} não ganhas
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Taxa de vitória</p>
            <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--brand)]">
              {perf.winRatePercent !== null ? `${perf.winRatePercent}%` : "—"}
            </p>
            <p className="text-[11.5px] text-[var(--ink-muted)]">Sobre disputas encerradas</p>
          </div>
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Valor ganho estimado</p>
            <p className="font-display font-mono-num mt-1 text-[20px] text-[var(--brand)]">
              {formatBrl(perf.totalWonValue)}
            </p>
            <p className="font-mono-num mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
              Disputado: {formatBrl(perf.totalDisputedValue)}
            </p>
          </div>
        </div>

        {/* Distribuição do semáforo */}
        <div className="mt-6 space-y-3">
          <p className="text-[13px] font-semibold text-[var(--ink)]">
            Qualidade do radar atual ({perf.totalMatches} oportunidades avaliadas)
          </p>
          {bars.map((bar) => {
            const pct =
              perf.totalMatches > 0 ? Math.round((bar.count / perf.totalMatches) * 100) : 0;
            return (
              <div key={bar.label} className="space-y-1">
                <div className="font-mono-num flex justify-between text-[12.5px]">
                  <span className="text-[var(--ink-secondary)]">{bar.label}</span>
                  <span className="font-semibold text-[var(--ink)]">
                    {bar.count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                  <div
                    className={`h-full rounded-full transition-all ${bar.color}`}
                    style={{ width: `${Math.max(pct, bar.count > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {perf.averageDisputedTicket !== null && (
          <p className="font-mono-num mt-5 border-t border-[var(--hairline)] pt-4 text-[12.5px] text-[var(--ink-secondary)]">
            Ticket médio das propostas enviadas:{" "}
            <strong className="font-semibold text-[var(--ink)]">
              {formatBrl(perf.averageDisputedTicket)}
            </strong>
          </p>
        )}
      </div>
    </section>
  );
}
