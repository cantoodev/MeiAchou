"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  FileSignature,
  Loader2,
  Plus,
  Trash2,
  Trophy,
} from "lucide-react";
import {
  computeContractMetrics,
  summarizeContractsPortfolio,
  type ContractAlertLevel,
  type ContractStatus,
  type ContractView,
} from "@/modules/contratos/types";

export interface WonMatchCandidate {
  matchId: string;
  numeroControlePncp: string;
  orgaoNome: string;
  objeto: string;
  valorEstimado: number | null;
}

interface ContractsTrackerPanelProps {
  companyId: string;
  wonMatches: WonMatchCandidate[];
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 2,
  });
}

function formatDateBr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("pt-BR");
}

function defaultDateRange(): { start: string; end: string } {
  const now = new Date();
  const nextYear = new Date(now);
  nextYear.setFullYear(now.getFullYear() + 1);
  return {
    start: now.toISOString().slice(0, 10),
    end: nextYear.toISOString().slice(0, 10),
  };
}

function alertBadgeStyle(level: ContractAlertLevel, daysRemaining: number): {
  label: string;
  className: string;
} {
  switch (level) {
    case "vencido":
      return {
        label: `Vencido há ${Math.abs(daysRemaining)}d`,
        className: "bg-[var(--danger-soft)] text-[var(--danger)]",
      };
    case "critico_15d":
      return {
        label: `Vence em ${daysRemaining}d`,
        className: "bg-[var(--danger-soft)] text-[var(--danger)]",
      };
    case "atencao_30d":
      return {
        label: `Vence em ${daysRemaining}d`,
        className: "bg-[var(--warn-soft)] text-[var(--warn)]",
      };
    case "aviso_60d":
      return {
        label: `Vence em ${daysRemaining}d`,
        className: "bg-[var(--bg)] text-[var(--ink-secondary)]",
      };
    case "encerrado":
      return {
        label: "Encerrado",
        className: "bg-[var(--bg)] text-[var(--ink-muted)]",
      };
    default:
      return {
        label: `Ativo · ${daysRemaining}d`,
        className: "bg-[var(--brand-soft)] text-[var(--brand)]",
      };
  }
}

