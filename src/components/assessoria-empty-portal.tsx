"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AnimatePresence, m } from "framer-motion";
import { ArrowRight, Loader2, Plus, X } from "lucide-react";
import { formatCnpj, isValidCnpj, stripCnpj } from "@/lib/security/cnpj";
import { BrandWordmark } from "@/components/navbar";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccountMenu } from "@/components/account-menu";
import { PlansModal } from "@/components/plans-modal";
import type { EffectivePlanState } from "@/modules/planos/entitlements";

interface AssessoriaEmptyPortalProps {
  userEmail?: string;
  isAdmin?: boolean;
  assessoriaName: string;
  planState: EffectivePlanState;
}

export function AssessoriaEmptyPortal({
  userEmail,
  isAdmin = false,
  assessoriaName,
  planState,
}: AssessoriaEmptyPortalProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [cnpjInput, setCnpjInput] = useState("");
  const [radiusKm, setRadiusKm] = useState(80);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleAddFirstClient(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const digits = stripCnpj(cnpjInput);
    if (!isValidCnpj(digits)) {
      setErrorMsg("Informe um CNPJ válido com 14 números.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/app/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cnpj: digits,
          radiusKm,
          termsAccepted: true,
          emailOptIn: false,
          whatsappOptIn: false,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Não foi possível vincular este cliente agora.");
        return;
      }

      setModalOpen(false);
      router.push(`/app?empresa=${encodeURIComponent(data.companyId)}`);
      router.refresh();
    } catch {
      setErrorMsg("Erro de conexão ao consultar o CNPJ. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-4 z-40 mx-auto w-full max-w-[1180px] px-5">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="Mei Achou">
            <BrandWordmark />
          </Link>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPlansOpen(true)}
              className="rounded-full bg-[var(--brand-soft)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--brand)] transition-opacity hover:opacity-85"
            >
              {planState.planName}
            </button>
            <ThemeToggle />
            <AccountMenu userEmail={userEmail} isAdmin={isAdmin} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-5 py-16 sm:py-20">
        <section className="surface-card p-8 text-center sm:p-11">
          <p className="text-[14px] font-medium text-[var(--brand)]">
            Olá, {assessoriaName}
          </p>

          <h1 className="mt-2 font-display text-[28px] tracking-[-0.02em] text-[var(--ink)] sm:text-[32px]">
            Sua carteira de clientes está pronta
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
            Cadastre o primeiro CNPJ cliente para liberar o radar de oportunidades, aderência,
            propostas e contratos isolados por empresa.
          </p>

          {planState.trialExpired && (
            <div className="mx-auto mt-6 max-w-md rounded-[14px] bg-[var(--warn-soft)] px-4 py-3 text-[13px] text-[var(--warn)]">
              Seu teste grátis de 7 dias no modo Assessoria terminou. Você ainda pode vincular 1
              CNPJ no Teste Grátis ou ativar o plano Assessoria para até 10 clientes.
            </div>
          )}

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setModalOpen(true);
              }}
              className="btn-primary h-12 w-full px-7 text-[14.5px] sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              Cadastrar primeiro CNPJ
            </button>
            <button
              type="button"
              onClick={() => setPlansOpen(true)}
              className="btn-secondary h-12 w-full px-5 text-[14px] sm:w-auto"
            >
              Ver detalhes do plano
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-[var(--hairline)] pt-5 text-[12.5px] text-[var(--ink-muted)]">
            <span>
              Limite da conta:{" "}
              <strong className="font-mono-num font-semibold text-[var(--ink-secondary)]">
                0/{planState.maxCompanies} CNPJs
              </strong>
            </span>
            {planState.isTrial && planState.trialDaysRemaining ? (
              <>
                <span aria-hidden="true" className="text-[var(--hairline)]">
                  ·
                </span>
                <span>
                  {planState.trialDaysRemaining}{" "}
                  {planState.trialDaysRemaining === 1 ? "dia restante" : "dias restantes"} no teste
                  grátis
                </span>
              </>
            ) : null}
          </div>
        </section>
      </main>

      {/* Modal para cadastrar o primeiro CNPJ cliente */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <m.button
              type="button"
              aria-label="Fechar modal"
              onClick={() => setModalOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            />

            <m.div
              role="dialog"
              aria-modal="true"
              aria-label="Cadastrar primeiro CNPJ cliente"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="surface-card relative z-10 w-full max-w-md p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px] text-[var(--ink)]">
                    Cadastrar empresa cliente
                  </h2>
                  <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
                    Informe o CNPJ do cliente atendido pela sua assessoria para buscarmos as
                    licitações compatíveis.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Fechar"
                  className="rail-btn shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleAddFirstClient} className="mt-5 space-y-4">
                <label className="block text-[13px]">
                  <span className="text-[var(--ink-secondary)]">CNPJ do cliente</span>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={18}
                    placeholder="00.000.000/0001-00"
                    value={cnpjInput}
                    onChange={(e) => setCnpjInput(formatCnpj(e.target.value))}
                    className="input-field font-mono-num mt-1.5 h-11 w-full px-3.5 text-[14px]"
                  />
                </label>

                <label className="block text-[13px]">
                  <span className="text-[var(--ink-secondary)]">
                    Raio de atendimento (km)
                  </span>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={radiusKm}
                    onChange={(e) =>
                      setRadiusKm(Math.min(500, Math.max(10, Number(e.target.value) || 80)))
                    }
                    className="input-field font-mono-num mt-1.5 h-11 w-full px-3.5 text-[14px]"
                  />
                </label>

                {errorMsg && (
                  <p className="rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--danger)]">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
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
                        Vinculando...
                      </>
                    ) : (
                      "Vincular e abrir painel"
                    )}
                  </button>
                </div>
              </form>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      <PlansModal
        open={plansOpen}
        currentPlanId={planState.planId}
        currentPlanName={planState.planName}
        highlightedPlan="assessoria"
        onClose={() => setPlansOpen(false)}
      />
    </div>
  );
}
