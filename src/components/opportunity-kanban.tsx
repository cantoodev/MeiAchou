"use client";

import { ArrowRight, CheckCircle2, FileText, Trophy, XCircle } from "lucide-react";
import type { ClientMatchItem } from "@/components/client-portal-workbench";
import { groupMatchesForKanban, type KanbanColumnKey } from "@/modules/matching/kanban";

interface OpportunityKanbanProps {
  matches: ClientMatchItem[];
  onOpenDetail: (matchId: string) => void;
  onOpenKit: (matchId: string) => void;
  onFeedback: (
    matchId: string,
    response: "interested" | "wrong_city" | "low_value" | "wrong_service",
  ) => Promise<void>;
  onOutcome: (matchId: string, outcome: "submitted" | "won" | "lost") => Promise<void>;
}

const COLUMN_META: Array<{
  key: KanbanColumnKey;
  title: string;
  hint: string;
}> = [
  { key: "novas", title: "Novas", hint: "Triagem inicial" },
  { key: "analisando", title: "Analisando", hint: "Preparando proposta" },
  { key: "enviadas", title: "Proposta enviada", hint: "Aguardando resultado" },
  { key: "resultado", title: "Resultado", hint: "Ganhas e encerradas" },
];

export function OpportunityKanban({
  matches,
  onOpenDetail,
  onOpenKit,
  onFeedback,
  onOutcome,
}: OpportunityKanbanProps) {
  const columns = groupMatchesForKanban(matches);

  return (
    <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMN_META.map((col) => {
        const cards = columns[col.key];
        return (
          <div
            key={col.key}
            className="flex min-h-[320px] flex-col rounded-[18px] bg-[var(--bg)] p-3.5"
          >
            <div className="flex items-center justify-between px-1 pb-3">
              <div>
                <h3 className="font-display text-[15px] text-[var(--ink)]">{col.title}</h3>
                <p className="text-[11px] text-[var(--ink-muted)]">{col.hint}</p>
              </div>
              <span className="font-mono-num rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                {cards.length}
              </span>
            </div>

            <div className="flex-1 space-y-2.5">
              {cards.length === 0 ? (
                <p className="rounded-[14px] border border-dashed border-[var(--hairline)] px-3 py-8 text-center text-[12px] text-[var(--ink-muted)]">
                  Sem itens nesta etapa.
                </p>
              ) : (
                cards.map((item) => {
                  const dotColor =
                    item.semaforo === "vale"
                      ? "bg-[var(--brand)]"
                      : item.semaforo === "avalie"
                        ? "bg-[var(--warn)]"
                        : "bg-[var(--ink-muted)]";

                  return (
                    <article
                      key={item.matchId}
                      className="rounded-[15px] bg-[var(--surface-elevated)] p-3.5 shadow-xs transition-transform hover:-translate-y-0.5"
                    >
                      <div className="font-mono-num flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="inline-flex items-center gap-1.5 font-semibold uppercase text-[var(--ink)]">
                          <span className={`status-dot ${dotColor}`} />
                          {item.semaforo} · {item.score}
                        </span>
                        <span className="truncate">{item.municipio}</span>
                      </div>

                      <h4 className="mt-1.5 line-clamp-2 text-[13.5px] font-semibold leading-snug text-[var(--ink)]">
                        {item.orgaoNome}
                      </h4>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                        {item.objeto}
                      </p>

                      <div className="font-mono-num mt-2.5 flex items-center justify-between text-[11.5px]">
                        <span className="font-semibold text-[var(--ink)]">
                          {item.valorEstimado !== null
                            ? item.valorEstimado.toLocaleString("pt-BR", {
                                style: "currency",
                                currency: "BRL",
                              })
                            : "Valor no edital"}
                        </span>
                        <span className="text-[var(--ink-muted)]">
                          {item.dataEncerramento
                            ? new Date(item.dataEncerramento).toLocaleDateString("pt-BR")
                            : "Sem prazo"}
                        </span>
                      </div>

                      {/* Ações rápidas de detalhe e kit */}
                      <div className="mt-3 flex items-center justify-between border-t border-[var(--hairline)] pt-2.5 text-[11.5px] font-semibold">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.matchId)}
                          className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                        >
                          <FileText className="h-3 w-3" />
                          Itens/edital
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenKit(item.matchId)}
                          className="text-[var(--brand)] hover:underline"
                        >
                          Kit
                        </button>
                      </div>

                      {/* Movimentação de coluna em 1 clique */}
                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                        {col.key === "novas" && (
                          <>
                            <button
                              type="button"
                              onClick={() => onFeedback(item.matchId, "interested")}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 font-semibold text-[var(--brand)] hover:bg-[var(--brand)] hover:text-white"
                            >
                              Analisar
                              <ArrowRight className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onFeedback(item.matchId, "wrong_service")}
                              className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                            >
                              Ignorar
                            </button>
                          </>
                        )}

                        {col.key === "analisando" && (
                          <button
                            type="button"
                            onClick={() => onOutcome(item.matchId, "submitted")}
                            className="inline-flex w-full items-center justify-center gap-1 rounded-full bg-[var(--brand)] px-2.5 py-1 font-semibold text-white hover:bg-[var(--brand-hover)]"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Enviei proposta
                          </button>
                        )}

                        {col.key === "enviadas" && (
                          <>
                            <button
                              type="button"
                              onClick={() => onOutcome(item.matchId, "won")}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 font-semibold text-[var(--brand)] hover:bg-[var(--brand)] hover:text-white"
                            >
                              <Trophy className="h-3 w-3" />
                              Ganhei
                            </button>
                            <button
                              type="button"
                              onClick={() => onOutcome(item.matchId, "lost")}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                            >
                              <XCircle className="h-3 w-3" />
                              Não ganhei
                            </button>
                          </>
                        )}

                        {col.key === "resultado" && (
                          <span
                            className={`inline-flex w-full items-center justify-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
                              item.status === "won"
                                ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                                : "bg-[var(--surface)] text-[var(--ink-muted)]"
                            }`}
                          >
                            {item.status === "won" ? (
                              <>
                                <Trophy className="h-3 w-3" />
                                Contrato ganho
                              </>
                            ) : (
                              "Não ganha"
                            )}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