export function ContractsTrackerPanel({
  companyId,
  wonMatches,
}: ContractsTrackerPanelProps) {
  const [contracts, setContracts] = useState<ContractView[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [linkedMatchId, setLinkedMatchId] = useState<string | null>(null);
  const [numeroContrato, setNumeroContrato] = useState("");
  const [orgaoNome, setOrgaoNome] = useState("");
  const [objeto, setObjeto] = useState("");
  const [valorTotal, setValorTotal] = useState("");
  const [valorExecutado, setValorExecutado] = useState("0");
  const [dataInicio, setDataInicio] = useState(() => defaultDateRange().start);
  const [dataFim, setDataFim] = useState(() => defaultDateRange().end);
  const [observacoes, setObservacoes] = useState("");

  const [measurementDrafts, setMeasurementDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    async function loadContracts() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/app/contratos?companyId=${encodeURIComponent(companyId)}`,
        );
        if (!res.ok) {
          throw new Error("Não foi possível carregar os contratos agora.");
        }
        const payload = await res.json();
        if (!cancelled) {
          setContracts(Array.isArray(payload.contracts) ? payload.contracts : []);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Erro ao carregar contratos.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadContracts();
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  const portfolio = useMemo(() => summarizeContractsPortfolio(contracts), [contracts]);

  const unpromotedWonMatches = useMemo(() => {
    const linked = new Set(contracts.map((c) => c.matchId).filter(Boolean));
    return wonMatches.filter((m) => !linked.has(m.matchId));
  }, [contracts, wonMatches]);

  function openFormFromMatch(match: WonMatchCandidate) {
    const dates = defaultDateRange();
    setLinkedMatchId(match.matchId);
    setNumeroContrato(match.numeroControlePncp.slice(0, 40));
    setOrgaoNome(match.orgaoNome);
    setObjeto(match.objeto);
    setValorTotal(match.valorEstimado !== null ? String(match.valorEstimado) : "");
    setValorExecutado("0");
    setDataInicio(dates.start);
    setDataFim(dates.end);
    setObservacoes("");
    setFormOpen(true);
    setStatusFeedback(null);
  }

  function openBlankForm() {
    const dates = defaultDateRange();
    setLinkedMatchId(null);
    setNumeroContrato("");
    setOrgaoNome("");
    setObjeto("");
    setValorTotal("");
    setValorExecutado("0");
    setDataInicio(dates.start);
    setDataFim(dates.end);
    setObservacoes("");
    setFormOpen(true);
    setStatusFeedback(null);
  }

  async function handleCreateContract(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setStatusFeedback(null);

    const parsedTotal = Number(valorTotal.replace(",", "."));
    const parsedExec = Number(valorExecutado.replace(",", ".") || "0");
    if (!Number.isFinite(parsedTotal) || parsedTotal < 0) {
      setErrorMsg("Informe um valor total válido.");
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/app/contratos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          matchId: linkedMatchId,
          numeroContrato,
          orgaoNome,
          objeto,
          valorTotal: parsedTotal,
          valorExecutado: Number.isFinite(parsedExec) && parsedExec >= 0 ? parsedExec : 0,
          dataInicio,
          dataFim,
          observacoes: observacoes.trim() || null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Não foi possível salvar o contrato.");
        return;
      }
      if (data?.contract) {
        setContracts((prev) =>
          [...prev, data.contract as ContractView].sort(
            (a, b) => new Date(a.dataFim).getTime() - new Date(b.dataFim).getTime(),
          ),
        );
        setFormOpen(false);
        setStatusFeedback("Contrato registrado no painel.");
      }
    } catch {
      setErrorMsg("Falha de conexão ao salvar o contrato.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePatchContract(
    contractId: string,
    patch: Partial<{
      valorExecutado: number;
      aditivosCount: number;
      status: ContractStatus;
    }>,
    message: string,
  ) {
    setErrorMsg(null);
    setStatusFeedback(null);
    try {
      const res = await fetch("/api/app/contratos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          contractId,
          ...patch,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Não foi possível atualizar o contrato.");
        return;
      }
      if (data?.contract) {
        setContracts((prev) =>
          prev.map((item) =>
            item.id === contractId ? (data.contract as ContractView) : item,
          ),
        );
        setStatusFeedback(message);
      }
    } catch {
      setErrorMsg("Falha de conexão ao atualizar o contrato.");
    }
  }

  async function handleDeleteContract(contractId: string) {
    setErrorMsg(null);
    setStatusFeedback(null);
    try {
      const res = await fetch("/api/app/contratos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, contractId }),
      });
      if (!res.ok) {
        setErrorMsg("Não foi possível remover o contrato.");
        return;
      }
      setContracts((prev) => prev.filter((c) => c.id !== contractId));
      setStatusFeedback("Contrato removido.");
    } catch {
      setErrorMsg("Falha de conexão ao remover o contrato.");
    }
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho + KPIs */}
      <div className="surface-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--brand)]">
              <FileSignature className="h-3.5 w-3.5" />
              Tracker de Contratos
            </div>
            <h2 className="font-display mt-1 text-[21px] text-[var(--ink)]">
              Vigências, medições, aditivos e saldo contratado
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
              Acompanhe os contratos conquistados após o ganho no PNCP e antecipe renovações
              antes do vencimento.
            </p>
          </div>

          <button
            type="button"
            onClick={openBlankForm}
            className="btn-primary h-10 shrink-0 px-4 text-[13px]"
          >
            <Plus className="h-4 w-4" />
            Novo contrato
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 divide-y divide-[var(--hairline)] rounded-[18px] bg-[var(--bg)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Contratos ativos</p>
            <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--ink)]">
              {portfolio.activeCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Valor contratado</p>
            <p className="font-display font-mono-num mt-1 text-[20px] text-[var(--brand)]">
              {formatBrl(portfolio.totalContractedValue)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Saldo a executar</p>
            <p className="font-display font-mono-num mt-1 text-[20px] text-[var(--ink)]">
              {formatBrl(portfolio.totalRemainingBalance)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Vencendo (≤ 30 dias)</p>
            <p
              className={`font-display font-mono-num mt-1 text-[22px] ${
                portfolio.expiringSoonCount + portfolio.expiredActiveCount > 0
                  ? "text-[var(--warn)]"
                  : "text-[var(--ink)]"
              }`}
            >
              {portfolio.expiringSoonCount + portfolio.expiredActiveCount}
            </p>
          </div>
        </div>
      </div>

      {/* Sugestão 1-clique para promover oportunidades marcadas como Ganhas */}
      {unpromotedWonMatches.length > 0 && (
        <div className="surface-card-sm p-5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--brand)]">
            <Trophy className="h-4 w-4" />
            Vitórias prontas para virar contrato ({unpromotedWonMatches.length})
          </div>
          <div className="mt-3 space-y-2">
            {unpromotedWonMatches.slice(0, 3).map((match) => (
              <div
                key={match.matchId}
                className="flex flex-col justify-between gap-2 rounded-[14px] bg-[var(--bg)] p-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-[var(--ink)]">
                    {match.orgaoNome}
                  </p>
                  <p className="truncate text-[12.5px] text-[var(--ink-secondary)]">
                    {match.objeto}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openFormFromMatch(match)}
                  className="btn-secondary h-9 shrink-0 px-3.5 text-[12.5px]"
                >
                  Promover para contrato
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Formulário de novo contrato */}
      {formOpen && (
        <form onSubmit={handleCreateContract} className="surface-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[17px] text-[var(--ink)]">
              {linkedMatchId ? "Promover vitória para contrato" : "Cadastrar novo contrato"}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-[12.5px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              Fechar
            </button>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Número do contrato / empenho</span>
              <input
                type="text"
                required
                placeholder="Ex.: CT 042/2026"
                value={numeroContrato}
                onChange={(e) => setNumeroContrato(e.target.value)}
                className="input-field font-mono-num mt-1 h-10 w-full px-3 text-[13.5px]"
              />
            </label>
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Órgão contratante</span>
              <input
                type="text"
                required
                placeholder="Ex.: Prefeitura Municipal de Contagem"
                value={orgaoNome}
                onChange={(e) => setOrgaoNome(e.target.value)}
                className="input-field mt-1 h-10 w-full px-3 text-[13.5px]"
              />
            </label>
          </div>

          <label className="block text-[12.5px]">
            <span className="text-[var(--ink-secondary)]">Objeto do contrato</span>
            <input
              type="text"
              required
              placeholder="Resumo do serviço ou fornecimento contratado"
              value={objeto}
              onChange={(e) => setObjeto(e.target.value)}
              className="input-field mt-1 h-10 w-full px-3 text-[13.5px]"
            />
          </label>

          <div className="grid gap-3.5 sm:grid-cols-4">
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Valor total (R$)</span>
              <input
                type="number"
                step="0.01"
                min={0}
                required
                value={valorTotal}
                onChange={(e) => setValorTotal(e.target.value)}
                className="input-field font-mono-num mt-1 h-10 w-full px-3 text-[13.5px]"
              />
            </label>
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Já executado (R$)</span>
              <input
                type="number"
                step="0.01"
                min={0}
                value={valorExecutado}
                onChange={(e) => setValorExecutado(e.target.value)}
                className="input-field font-mono-num mt-1 h-10 w-full px-3 text-[13.5px]"
              />
            </label>
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Início vigência</span>
              <input
                type="date"
                required
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="input-field font-mono-num mt-1 h-10 w-full px-3 text-[13.5px]"
              />
            </label>
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Fim vigência</span>
              <input
                type="date"
                required
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="input-field font-mono-num mt-1 h-10 w-full px-3 text-[13.5px]"
              />
            </label>
          </div>

          <label className="block text-[12.5px]">
            <span className="text-[var(--ink-secondary)]">Observações (opcional)</span>
            <input
              type="text"
              placeholder="Fiscal do contrato, prazo de pagamento, notas fiscais..."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="input-field mt-1 h-10 w-full px-3 text-[13.5px]"
            />
          </label>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-secondary h-10 px-4 text-[13px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary h-10 px-5 text-[13px]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Salvar contrato"
              )}
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-[14px] bg-[var(--danger-soft)] px-4 py-3 text-[13px] text-[var(--danger)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {statusFeedback && (
        <div className="flex items-center gap-2 rounded-[14px] bg-[var(--brand-soft)] px-4 py-3 text-[13px] text-[var(--brand)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {statusFeedback}
        </div>
      )}

      {/* Lista de contratos */}
      <div className="surface-card p-6">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-[13.5px] text-[var(--ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
            Carregando contratos...
          </div>
        ) : contracts.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-[14px] text-[var(--ink-secondary)]">
              Nenhum contrato cadastrado para esta empresa ainda.
            </p>
            <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
              Clique em “Novo contrato” ou marque uma oportunidade como ganha no Radar para
              promover em 1 clique.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--hairline)]">
            {contracts.map((contract) => {
              const metrics = computeContractMetrics(contract);
              const badge = alertBadgeStyle(metrics.alertLevel, metrics.daysRemaining);
              const draftAdd = measurementDrafts[contract.id] ?? "";

              return (
                <article key={contract.id} className="py-5 first:pt-1 last:pb-1">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                        <span className="font-mono-num font-semibold text-[var(--ink-muted)]">
                          {contract.numeroContrato}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {contract.aditivosCount > 0 && (
                          <span className="rounded-full bg-[var(--bg)] px-2.5 py-0.5 font-semibold text-[var(--ink-secondary)]">
                            {contract.aditivosCount} aditivo
                            {contract.aditivosCount > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1.5 text-[15.5px] font-semibold text-[var(--ink)]">
                        {contract.orgaoNome}
                      </h3>
                      <p className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
                        {contract.objeto}
                      </p>
                      <p className="font-mono-num mt-1.5 inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-muted)]">
                        <CalendarClock className="h-3.5 w-3.5" />
                        Vigência: {formatDateBr(contract.dataInicio)} até{" "}
                        {formatDateBr(contract.dataFim)}
                      </p>
                    </div>

                    <div className="shrink-0 text-left sm:text-right">
                      <p className="text-[11px] text-[var(--ink-muted)]">Valor contratado</p>
                      <p className="font-mono-num text-[17px] font-semibold text-[var(--ink)]">
                        {formatBrl(contract.valorTotal)}
                      </p>
                      <p className="font-mono-num text-[12px] text-[var(--brand)]">
                        Saldo: {formatBrl(metrics.saldoRestante)}
                      </p>
                    </div>
                  </div>

                  {/* Barra de execução */}
                  <div className="mt-3.5">
                    <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-muted)]">
                      <span>
                        Executado:{" "}
                        <strong className="font-mono-num font-semibold text-[var(--ink)]">
                          {formatBrl(contract.valorExecutado)}
                        </strong>
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--ink)]">
                        {metrics.percentualExecutado}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                      <div
                        className="h-full rounded-full bg-[var(--brand)] transition-all"
                        style={{ width: `${metrics.percentualExecutado}%` }}
                      />
                    </div>
                  </div>

                  {/* Ações rápidas de medição, aditivo e status */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          placeholder="+ Medição (R$)"
                          value={draftAdd}
                          onChange={(e) =>
                            setMeasurementDrafts((prev) => ({
                              ...prev,
                              [contract.id]: e.target.value,
                            }))
                          }
                          className="input-field font-mono-num h-8 w-36 px-2.5 text-[12px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const addVal = Number(draftAdd.replace(",", "."));
                            if (!Number.isFinite(addVal) || addVal <= 0) return;
                            const nextExec = Number(
                              (contract.valorExecutado + addVal).toFixed(2),
                            );
                            setMeasurementDrafts((prev) => ({ ...prev, [contract.id]: "" }));
                            void handlePatchContract(
                              contract.id,
                              { valorExecutado: nextExec },
                              "Medição registrada.",
                            );
                          }}
                          className="btn-secondary h-8 px-3 text-[12px]"
                        >
                          Somar
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void handlePatchContract(
                            contract.id,
                            { aditivosCount: contract.aditivosCount + 1 },
                            "Aditivo registrado.",
                          )
                        }
                        className="btn-secondary h-8 px-3 text-[12px]"
                      >
                        +1 aditivo
                      </button>

                      <select
                        aria-label="Status do contrato"
                        value={contract.status}
                        onChange={(e) =>
                          void handlePatchContract(
                            contract.id,
                            { status: e.target.value as ContractStatus },
                            "Status atualizado.",
                          )
                        }
                        className="input-field h-8 px-2.5 text-[12px]"
                      >
                        <option value="ativo">Ativo</option>
                        <option value="renovado">Renovado</option>
                        <option value="suspenso">Suspenso</option>
                        <option value="encerrado">Encerrado</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDeleteContract(contract.id)}
                      title="Remover contrato"
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remover
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
