"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  Send,
  ShieldAlert,
  MessageSquare,
} from "lucide-react";
import type { ClientMatchItem } from "@/components/client-portal-workbench";
import { analyzeOpportunityWatchdog } from "@/modules/ia/watchdog";
import type { CopilotReplyResult } from "@/modules/ia/copilot";
import type { GeneratedProposalResult } from "@/modules/ia/proposal-generator";

interface AiCopilotPanelProps {
  companyId: string;
  companyPorte: string;
  matches: ClientMatchItem[];
  initialMatchId?: string;
  suggestedPrice?: number | null;
  onApplyToProposalDraft?: (matchId: string) => void;
}

const QUICK_QUESTIONS = [
  "Vale a pena minha empresa disputar este edital?",
  "Quais pontos de atenção ou riscos existem aqui?",
  "Quais documentos e certidões preciso conferir antes de enviar?",
  "Como estruturar minha margem e prazo de entrega?",
] as const;

export function AiCopilotPanel({
  companyId,
  companyPorte,
  matches,
  initialMatchId,
  suggestedPrice,
  onApplyToProposalDraft,
}: AiCopilotPanelProps) {
  const [selectedMatchId, setSelectedMatchId] = useState<string>(
    initialMatchId && matches.some((m) => m.matchId === initialMatchId)
      ? initialMatchId
      : (matches[0]?.matchId ?? ""),
  );
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [copilotReply, setCopilotReply] = useState<CopilotReplyResult | null>(null);
  const [copilotError, setCopilotError] = useState<string | null>(null);

  const [generatingProposal, setGeneratingProposal] = useState(false);
  const [generatedProposal, setGeneratedProposal] =
    useState<GeneratedProposalResult | null>(null);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"carta" | "proposta" | null>(null);

  const activeMatch = useMemo(
    () => matches.find((m) => m.matchId === selectedMatchId) ?? matches[0] ?? null,
    [matches, selectedMatchId],
  );

  const watchdog = useMemo(() => {
    if (!activeMatch) return null;
    return analyzeOpportunityWatchdog({
      objeto: activeMatch.objeto,
      valorEstimado: activeMatch.valorEstimado,
      dataEncerramento: activeMatch.dataEncerramento,
      linkSistemaOrigem: activeMatch.linkSistemaOrigem,
      companyPorte,
    });
  }, [activeMatch, companyPorte]);

  async function askCopilot(promptText: string) {
    if (!activeMatch || !promptText.trim()) return;
    setAsking(true);
    setCopilotError(null);
    try {
      const res = await fetch("/api/app/ia/copiloto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          matchId: activeMatch.matchId,
          question: promptText.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setCopilotError(data?.error ?? "Não foi possível consultar o Copiloto agora.");
        return;
      }
      if (data?.reply) {
        setCopilotReply(data.reply as CopilotReplyResult);
      }
    } catch {
      setCopilotError("Falha de conexão ao consultar o Copiloto.");
    } finally {
      setAsking(false);
    }
  }

  async function handleGenerateProposal() {
    if (!activeMatch) return;
    setGeneratingProposal(true);
    setProposalError(null);
    try {
      const res = await fetch("/api/app/ia/proposta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          matchId: activeMatch.matchId,
          suggestedPrice: suggestedPrice ?? null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setProposalError(data?.error ?? "Não foi possível gerar a proposta agora.");
        return;
      }
      setGeneratedProposal(data as GeneratedProposalResult);
    } catch {
      setProposalError("Falha de conexão ao gerar a proposta.");
    } finally {
      setGeneratingProposal(false);
    }
  }

  function copyText(text: string, field: "carta" | "proposta") {
    navigator.clipboard?.writeText(text);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1800);
  }

  if (!activeMatch || !watchdog) {
    return (
      <div className="surface-card p-8 text-center text-[14px] text-[var(--ink-muted)]">
        Nenhuma oportunidade disponível no radar desta empresa para análise do Copiloto.
      </div>
    );
  }

  const riskBadge =
    watchdog.riskLevel === "alto"
      ? {
          label: "Atenção alta",
          className: "bg-[var(--danger-soft)] text-[var(--danger)]",
        }
      : watchdog.riskLevel === "atencao"
        ? {
            label: "Pontos de conferência",
            className: "bg-[var(--warn-soft)] text-[var(--warn)]",
          }
        : {
            label: "Baixo risco aparente",
            className: "bg-[var(--brand-soft)] text-[var(--brand)]",
          };

  return (
    <div className="space-y-4">
      {/* Seletor de oportunidade ativa */}
      <div className="surface-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--brand)]">
              <MessageSquare className="h-3.5 w-3.5" />
              Inteligência &amp; IA Estruturada
            </div>
            <h2 className="font-display mt-1 text-[21px] text-[var(--ink)]">
              Copiloto Start, Watchdog e Gerador de Proposta
            </h2>
          </div>

          {activeMatch.linkSistemaOrigem && (
            <a
              href={activeMatch.linkSistemaOrigem}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary h-9 shrink-0 px-3.5 text-[12.5px]"
            >
              Abrir edital oficial
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        <label className="mt-4 block text-[12.5px]">
          <span className="text-[var(--ink-secondary)]">Oportunidade em análise</span>
          <select
            value={activeMatch.matchId}
            onChange={(e) => {
              setSelectedMatchId(e.target.value);
              setCopilotReply(null);
              setGeneratedProposal(null);
            }}
            className="input-field mt-1.5 h-11 w-full px-3.5 text-[13.5px]"
          >
            {matches.map((item) => (
              <option key={item.matchId} value={item.matchId}>
                [{item.semaforo.toUpperCase()} · {item.score} pts] {item.orgaoNome} —{" "}
                {item.municipio}/{item.uf}
              </option>
            ))}
          </select>
        </label>

        <p className="mt-3 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
          {activeMatch.objeto}
        </p>
      </div>

      {/* Grid: Watchdog + Copiloto Start */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Watchdog de Pontos de Atenção */}
        <div className="surface-card p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display inline-flex items-center gap-2 text-[17px] text-[var(--ink)]">
              <ShieldAlert className="h-4 w-4 text-[var(--brand)]" />
              Watchdog de Pontos de Atenção
            </h3>
            <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${riskBadge.className}`}>
              {riskBadge.label}
            </span>
          </div>

          {watchdog.flags.length === 0 ? (
            <p className="mt-4 rounded-[14px] bg-[var(--brand-soft)] px-4 py-3 text-[13px] text-[var(--brand)]">
              Nenhum alerta automático disparado nos metadados deste edital. Prossiga com a
              leitura do Termo de Referência oficial.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {watchdog.flags.map((flag) => (
                <div
                  key={flag.code}
                  className="rounded-[14px] bg-[var(--bg)] p-3.5 text-[12.5px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-[var(--ink)]">{flag.title}</p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase ${
                        flag.severity === "alto"
                          ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                          : flag.severity === "atencao"
                            ? "bg-[var(--warn-soft)] text-[var(--warn)]"
                            : "bg-[var(--surface-elevated)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {flag.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--ink-secondary)]">{flag.detail}</p>
                  <p className="mt-1.5 text-[11.5px] text-[var(--ink-muted)]">
                    Base: {flag.legalBasis}
                  </p>
                  <p className="mt-1 font-semibold text-[var(--brand)]">
                    Ação: {flag.actionHint}
                  </p>
                </div>
              ))}
            </div>
          )}

          <p className="mt-3 text-[11.5px] text-[var(--ink-muted)]">{watchdog.disclaimer}</p>
        </div>

        {/* Copiloto Start */}
        <div className="surface-card flex flex-col justify-between p-6">
          <div>
            <h3 className="font-display inline-flex items-center gap-2 text-[17px] text-[var(--ink)]">
              <MessageSquare className="h-4 w-4 text-[var(--brand)]" />
              Copiloto Start
            </h3>
            <p className="mt-1 text-[12.5px] text-[var(--ink-secondary)]">
              Pergunte sobre elegibilidade, riscos, certidões ou precificação desta oportunidade.
            </p>

            {/* Chips de perguntas rápidas */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((qText) => (
                <button
                  key={qText}
                  type="button"
                  disabled={asking}
                  onClick={() => {
                    setQuestion(qText);
                    void askCopilot(qText);
                  }}
                  className="rounded-full bg-[var(--bg)] px-3 py-1.5 text-left text-[11.5px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
                >
                  {qText}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askCopilot(question);
              }}
              className="mt-3.5 flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Digite sua dúvida sobre este edital..."
                className="input-field h-10 flex-1 px-3.5 text-[13px]"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="btn-primary h-10 shrink-0 px-4 text-[13px]"
              >
                {asking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>

            {copilotError && (
              <p className="mt-3 rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--danger)]">
                {copilotError}
              </p>
            )}

            {copilotReply && (
              <div className="mt-4 space-y-3 rounded-[16px] bg-[var(--bg)] p-4 text-[13px]">
                <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
                  <span className="font-semibold uppercase tracking-wider text-[var(--brand)]">
                    {copilotReply.mode === "gemini"
                      ? "Resposta · Gemini IA"
                      : "Resposta · Motor Estruturado"}
                  </span>
                </div>
                <p className="leading-relaxed text-[var(--ink)]">{copilotReply.answer}</p>

                {copilotReply.keyPoints.length > 0 && (
                  <ul className="space-y-1 text-[12.5px] text-[var(--ink-secondary)]">
                    {copilotReply.keyPoints.map((pt) => (
                      <li key={pt}>• {pt}</li>
                    ))}
                  </ul>
                )}

                {copilotReply.cautions.length > 0 && (
                  <div className="rounded-[12px] bg-[var(--warn-soft)] p-3 text-[12px] text-[var(--warn)]">
                    <p className="font-semibold">Pontos de cautela:</p>
                    <ul className="mt-1 space-y-1">
                      {copilotReply.cautions.map((c) => (
                        <li key={c} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-[12.5px] font-semibold text-[var(--brand)]">
                  Próximo passo: {copilotReply.suggestedNextStep}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {copilotReply.disclaimer}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Gerador de Proposta + Carta com IA */}
      <div className="surface-card p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display inline-flex items-center gap-2 text-[17px] text-[var(--ink)]">
              <FileText className="h-4 w-4 text-[var(--brand)]" />
              Gerador de Proposta Comercial &amp; Carta de Apresentação
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
              Usa os dados reais do seu CNPJ, os itens do PNCP em cache e sua referência de preço.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onApplyToProposalDraft && (
              <button
                type="button"
                onClick={() => onApplyToProposalDraft(activeMatch.matchId)}
                className="btn-secondary h-10 px-4 text-[13px]"
              >
                Abrir na Calculadora
              </button>
            )}
            <button
              type="button"
              disabled={generatingProposal}
              onClick={handleGenerateProposal}
              className="btn-primary h-10 px-4 text-[13px]"
            >
              {generatingProposal ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando proposta...
                </>
              ) : (
                <>
                  <MessageSquare className="h-4 w-4" />
                  Gerar proposta estruturada
                </>
              )}
            </button>
          </div>
        </div>

        {proposalError && (
          <p className="mt-3 rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--danger)]">
            {proposalError}
          </p>
        )}

        {generatedProposal && (
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
              <span className="font-semibold text-[var(--ink)]">
                {generatedProposal.tituloProposta}
              </span>
              <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                {generatedProposal.mode === "gemini"
                  ? "Gerado com Gemini IA"
                  : "Gerado em modo estruturado"}
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-[16px] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[12.5px] font-semibold text-[var(--ink)]">
                    Carta de Apresentação
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(generatedProposal.cartaApresentacao, "carta")
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--brand)] hover:underline"
                  >
                    {copiedField === "carta" ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copiada
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
                <pre className="mt-2.5 max-h-64 overflow-auto whitespace-pre-wrap rounded-[12px] bg-[var(--surface-elevated)] p-3.5 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {generatedProposal.cartaApresentacao}
                </pre>
              </div>

              <div className="rounded-[16px] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[12.5px] font-semibold text-[var(--ink)]">
                    Proposta Comercial
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(generatedProposal.propostaComercial, "proposta")
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--brand)] hover:underline"
                  >
                    {copiedField === "proposta" ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copiada
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
                <pre className="mt-2.5 max-h-64 overflow-auto whitespace-pre-wrap rounded-[12px] bg-[var(--surface-elevated)] p-3.5 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                  {generatedProposal.propostaComercial}
                </pre>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[14px] bg-[var(--bg)] p-4 text-[12.5px]">
                <p className="font-semibold text-[var(--ink)]">Premissas de execução</p>
                <ul className="mt-2 space-y-1 text-[var(--ink-secondary)]">
                  {generatedProposal.premissasExecucao.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[14px] bg-[var(--bg)] p-4 text-[12.5px]">
                <p className="font-semibold text-[var(--ink)]">Checklist de conferência</p>
                <ul className="mt-2 space-y-1 text-[var(--ink-secondary)]">
                  {generatedProposal.checklistConferencia.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-[11.5px] text-[var(--ink-muted)]">
              {generatedProposal.disclaimer}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
