"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BarChart3,
  Loader2,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { formatCnpj } from "@/lib/security/cnpj";
import type { HistoricalIntelligenceReport } from "@/modules/inteligencia/historical";

interface HistoricalIntelligencePanelProps {
  companyId: string;
}

function formatBrl(value: number | null): string {
  if (value === null) return "Sem valor";
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

export function HistoricalIntelligencePanel({
  companyId,
}: HistoricalIntelligencePanelProps) {
  const [data, setData] = useState<HistoricalIntelligenceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [view, setView] = useState<"uasg" | "risco" | "benchmarking">("uasg");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/app/inteligencia?companyId=${encodeURIComponent(companyId)}`,
        );
        if (!res.ok) {
          throw new Error("Não foi possível carregar a inteligência histórica.");
        }
        const payload: HistoricalIntelligenceReport = await res.json();
        if (!cancelled) setData(payload);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Erro ao carregar inteligência.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  if (loading) {
    return (
      <div className="surface-card flex items-center justify-center gap-2.5 py-20 text-[14px] text-[var(--ink-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
        Calculando Score ME/EPP por UASG, Risco dos Órgãos e Benchmarking Setorial...
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="surface-card p-6 text-[13.5px] text-[var(--danger)]">
        {errorMsg ?? "Dados indisponíveis no momento."}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="surface-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--brand)]">
              <TrendingUp className="h-3.5 w-3.5" />
              Inteligência Histórica · Base PNCP MG
            </div>
            <h2 className="font-display mt-1 text-[21px] text-[var(--ink)]">
              Score ME/EPP por Órgão, Risco e Benchmarking Setorial
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
              Indicadores objetivos calculados sobre os editais reais ingeridos em Minas Gerais.
            </p>
          </div>

          <div className="inline-flex rounded-full bg-[var(--bg)] p-1 text-[12px]">
            <button
              type="button"
              onClick={() => setView("uasg")}
              className={`rounded-full px-3.5 py-1.5 transition-colors ${
                view === "uasg"
                  ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Score ME/EPP
            </button>
            <button
              type="button"
              onClick={() => setView("risco")}
              className={`rounded-full px-3.5 py-1.5 transition-colors ${
                view === "risco"
                  ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Risco do Órgão
            </button>
            <button
              type="button"
              onClick={() => setView("benchmarking")}
              className={`rounded-full px-3.5 py-1.5 transition-colors ${
                view === "benchmarking"
                  ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Benchmarking
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 divide-y divide-[var(--hairline)] rounded-[18px] bg-[var(--bg)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Editais analisados (MG)</p>
            <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--ink)]">
              {data.analyzedOpportunities}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Órgãos / UASGs mapeados</p>
            <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--brand)]">
              {data.uniqueAgencies}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">
              Ticket médio do seu radar
            </p>
            <p className="font-display font-mono-num mt-1 text-[20px] text-[var(--ink)]">
              {formatBrl(data.companyAvgMatchedValue)}
            </p>
          </div>
        </div>
      </div>

      {/* Visão 1: Score ME/EPP por UASG / Órgão */}
      {view === "uasg" && (
        <div className="surface-card p-6">
          <h3 className="font-display inline-flex items-center gap-2 text-[17px] text-[var(--ink)]">
            <Award className="h-4 w-4 text-[var(--brand)]" />
            Ranking de Órgãos mais favoráveis a ME / EPP / MEI
          </h3>
          <p className="mt-1 text-[12.5px] text-[var(--ink-secondary)]">
            Combina percentual de editais com exclusividade ME/EPP e recorrência histórica de
            compras no PNCP.
          </p>

          <div className="mt-4 divide-y divide-[var(--hairline)]">
            {data.topMeEppAgencies.map((agency) => (
              <div
                key={agency.agencyKey}
                className="flex flex-col justify-between gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold text-[var(--ink)]">
                    {agency.orgaoNome}
                  </p>
                  <p className="font-mono-num text-[12px] text-[var(--ink-muted)]">
                    {agency.municipio}/MG
                    {agency.orgaoCnpj ? ` · CNPJ ${formatCnpj(agency.orgaoCnpj)}` : ""} ·{" "}
                    {agency.exclusiveMeEppCount}/{agency.totalOpportunities} exclusivas ME/EPP (
                    {agency.exclusiveMeEppPct}%)
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <p className="text-[11px] text-[var(--ink-muted)]">Mediana estimada</p>
                    <p className="font-mono-num text-[13px] font-semibold text-[var(--ink)]">
                      {formatBrl(agency.medianEstimatedValue)}
                    </p>
                  </div>
                  <span
                    className={`font-mono-num rounded-full px-3 py-1 text-[12.5px] font-semibold ${
                      agency.meEppTier === "amigo_me_epp"
                        ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                        : agency.meEppTier === "moderado"
                          ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                          : "bg-[var(--bg)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {agency.meEppScore}/100
                  </span>
                </div>
              </div>
            ))}
            {data.topMeEppAgencies.length === 0 && (
              <p className="py-10 text-center text-[13.5px] text-[var(--ink-muted)]">
                Sem histórico suficiente em MG ainda.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Visão 2: Score de Risco do Órgão */}
      {view === "risco" && (
        <div className="surface-card p-6">
          <h3 className="font-display inline-flex items-center gap-2 text-[17px] text-[var(--ink)]">
            <ShieldAlert className="h-4 w-4 text-[var(--warn)]" />
            Índice de Fricção &amp; Risco Operacional por Órgão
          </h3>
          <p className="mt-1 text-[12.5px] text-[var(--ink-secondary)]">
            Mede sinais objetivos nos editais do órgão: prazos curtos (≤ 4 dias), orçamento
            sigiloso/ausente, falta de link direto e menções restritivas.
          </p>

          <div className="mt-4 divide-y divide-[var(--hairline)]">
            {data.highestRiskAgencies.map((agency) => (
              <div
                key={agency.agencyKey}
                className="flex flex-col justify-between gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-start"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14.5px] font-semibold text-[var(--ink)]">
                      {agency.orgaoNome}
                    </p>
                    <span className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                      {agency.municipio}/MG · {agency.totalOpportunities} edital(is)
                    </span>
                  </div>
                  {agency.riskSignals.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {agency.riskSignals.map((sig) => (
                        <span
                          key={sig}
                          className="rounded-full bg-[var(--bg)] px-2.5 py-0.5 text-[11.5px] text-[var(--ink-secondary)]"
                        >
                          {sig}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-[12px] text-[var(--brand)]">
                      Sem sinais de fricção relevantes na amostra analisada.
                    </p>
                  )}
                </div>

                <span
                  className={`font-mono-num shrink-0 rounded-full px-3 py-1 text-[12.5px] font-semibold ${
                    agency.riskTier === "alto"
                      ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                      : agency.riskTier === "moderado"
                        ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                        : "bg-[var(--brand-soft)] text-[var(--brand)]"
                  }`}
                >
                  Risco {agency.riskScore}/100
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Visão 3: Benchmarking Setorial */}
      {view === "benchmarking" && (
        <div className="surface-card p-6">
          <h3 className="font-display inline-flex items-center gap-2 text-[17px] text-[var(--ink)]">
            <BarChart3 className="h-4 w-4 text-[var(--brand)]" />
            Benchmarking Setorial em Minas Gerais
          </h3>
          <p className="mt-1 text-[12.5px] text-[var(--ink-secondary)]">
            Faixas de valor estimado (P25, Mediana e P75) e participação ME/EPP por segmento de
            atuação.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {data.sectorBenchmarks.map((sector) => (
              <div key={sector.sectorKey} className="rounded-[18px] bg-[var(--bg)] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-[var(--ink)]">
                      {sector.sectorLabel}
                    </p>
                    <p className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                      {sector.opportunityCount} edital(is) · {sector.exclusiveMeEppPct}% ME/EPP
                    </p>
                  </div>
                  <span className="font-mono-num rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--brand)]">
                    Mediana {formatBrl(sector.medianValue)}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-[11.5px]">
                  <div className="rounded-[12px] bg-[var(--surface-elevated)] p-2.5">
                    <p className="text-[var(--ink-muted)]">P25</p>
                    <p className="font-mono-num mt-0.5 font-semibold text-[var(--ink)]">
                      {formatBrl(sector.p25Value)}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[var(--surface-elevated)] p-2.5">
                    <p className="text-[var(--ink-muted)]">Média</p>
                    <p className="font-mono-num mt-0.5 font-semibold text-[var(--ink)]">
                      {formatBrl(sector.averageEstimatedValue)}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[var(--surface-elevated)] p-2.5">
                    <p className="text-[var(--ink-muted)]">P75</p>
                    <p className="font-mono-num mt-0.5 font-semibold text-[var(--ink)]">
                      {formatBrl(sector.p75Value)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
