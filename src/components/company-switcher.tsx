"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Loader2,
  Lock,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { formatCnpj } from "@/lib/security/cnpj";
import type { OwnedCompanySummary } from "@/modules/matching/kanban";
import type { PlanId } from "@/modules/planos/entitlements";

interface CompanySwitcherProps {
  activeCompany: OwnedCompanySummary;
  companies: OwnedCompanySummary[];
  multiCompanyAllowed: boolean;
  maxCompanies: number;
  planName: string;
  align?: "left" | "right";
  compact?: boolean;
  onOpenPlans?: (plan: PlanId) => void;
}

export function CompanySwitcher({
  activeCompany,
  companies,
  multiCompanyAllowed,
  maxCompanies,
  planName,
  align = "right",
  compact = false,
  onOpenPlans,
}: CompanySwitcherProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [cnpjInput, setCnpjInput] = useState("");
  const [radiusKm, setRadiusKm] = useState(80);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [companyToDelete, setCompanyToDelete] = useState<OwnedCompanySummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);

  const canAddMore = multiCompanyAllowed && companies.length < maxCompanies;

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  async function handleAddClient(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/app/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cnpj: cnpjInput,
          radiusKm,
          termsAccepted: true,
          emailOptIn: true,
          whatsappOptIn: false,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Não foi possível vincular esta empresa agora.");
        return;
      }

      setModalOpen(false);
      setCnpjInput("");
      router.push(`/app?empresa=${encodeURIComponent(data.companyId)}`);
      router.refresh();
    } catch {
      setErrorMsg("Falha de conexão ao consultar o CNPJ. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!companyToDelete) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(
        `/api/app/empresas/${encodeURIComponent(companyToDelete.id)}`,
        { method: "DELETE" },
      );

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setDeleteError(data?.error ?? "Não foi possível excluir esta empresa agora.");
        return;
      }

      setCompanyToDelete(null);
      if (data?.nextCompanyId) {
        router.push(`/app?empresa=${encodeURIComponent(data.nextCompanyId)}`);
      } else {
        router.push("/app");
      }
      router.refresh();
    } catch {
      setDeleteError("Erro de conexão ao excluir a empresa. Tente novamente.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="relative inline-block" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          title={
            multiCompanyAllowed
              ? `Gerenciar empresas (${companies.length}/${maxCompanies})`
              : `1 CNPJ vinculado · Multi-empresa exclusivo Plano Assessoria`
          }
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--surface)] font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-elevated)] ${
            compact ? "h-10 px-3 text-[12.5px]" : "px-3.5 py-1.5 text-[12.5px]"
          }`}
        >
          <Building2 className="h-4 w-4 shrink-0 text-[var(--brand)]" />
          <span className={compact ? "hidden sm:inline" : ""}>
            {multiCompanyAllowed
              ? companies.length > 1
                ? `${companies.length}/${maxCompanies}`
                : "Empresas"
              : "Empresas"}
          </span>
          {!multiCompanyAllowed && <Lock className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />}
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)] transition-transform ${
              menuOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <m.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className={`surface-elevated z-50 overflow-hidden p-2 ${
                compact
                  ? `fixed inset-x-4 top-[68px] w-auto sm:absolute sm:inset-x-auto sm:top-auto sm:mt-2 sm:w-80 sm:max-w-[calc(100vw-2rem)] ${align === "right" ? "sm:right-0" : "sm:left-0"}`
                  : `absolute mt-2 w-80 max-w-[calc(100vw-2rem)] ${align === "right" ? "right-0" : "left-0"}`
              }`}
            >
              <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Empresas vinculadas ({companies.length}/{maxCompanies})
              </p>

              <div className="max-h-64 space-y-1 overflow-y-auto">
                {companies.map((c) => {
                  const isActive = c.id === activeCompany.id;
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between gap-1.5 rounded-[14px] px-2 py-1.5 transition-colors ${
                        isActive
                          ? "bg-[var(--brand-soft)] text-[var(--ink)]"
                          : "hover:bg-[var(--surface)]"
                      }`}
                    >
                      <Link
                        href={`/app?empresa=${encodeURIComponent(c.id)}`}
                        onClick={() => setMenuOpen(false)}
                        className="flex min-w-0 flex-1 items-start justify-between gap-2 px-1.5 py-1 text-left"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-[var(--ink)]">
                            {c.razaoSocial}
                          </p>
                          <p className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                            {formatCnpj(c.cnpj)} · {c.municipio}/{c.uf}
                          </p>
                        </div>
                        {isActive && (
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
                        )}
                      </Link>

                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setDeleteError(null);
                          setCompanyToDelete(c);
                        }}
                        aria-label={`Excluir empresa ${c.razaoSocial}`}
                        title="Excluir empresa"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 border-t border-[var(--hairline)] pt-2">
                {multiCompanyAllowed ? (
                  canAddMore ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setErrorMsg(null);
                        setModalOpen(true);
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-[var(--surface)] px-3 py-2 text-[12.5px] font-semibold text-[var(--brand)] transition-colors hover:bg-[var(--brand-soft)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar empresa cliente
                    </button>
                  ) : (
                    <p className="rounded-[12px] bg-[var(--surface)] px-3 py-2 text-center text-[12px] text-[var(--ink-muted)]">
                      Limite de {maxCompanies} CNPJs do plano {planName} atingido.
                    </p>
                  )
                ) : (
                  <div className="rounded-[12px] bg-[var(--surface)] p-3 text-left">
                    <p className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--brand)]">
                      <Lock className="h-3 w-3" />
                      Exclusivo Plano Assessoria
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                      Seu plano atual ({planName}) inclui 1 CNPJ. Para gerenciar pregões de vários
                      clientes no mesmo login, mude para o plano Assessoria.
                    </p>
                    {onOpenPlans ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenPlans("assessoria");
                        }}
                        className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--brand)] hover:underline"
                      >
                        Ver plano Assessoria (R$ 149,90/mês)
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    ) : (
                      <Link
                        href="/#planos"
                        onClick={() => setMenuOpen(false)}
                        className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--brand)] hover:underline"
                      >
                        Ver plano Assessoria (R$ 149,90/mês)
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {/* Modal de cadastro rápido de empresa cliente (somente Assessoria / Admin) */}
      <AnimatePresence>
        {modalOpen && canAddMore && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <m.button
              type="button"
              aria-label="Fechar modal"
              onClick={() => setModalOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            />

            <m.div
              role="dialog"
              aria-modal="true"
              aria-label="Adicionar empresa cliente"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="surface-card relative z-10 w-full max-w-md p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px] text-[var(--ink)]">
                    Adicionar empresa cliente
                  </h2>
                  <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
                    Consultamos os dados públicos do CNPJ e já geramos os matches isolados
                    para esta empresa.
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

              <form onSubmit={handleAddClient} className="mt-5 space-y-4">
                <label className="block text-[13px]">
                  <span className="text-[var(--ink-secondary)]">CNPJ da empresa</span>
                  <input
                    type="text"
                    required
                    placeholder="00.000.000/0001-00"
                    value={cnpjInput}
                    onChange={(e) => setCnpjInput(e.target.value)}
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
                      "Vincular e buscar matches"
                    )}
                  </button>
                </div>
              </form>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal de confirmação de exclusão de empresa */}
      <AnimatePresence>
        {companyToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <m.button
              type="button"
              aria-label="Fechar confirmação"
              onClick={() => !deleting && setCompanyToDelete(null)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            />

            <m.div
              role="dialog"
              aria-modal="true"
              aria-label="Confirmar exclusão de empresa"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.2 }}
              className="surface-card relative z-10 w-full max-w-md p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[20px] text-[var(--ink)]">
                    Excluir empresa cadastrada?
                  </h2>
                  <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
                    <strong className="font-semibold text-[var(--ink)]">
                      {companyToDelete.razaoSocial}
                    </strong>{" "}
                    <span className="font-mono-num text-[var(--ink-muted)]">
                      ({formatCnpj(companyToDelete.cnpj)})
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !deleting && setCompanyToDelete(null)}
                  aria-label="Fechar"
                  className="rail-btn shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-4 rounded-[14px] bg-[var(--surface)] p-3.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                {companies.length <= 1
                  ? "Os matches, certidões e registros desta empresa serão removidos da sua conta e você voltará para a tela inicial de cadastro de CNPJ."
                  : "Os matches, certidões e registros vinculados a este CNPJ serão removidos da sua conta. Sua assinatura e as demais empresas continuam intactas."}
              </p>

              {deleteError && (
                <p className="mt-3 rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--danger)]">
                  {deleteError}
                </p>
              )}

              <div className="mt-5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setCompanyToDelete(null)}
                  className="btn-secondary h-10 px-4 text-[13px]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--danger)] px-5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Excluindo...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5" />
                      Sim, excluir empresa
                    </>
                  )}
                </button>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
