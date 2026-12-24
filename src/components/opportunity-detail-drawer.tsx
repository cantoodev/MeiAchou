"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  FileText,
  Loader2,
  Package,
  X,
} from "lucide-react";
import type { ClientMatchItem } from "@/components/client-portal-workbench";
import type {
  NormalizedPncpDetailFile,
  NormalizedPncpDetailItem,
} from "@/modules/ingestao-pncp/details-parser";

interface OpportunityDetailsResponse {
  matchId: string;
  opportunityId: string;
  numeroControlePncp: string;
  officialPncpUrl: string | null;
  linkSistemaOrigem: string | null;
  items: NormalizedPncpDetailItem[];
  files: NormalizedPncpDetailFile[];
  fromCache: boolean;
  pncpWarning: string | null;
}

interface OpportunityDetailDrawerProps {
  companyId: string;
  match: ClientMatchItem | null;
  onClose: () => void;
  onOpenKit: (matchId: string) => void;
  onRecordOutcome: (matchId: string, outcome: "submitted" | "won" | "lost") => Promise<void>;
}

export function OpportunityDetailDrawer({
  companyId,
  match,
  onClose,
  onOpenKit,
  onRecordOutcome,
}: OpportunityDetailDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<OpportunityDetailsResponse | null>(null);

  useEffect(() => {
    if (!match) {
      setDetails(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setDetails(null);

    fetch(
      `/api/app/oportunidades/${encodeURIComponent(match.matchId)}/detalhes?companyId=${encodeURIComponent(companyId)}`,
    )
      .then(async (res) => {
        if (!res.ok) throw new Error("Não foi possível carregar os itens e arquivos do PNCP.");
        return (await res.json()) as OpportunityDetailsResponse;
      })
      .then((data) => {
        if (!cancelled) setDetails(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Erro ao consultar detalhes no PNCP.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [companyId, match]);

  return (
    <AnimatePresence>
      {match && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <m.button
            type="button"
            aria-label="Fechar detalhes da oportunidade"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
          />

          <m.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Detalhes de ${match.orgaoNome}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-[640px] flex-col bg-[var(--bg)] shadow-2xl"
          >
            {/* Topo do Drawer */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] px-6 py-5">
              <div className="min-w-0">
                <p className="font-mono-num text-[11.5px] uppercase tracking-wide text-[var(--ink-muted)]">
                  {match.municipio}/{match.uf} · {match.numeroControlePncp}
                </p>
                <h2 className="mt-1 font-display text-[20px] leading-snug text-[var(--ink)]">
                  {match.orgaoNome}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="rail-btn shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Conteúdo com scroll */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Resumo e valor */}
              <div className="surface-card-sm p-5">
                <p className="text-[14px] leading-relaxed text-[var(--ink-secondary)]">
                  {match.objeto}
                </p>
                <div className="font-mono-num mt-4 grid grid-cols-2 gap-3 border-t border-[var(--hairline)] pt-4 text-[13px]">
                  <div>
                    <p className="text-[11.5px] text-[var(--ink-muted)]">Valor estimado</p>
                    <p className="mt-0.5 font-semibold text-[var(--ink)]">
                      {match.valorEstimado !== null
                        ? match.valorEstimado.toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })
                        : "Não informado no PNCP"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11.5px] text-[var(--ink-muted)]">Encerramento</p>
                    <p className="mt-0.5 font-semibold text-[var(--ink)]">
                      {match.dataEncerramento
                        ? new Date(match.dataEncerramento).toLocaleDateString("pt-BR")
                        : "Conferir no edital"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Links oficiais */}
              <div className="flex flex-wrap gap-2.5">
                {details?.officialPncpUrl && (
                  <a
                    href={details.officialPncpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary h-10 px-4 text-[13px]"
                  >
                    Abrir no PNCP
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {(details?.linkSistemaOrigem ?? match.linkSistemaOrigem) && (
                  <a
                    href={details?.linkSistemaOrigem ?? match.linkSistemaOrigem ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary h-10 px-4 text-[13px]"
                  >
                    Ir ao portal de proposta
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onOpenKit(match.matchId);
                    onClose();
                  }}
                  className="btn-secondary h-10 px-4 text-[13px]"
                >
                  Montar kit de proposta
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Estado de carregamento */}
              {loading && (
                <div className="surface-card-sm flex items-center gap-3 p-5 text-[13.5px] text-[var(--ink-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
                  Buscando itens e anexos oficiais no PNCP sob demanda...
                </div>
              )}

              {error && (
                <div className="surface-card-sm flex items-start gap-2.5 p-4 text-[13px] text-[var(--warn)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {details?.pncpWarning && (
                <div className="surface-card-sm flex items-start gap-2.5 p-4 text-[13px] text-[var(--warn)]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{details.pncpWarning}</span>
                </div>
              )}

              {/* Arquivos e Edital */}
              {!loading && details && (
                <section className="surface-card-sm p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 font-display text-[16px] text-[var(--ink)]">
                      <FileText className="h-4 w-4 text-[var(--brand)]" />
                      Editais e arquivos oficiais ({details.files.length})
                    </h3>
                    {details.fromCache && (
                      <span className="text-[11px] text-[var(--ink-muted)]">Em cache</span>
                    )}
                  </div>

                  {details.files.length === 0 ? (
                    <p className="mt-3 text-[13px] text-[var(--ink-muted)]">
                      Nenhum anexo listado pela API do PNCP ainda. Confira diretamente no portal
                      oficial.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-[var(--hairline)]">
                      {details.files.map((file, idx) => (
                        <li key={idx} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-semibold text-[var(--ink)]">
                              {file.title}
                            </p>
                            {file.fileType && (
                              <p className="text-[11.5px] text-[var(--ink-muted)]">
                                {file.fileType}
                              </p>
                            )}
                          </div>
                          <a
                            href={file.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-[var(--brand)] hover:underline"
                          >
                            Abrir
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {/* Itens da compra */}
              {!loading && details && (
                <section className="surface-card-sm p-5">
                  <h3 className="flex items-center gap-2 font-display text-[16px] text-[var(--ink)]">
                    <Package className="h-4 w-4 text-[var(--brand)]" />
                    Itens da contratação ({details.items.length})
                  </h3>

                  {details.items.length === 0 ? (
                    <p className="mt-3 text-[13px] text-[var(--ink-muted)]">
                      Itens detalhados não retornados pelo PNCP para esta compra. Consulte o edital
                      oficial.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-[var(--hairline)]">
                      {details.items.map((item) => (
                        <div key={item.itemNumber} className="py-3 first:pt-1 last:pb-0">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-[13px] leading-relaxed text-[var(--ink)]">
                              <span className="font-mono-num mr-1.5 font-semibold text-[var(--ink-muted)]">
                                #{item.itemNumber}
                              </span>
                              {item.description}
                            </p>
                            {item.totalValue !== null && (
                              <span className="font-mono-num shrink-0 text-[13px] font-semibold text-[var(--ink)]">
                                {item.totalValue.toLocaleString("pt-BR", {
                                  style: "currency",
                                  currency: "BRL",
                                })}
                              </span>
                            )}
                          </div>
                          <p className="font-mono-num mt-1 text-[12px] text-[var(--ink-muted)]">
                            {item.quantity !== null
                              ? `${item.quantity.toLocaleString("pt-BR")} ${item.unit ?? "un"}`
                              : "Quantidade no edital"}
                            {item.unitValue !== null &&
                              ` · Unitário: ${item.unitValue.toLocaleString("pt-BR", {
                                style: "currency",
                                currency: "BRL",
                              })}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Registro de desfecho */}
              <section className="surface-card-sm p-5">
                <p className="text-[12.5px] font-semibold text-[var(--ink)]">
                  Acompanhar resultado desta disputa
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
                  {(
                    [
                      { key: "submitted", label: "Enviei proposta" },
                      { key: "won", label: "Ganhei" },
                      { key: "lost", label: "Não ganhei" },
                    ] as const
                  ).map((opt) => {
                    const active = match.status === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => onRecordOutcome(match.matchId, opt.key)}
                        className={`rounded-full px-3.5 py-1.5 font-semibold transition-colors ${
                          active
                            ? "bg-[var(--brand)] text-white"
                            : "bg-[var(--bg)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              <p className="text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
                Resumo para apoio à decisão. O edital oficial sempre prevalece e deve ser conferido
                antes de enviar sua proposta no portal oficial.
              </p>
            </div>
          </m.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
