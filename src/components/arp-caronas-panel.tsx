"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  ExternalLink,
  Layers,
  Loader2,
  Search,
} from "lucide-react";
import type { ArpItemView } from "@/modules/arp/parser";

interface ArpCaronasPanelProps {
  companyId: string;
}

interface ArpApiResponse {
  items: ArpItemView[];
  totalFetched: number;
  period: {
    dataInicial: string;
    dataFinal: string;
    days: number;
  };
  warning: string | null;
}

function formatDateBr(iso: string | null): string {
  if (!iso) return "Não informada";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Não informada";
  return date.toLocaleDateString("pt-BR");
}

export function ArpCaronasPanel({ companyId }: ArpCaronasPanelProps) {
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [days, setDays] = useState<15 | 30 | 60>(30);
  const [onlyActive, setOnlyActive] = useState(true);
  const [data, setData] = useState<ArpApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadArps() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({
          companyId,
          days: String(days),
          onlyActive: String(onlyActive),
        });
        if (appliedQuery.trim()) {
          params.set("q", appliedQuery.trim());
        }
        const res = await fetch(`/api/app/arp?${params.toString()}`);
        if (!res.ok) {
          throw new Error("Não foi possível consultar as Atas de Registro de Preços.");
        }
        const payload: ArpApiResponse = await res.json();
        if (!cancelled) setData(payload);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Erro ao consultar atas ARP.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadArps();
    return () => {
      cancelled = true;
    };
  }, [companyId, days, onlyActive, appliedQuery]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAppliedQuery(query);
  }

  return (
    <div className="space-y-4">
      <div className="surface-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--brand)]">
              <Layers className="h-3.5 w-3.5" />
              Mapa de Caronas · Atas de Registro de Preços (ARP)
            </div>
            <h2 className="font-display mt-1 text-[21px] text-[var(--ink)]">
              Atas publicadas no PNCP para monitoramento e adesão
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
              Consulte Atas de Registro de Preços diretamente da base oficial do PNCP. Antes de
              solicitar adesão (carona — Lei 14.133/2021, art. 86), confirme no documento oficial
              se o órgão gerenciador permite adesão e há saldo disponível.
            </p>
          </div>
        </div>

        {/* Filtros */}
        <form
          onSubmit={handleSubmit}
          className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              placeholder="Buscar por objeto, órgão ou número da ata (ex.: pintura, elétrica, limpeza)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input-field h-10 w-full pl-10 pr-4 text-[13.5px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-[var(--bg)] p-1 text-[12px]">
              {([15, 30, 60] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    days === d
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyActive((prev) => !prev)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                onlyActive
                  ? "bg-[var(--brand)] text-white"
                  : "bg-[var(--bg)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Só vigentes
            </button>

            <button type="submit" className="btn-primary h-10 px-4 text-[13px]">
              Filtrar
            </button>
          </div>
        </form>
      </div>

      {data?.warning && (
        <div className="flex items-start gap-2.5 rounded-[16px] bg-[var(--warn-soft)] px-4 py-3 text-[13px] text-[var(--warn)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{data.warning}</span>
        </div>
      )}

      {errorMsg && (
        <div className="surface-card p-6 text-[13.5px] text-[var(--danger)]">{errorMsg}</div>
      )}

      {/* Resultados */}
      <div className="surface-card p-6">
        {loading ? (
          <div className="flex items-center justify-center gap-2.5 py-16 text-[13.5px] text-[var(--ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
            Consultando Atas de Registro de Preços no PNCP...
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-[14px] text-[var(--ink-secondary)]">
              Nenhuma ata encontrada com os filtros atuais.
            </p>
            <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
              Tente ampliar o período para 60 dias ou limpar o termo de busca.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
              <span>
                Exibindo <strong className="font-mono-num text-[var(--ink)]">{data.items.length}</strong>{" "}
                ata(s) na amostra recente do PNCP
              </span>
              <a
                href="https://pncp.gov.br/app/atas"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline"
              >
                Abrir portal de Atas PNCP
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="divide-y divide-[var(--hairline)]">
              {data.items.map((item) => (
                <article key={item.numeroControlePncpAta} className="py-4 first:pt-1 last:pb-1">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                        <span className="font-mono-num font-semibold text-[var(--ink-muted)]">
                          Ata {item.numeroAta}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            item.cancelado
                              ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                              : item.vigente
                                ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                                : "bg-[var(--bg)] text-[var(--ink-muted)]"
                          }`}
                        >
                          {item.cancelado
                            ? "Cancelada"
                            : item.vigente
                              ? item.daysRemaining !== null
                                ? `Vigente · ${item.daysRemaining}d`
                                : "Vigente"
                              : "Encerrada"}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-[15px] font-semibold text-[var(--ink)]">
                        {item.orgaoNome}
                      </h3>
                      {item.unidadeNome && (
                        <p className="text-[12px] text-[var(--ink-muted)]">
                          {item.unidadeNome}
                        </p>
                      )}
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                        {item.objeto}
                      </p>
                      <p className="font-mono-num mt-2 inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-muted)]">
                        <CalendarClock className="h-3.5 w-3.5" />
                        Vigência: {formatDateBr(item.vigenciaInicio)} até{" "}
                        {formatDateBr(item.vigenciaFim)}
                      </p>
                    </div>

                    <a
                      href={item.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-secondary h-9 shrink-0 px-3.5 text-[12.5px]"
                    >
                      Ver ata no PNCP
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
