"use client";

import { useCallback, useEffect, useState } from "react";
import { Calculator, Clock, ExternalLink, Loader2, Search } from "lucide-react";
import { BRAZIL_UFS } from "@/modules/geo/brazil-ufs";
import type { ExternalProposalDraft } from "@/components/proposal-kit-panel";

interface ExplorerOpportunity {
  id: string;
  numeroControlePncp: string;
  orgaoNome: string;
  municipio: string;
  uf: string;
  objeto: string;
  modalidade: string | null;
  exclusivoMeEpp: boolean;
  valorEstimado: number | null;
  dataEncerramento: string | null;
  linkSistemaOrigem: string | null;
}

type DeadlineWindow = "open" | "today" | "3d" | "7d" | "all";

interface OpportunityExplorerProps {
  defaultUf?: string;
  onPrepareProposal?: (opp: ExternalProposalDraft) => void;
}

function formatCountdown(isoDate: string | null): string {
  if (!isoDate) return "Prazo no edital";
  const diffMs = new Date(isoDate).getTime() - Date.now();
  if (diffMs <= 0) return "Encerrada";
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `Fecha em ${Math.max(1, hours)}h`;
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return days === 1 ? "Fecha amanhã" : `Fecha em ${days} dias`;
}

export function OpportunityExplorer({
  defaultUf = "ALL",
  onPrepareProposal,
}: OpportunityExplorerProps) {
  const [query, setQuery] = useState("");
  const [uf, setUf] = useState(defaultUf.toUpperCase() || "ALL");
  const [municipio, setMunicipio] = useState("");
  const [deadlineWindow, setDeadlineWindow] = useState<DeadlineWindow>("open");
  const [onlyMeEpp, setOnlyMeEpp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<ExplorerOpportunity[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({
        deadlineWindow,
        onlyMeEpp: onlyMeEpp ? "true" : "false",
      });
      if (uf && uf !== "ALL") qs.set("uf", uf);
      if (query.trim()) qs.set("q", query.trim());
      if (municipio.trim()) qs.set("municipio", municipio.trim());

      const res = await fetch(`/api/app/oportunidades/buscar?${qs.toString()}`);
      if (!res.ok) {
        setErrorMsg("Não foi possível consultar a base PNCP agora.");
        return;
      }
      const data = (await res.json()) as { items: ExplorerOpportunity[] };
      setItems(data.items ?? []);
    } catch {
      setErrorMsg("Erro de rede ao buscar licitações.");
    } finally {
      setLoading(false);
    }
  }, [deadlineWindow, municipio, onlyMeEpp, query, uf]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runSearch();
    }, 220);
    return () => window.clearTimeout(timer);
  }, [runSearch]);

  return (
    <section className="surface-card mt-5 p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-[19px] text-[var(--ink)]">
            Busca livre & Propostas abertas (Brasil)
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
            Pesquise em toda a base coletada do PNCP nos 27 estados com contagem regressiva de
            prazo.
          </p>
        </div>
        <span className="font-mono-num text-[12.5px] font-semibold text-[var(--ink-muted)]">
          {loading ? "Buscando..." : `${items.length} resultados`}
        </span>
      </div>

      {/* Filtros */}
      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_130px_180px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="text"
            placeholder="Palavra-chave no objeto, órgão ou controle PNCP..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="input-field h-10 w-full pl-10 pr-4 text-[13.5px]"
          />
        </div>
        <select
          aria-label="Filtrar por estado (UF)"
          value={uf}
          onChange={(e) => setUf(e.target.value)}
          className="input-field h-10 w-full px-3 text-[13.5px]"
        >
          <option value="ALL">Todo o Brasil</option>
          {BRAZIL_UFS.map((state) => (
            <option key={state.code} value={state.code}>
              {state.code} — {state.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Município (ex.: Curitiba)"
          value={municipio}
          onChange={(e) => setMunicipio(e.target.value)}
          className="input-field h-10 w-full px-3.5 text-[13.5px]"
        />
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[12px] bg-[var(--bg)] px-3.5 text-[13px] text-[var(--ink-secondary)]">
          <input
            type="checkbox"
            checked={onlyMeEpp}
            onChange={(e) => setOnlyMeEpp(e.target.checked)}
            className="h-4 w-4 accent-[var(--brand)]"
          />
          Exclusiva ME/EPP
        </label>
      </div>

      {/* Janela de encerramento */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            ["open", "Todas abertas"],
            ["today", "Fecha hoje"],
            ["3d", "Até 3 dias"],
            ["7d", "Até 7 dias"],
            ["all", "Incluir encerradas"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setDeadlineWindow(key)}
            className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
              deadlineWindow === key
                ? "bg-[var(--brand)] text-white"
                : "bg-[var(--bg)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <p className="mt-4 text-[13px] text-[var(--danger)]">{errorMsg}</p>
      )}

      {/* Resultados */}
      <div className="mt-5 divide-y divide-[var(--hairline)]">
        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[13.5px] text-[var(--ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
            Consultando licitações...
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-[13.5px] text-[var(--ink-muted)]">
            Nenhuma licitação encontrada para os filtros aplicados.
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-start"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                  <span className="rounded-full bg-[var(--bg)] px-2.5 py-0.5 font-semibold text-[var(--ink-secondary)]">
                    {item.municipio}/{item.uf}
                  </span>
                  {item.exclusivoMeEpp && (
                    <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 font-semibold text-[var(--brand)]">
                      Exclusiva ME/EPP
                    </span>
                  )}
                  <span className="font-mono-num inline-flex items-center gap-1 text-[var(--ink-muted)]">
                    <Clock className="h-3 w-3" />
                    {formatCountdown(item.dataEncerramento)}
                  </span>
                </div>
                <p className="mt-1.5 text-[14px] font-medium leading-snug text-[var(--ink)]">
                  {item.objeto}
                </p>
                <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
                  {item.orgaoNome}
                  {item.modalidade ? ` · ${item.modalidade}` : ""}
                </p>
              </div>

              <div className="flex shrink-0 flex-row items-center justify-between gap-3 sm:flex-col sm:items-end">
                <p className="font-mono-num text-[14px] font-semibold text-[var(--ink)]">
                  {item.valorEstimado !== null && item.valorEstimado > 0
                    ? item.valorEstimado.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                        maximumFractionDigits: 0,
                      })
                    : "Valor no edital"}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {onPrepareProposal && (
                    <button
                      type="button"
                      onClick={() =>
                        onPrepareProposal({
                          source: "buscar",
                          numeroControlePncp: item.numeroControlePncp,
                          orgaoNome: item.orgaoNome,
                          municipio: item.municipio,
                          uf: item.uf,
                          objeto: item.objeto,
                          valorEstimado: item.valorEstimado,
                          linkSistemaOrigem: item.linkSistemaOrigem,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--brand)] hover:underline"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      Montar proposta
                    </button>
                  )}
                  {item.linkSistemaOrigem && (
                    <a
                      href={item.linkSistemaOrigem}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    >
                      Portal oficial
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
