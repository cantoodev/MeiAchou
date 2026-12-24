"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AnimatePresence, m } from "framer-motion";
import { ArrowRight, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { formatCnpj, isValidCnpj, stripCnpj } from "@/lib/security/cnpj";
import type { ReadinessDiagnosis } from "@/modules/consulta-cnpj/types";

interface OpportunityPreviewItem {
  municipio: string;
  uf: string;
  semaforo: "vale" | "avalie";
  score: number;
  objetoResumo: string;
  valorEstimado: number | null;
  dataEncerramento: string | null;
  primaryReason: string;
}

interface DiagnosisApiResponse {
  company: {
    cnpj: string;
    razaoSocial: string;
    nomeFantasia: string | null;
    municipio: string;
    uf: string;
    porte: string;
    situacaoCadastral: string;
    cnaes: Array<{ code: string; description: string; isPrimary: boolean }>;
  };
  diagnosis: ReadinessDiagnosis;
  opportunitiesPreview?: {
    totalEvaluatedMg: number;
    compatibleCount: number;
    valeCount: number;
    sample: OpportunityPreviewItem[];
  };
}

export function CnpjDiagnosisWorkbench() {
  const [cnpjInput, setCnpjInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiagnosisApiResponse | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const digits = stripCnpj(cnpjInput);
    if (!isValidCnpj(digits)) {
      setError("Digite um CNPJ válido com 14 números para gerar o diagnóstico.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/public/cnpj-diagnostico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cnpj: digits }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Não foi possível consultar este CNPJ agora.");
        setResult(null);
        return;
      }

      setResult(data as DiagnosisApiResponse);
    } catch {
      setError("Erro de conexão ao consultar o CNPJ. Tente novamente em instantes.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const entrarHref = result
    ? `/entrar?cnpj=${encodeURIComponent(stripCnpj(result.company.cnpj))}`
    : "/entrar";

  return (
    <div className="w-full">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:items-stretch"
        noValidate
      >
        <label htmlFor="cnpj-input" className="sr-only">
          Número do CNPJ
        </label>
        <input
          id="cnpj-input"
          name="cnpj"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="00.000.000/0001-00"
          value={cnpjInput}
          onChange={(e) => setCnpjInput(formatCnpj(e.target.value))}
          maxLength={18}
          className="input-field font-mono-num h-12 w-full rounded-full px-5 text-[15px] sm:flex-1"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn-primary h-12 w-full px-7 text-[14.5px] sm:w-auto"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Consultando...
            </>
          ) : (
            <>
              Consultar grátis
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-snug text-[var(--ink-muted)] sm:items-center">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand)] sm:mt-0" />
        <span>Sem criar conta. Nunca pedimos senha do gov.br nem do SICAF.</span>
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-[14px] bg-[var(--danger-soft)] px-4 py-3 text-[13.5px] text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      <AnimatePresence mode="wait">
        {result && (
          <m.section
            key={result.company.cnpj}
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="mt-7 overflow-hidden rounded-[18px] bg-[var(--surface-elevated)]"
          >
            {/* Resumo da empresa consultada */}
            <div className="flex flex-col justify-between gap-5 border-b border-[var(--hairline)] p-6 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <p className="font-mono-num text-[11.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                  {formatCnpj(result.company.cnpj)} · {result.company.porte} ·{" "}
                  {result.company.municipio}/{result.company.uf}
                </p>
                <h3 className="mt-1 font-display text-[22px] text-[var(--ink)]">
                  {result.company.nomeFantasia || result.company.razaoSocial}
                </h3>
                <p className="mt-1 text-[14px] text-[var(--ink-secondary)]">
                  {result.diagnosis.summary}
                </p>
              </div>
              <div className="shrink-0 text-left sm:min-w-[150px] sm:text-right">
                <p className="text-[12px] text-[var(--ink-muted)]">Índice de prontidão</p>
                <p className="font-display font-mono-num text-[32px] text-[var(--brand)]">
                  {result.diagnosis.score}%
                </p>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--brand)] transition-all"
                    style={{ width: `${Math.min(100, Math.max(4, result.diagnosis.score))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Prévia de oportunidades compatíveis em MG */}
            {result.opportunitiesPreview && result.diagnosis.inInitialScopeMg && (
              <div className="border-b border-[var(--hairline)] bg-[var(--surface)] p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[14.5px] font-semibold text-[var(--ink)]">
                      {result.opportunitiesPreview.compatibleCount > 0
                        ? `Encontramos ${result.opportunitiesPreview.compatibleCount} oportunidade(s) compatível(is) em MG`
                        : `Analisamos ${result.opportunitiesPreview.totalEvaluatedMg} oportunidade(s) recentes em MG`}
                    </p>
                    <p className="text-[12.5px] text-[var(--ink-secondary)]">
                      {result.opportunitiesPreview.compatibleCount > 0
                        ? `${result.opportunitiesPreview.valeCount} com semáforo "vale participar" na base atual do PNCP.`
                        : "Nenhuma oportunidade desta rodada combinou com os CNAEs mapeados desta empresa."}
                    </p>
                  </div>
                  <Link
                    href={entrarHref}
                    className="btn-secondary h-9 shrink-0 px-4 text-[12.5px]"
                  >
                    Ver tudo no painel
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {result.opportunitiesPreview.sample.length > 0 && (
                  <div className="mt-4 space-y-2.5">
                    {result.opportunitiesPreview.sample.map((opp, index) => (
                      <div
                        key={index}
                        className="flex flex-col justify-between gap-3 rounded-[14px] bg-[var(--surface-elevated)] px-5 py-4 text-xs sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                            <span
                              className={`status-dot ${
                                opp.semaforo === "vale" ? "bg-[var(--brand)]" : "bg-[var(--warn)]"
                              }`}
                            />
                            <span
                              className={
                                opp.semaforo === "vale"
                                  ? "text-[var(--brand)]"
                                  : "text-[var(--warn)]"
                              }
                            >
                              {opp.semaforo}
                            </span>
                            <span>·</span>
                            <span>
                              {opp.municipio}/{opp.uf}
                            </span>
                          </p>
                          <p className="mt-1 text-[14px] text-[var(--ink)]">{opp.objetoResumo}</p>
                          <p className="mt-0.5 text-[12px] text-[var(--ink-muted)]">
                            {opp.primaryReason}
                          </p>
                        </div>
                        <div className="font-mono-num shrink-0 text-left text-[var(--ink-secondary)] sm:text-right">
                          <p className="text-[14px] font-semibold text-[var(--ink)]">
                            {opp.valorEstimado !== null
                              ? opp.valorEstimado.toLocaleString("pt-BR", {
                                  style: "currency",
                                  currency: "BRL",
                                })
                              : "Valor no edital"}
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                            {opp.dataEncerramento
                              ? `Fecha ${new Date(opp.dataEncerramento).toLocaleDateString("pt-BR")}`
                              : "Prazo no edital"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* CTA principal de entrada no painel (checklist detalhado de certidões e SICAF fica dentro do painel) */}
            <div className="p-6 sm:p-7">
              <div className="flex flex-col justify-between gap-5 rounded-[16px] bg-[var(--brand)] p-6 text-white sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-white/80">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Painel pronto para este CNPJ
                  </p>
                  <h4 className="mt-1.5 font-display text-[20px] leading-snug text-white sm:text-[22px]">
                    Acesse o radar completo e o checklist de certidões no painel
                  </h4>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/85">
                    Entre de graça para ver todos os editais compatíveis, conferir SICAF e certidões
                    (Receita, SEF/MG e FGTS) e preparar sua proposta. Já levamos esse CNPJ preenchido.
                  </p>
                </div>

                <Link
                  href={entrarHref}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[14px] font-semibold text-[#141618] transition-colors hover:bg-[#f6f5f2]"
                >
                  Entrar grátis com este CNPJ
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="bg-[var(--surface)] px-6 py-3.5 text-[12px] text-[var(--ink-muted)]">
              Diagnóstico inicial baseado em dados públicos da Receita Federal e PNCP. O edital
              oficial sempre prevalece na habilitação e envio de propostas.
            </div>
          </m.section>
        )}
      </AnimatePresence>
    </div>
  );
}
