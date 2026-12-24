"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { formatCnpj } from "@/lib/security/cnpj";
import type {
  AdminCompanyCardItem,
  AdminDashboardData,
  AdminOverviewData,
} from "@/modules/admin/service";
import type { CnaeNature, CnaeTermRule } from "@/modules/matching/types";
import type { PlanId, SubscriptionStatus } from "@/modules/planos/entitlements";

interface AdminWorkbenchProps {
  initialOverview: AdminOverviewData;
  initialRules: CnaeTermRule[];
  initialDashboard: AdminDashboardData;
}

type AdminTab = "companies" | "financial" | "operations";
type CompanyFilter = "all" | "paid" | "trial" | "free" | "risk";

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function buildClientWhatsAppUrl(phone: string, razaoSocial: string, planLabel: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.startsWith("55") ? digits : `55${digits}`;
  const msg = `Olá! Aqui é da equipe Mei Achou. Estou entrando em contato sobre a conta da ${razaoSocial} (${planLabel}). Como posso ajudar?`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
}

function getPlanBadgeTone(company: AdminCompanyCardItem): {
  label: string;
  className: string;
} {
  if (company.ownerRole === "admin") {
    return {
      label: "Admin",
      className: "bg-[var(--brand-soft)] text-[var(--brand)]",
    };
  }
  if (company.planStatus === "past_due") {
    return {
      label: "Pendente",
      className: "bg-[var(--danger-soft)] text-[var(--danger)]",
    };
  }
  if (company.planStatus === "cancelled") {
    return {
      label: "Cancelado",
      className: "bg-[var(--danger-soft)] text-[var(--danger)]",
    };
  }
  if (company.isTrial) {
    const days = company.trialDaysRemaining;
    return {
      label: days !== null ? `Trial · ${days}d` : "Em Trial",
      className: "bg-[var(--warn-soft)] text-[var(--warn)]",
    };
  }
  if (company.planId !== "free" && company.planStatus === "active") {
    return {
      label: `${company.planLabel} · Ativo`,
      className: "bg-[var(--brand-soft)] text-[var(--brand)]",
    };
  }
  if (company.trialExpired) {
    return {
      label: "Trial expirado",
      className: "bg-[var(--danger-soft)] text-[var(--danger)]",
    };
  }
  return {
    label: "Teste Grátis",
    className: "bg-[var(--bg)] text-[var(--ink-secondary)]",
  };
}

export function AdminWorkbench({
  initialOverview,
  initialRules,
  initialDashboard,
}: AdminWorkbenchProps) {
  const [tab, setTab] = useState<AdminTab>("companies");
  const [dashboard, setDashboard] = useState<AdminDashboardData>(initialDashboard);
  const [searchQuery, setSearchQuery] = useState("");
  const [companyFilter, setCompanyFilter] = useState<CompanyFilter>("all");
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Modais de gestão de empresa
  const [planTarget, setPlanTarget] = useState<AdminCompanyCardItem | null>(null);
  const [planDraft, setPlanDraft] = useState<PlanId>("essencial");
  const [statusDraft, setStatusDraft] = useState<SubscriptionStatus>("active");
  const [durationDraft, setDurationDraft] = useState<number>(30);
  const [paymentDraft, setPaymentDraft] = useState<"pix_automatico" | "card" | "">("pix_automatico");
  const [savingPlan, setSavingPlan] = useState(false);

  const [contactTarget, setContactTarget] = useState<AdminCompanyCardItem | null>(null);
  const [whatsappDraft, setWhatsappDraft] = useState("");
  const [savingContact, setSavingContact] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminCompanyCardItem | null>(null);
  const [deleteCompanyId, setDeleteCompanyId] = useState<string>("");
  const [deletingCompany, setDeletingCompany] = useState(false);

  // Aba Operação (Matches & CNAEs — preservada na íntegra)
  const [opsSubTab, setOpsSubTab] = useState<"matches" | "rules">("matches");
  const [semaforoFilter, setSemaforoFilter] = useState<string>("all");
  const [matches, setMatches] = useState(initialOverview.matches);
  const [drawerMatch, setDrawerMatch] = useState<
    AdminOverviewData["matches"][number] | null
  >(null);
  const [rules, setRules] = useState(initialRules);
  const [selectedCode, setSelectedCode] = useState(initialRules[0]?.cnaeCode ?? "");
  const [savingRule, setSavingRule] = useState(false);
  const [ruleFeedback, setRuleFeedback] = useState<string | null>(null);

  const selectedRule = rules.find((r) => r.cnaeCode === selectedCode) ?? rules[0];
  const [natureDraft, setNatureDraft] = useState<CnaeNature>(
    selectedRule?.nature ?? "servico",
  );
  const [positiveDraft, setPositiveDraft] = useState(
    selectedRule?.positiveTerms.join(", ") ?? "",
  );
  const [negativeDraft, setNegativeDraft] = useState(
    selectedRule?.negativeTerms.join(", ") ?? "",
  );

  function showToast(kind: "ok" | "err", text: string) {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }

  function openPlanModal(company: AdminCompanyCardItem) {
    setPlanTarget(company);
    setPlanDraft(company.planId === "free" ? "essencial" : company.planId);
    setStatusDraft(
      company.planStatus === "active" || company.planStatus === "trialing"
        ? company.planStatus
        : "active",
    );
    setDurationDraft(company.isTrial ? 7 : 30);
    setPaymentDraft(
      company.paymentMethod === "card"
        ? "card"
        : company.paymentMethod === "pix_automatico"
          ? "pix_automatico"
          : "pix_automatico",
    );
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!planTarget?.ownerUserId) return;
    setSavingPlan(true);

    try {
      const res = await fetch("/api/admin/companies/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: planTarget.id,
          userId: planTarget.ownerUserId,
          plan: planDraft,
          status: planDraft === "free" ? "inactive" : statusDraft,
          durationDays: durationDraft,
          paymentMethod: paymentDraft || null,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        showToast("err", data?.error ?? "Não foi possível atualizar o plano.");
        return;
      }

      if (data?.dashboard) {
        setDashboard(data.dashboard as AdminDashboardData);
      }
      showToast("ok", `Plano de ${planTarget.displayName} atualizado com sucesso.`);
      setPlanTarget(null);
    } catch {
      showToast("err", "Erro de conexão ao salvar o plano.");
    } finally {
      setSavingPlan(false);
    }
  }

  function openContactModal(company: AdminCompanyCardItem) {
    setContactTarget(company);
    setWhatsappDraft(company.ownerWhatsapp ?? "");
  }

  async function handleSaveContact(e: React.FormEvent) {
    e.preventDefault();
    if (!contactTarget?.ownerUserId) return;
    setSavingContact(true);

    try {
      const res = await fetch("/api/admin/companies/contact", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: contactTarget.ownerUserId,
          whatsapp: whatsappDraft,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        showToast("err", data?.error ?? "Não foi possível salvar o WhatsApp.");
        return;
      }
      if (data?.dashboard) {
        setDashboard(data.dashboard as AdminDashboardData);
      }
      showToast("ok", `Contato de ${contactTarget.displayName} atualizado.`);
      setContactTarget(null);
    } catch {
      showToast("err", "Erro de conexão ao salvar o WhatsApp.");
    } finally {
      setSavingContact(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteCompanyId || deleteTarget.id;
    const targetItem =
      deleteTarget.linkedCompanies.find((c) => c.id === targetId) ?? deleteTarget;
    setDeletingCompany(true);
    try {
      const res = await fetch(`/api/admin/companies/${encodeURIComponent(targetId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        showToast("err", data?.error ?? "Não foi possível excluir a empresa.");
        return;
      }
      if (data?.dashboard) {
        setDashboard(data.dashboard as AdminDashboardData);
      }
      showToast("ok", `${targetItem.razaoSocial} removida do sistema.`);
      setDeleteTarget(null);
      setDeleteCompanyId("");
    } catch {
      showToast("err", "Erro de conexão ao excluir a empresa.");
    } finally {
      setDeletingCompany(false);
    }
  }

  function handleExportCsv() {
    const headers = [
      "Razao Social",
      "CNPJ",
      "Municipio",
      "UF",
      "Porte",
      "Tipo Conta",
      "Titular Email",
      "WhatsApp",
      "Plano",
      "Status",
      "Valor Mensal (BRL)",
      "Matches",
      "Interesses",
      "Ganhas",
      "Criado em",
    ];
    const escapeCell = (val: string | number | null | undefined) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const rows = dashboard.companies.map((c) => [
      c.razaoSocial,
      formatCnpj(c.cnpj),
      c.municipio,
      c.uf,
      c.porte,
      c.accountType,
      c.ownerEmail,
      c.ownerWhatsapp ?? "",
      c.planLabel,
      c.planStatus,
      c.planId !== "free" && !c.isTrial && c.planStatus === "active"
        ? c.planPriceMonthly.toFixed(2)
        : "0.00",
      c.matchesCount,
      c.interestedCount,
      c.wonCount,
      c.createdAt.slice(0, 10),
    ]);

    const csvContent =
      "\uFEFF" +
      [headers.map(escapeCell).join(";"), ...rows.map((r) => r.map(escapeCell).join(";"))].join(
        "\n",
      );

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meiachou-financeiro-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function selectRule(rule: CnaeTermRule) {
    setSelectedCode(rule.cnaeCode);
    setNatureDraft(rule.nature);
    setPositiveDraft(rule.positiveTerms.join(", "));
    setNegativeDraft(rule.negativeTerms.join(", "));
    setRuleFeedback(null);
  }

  async function handleFilterMatches(next: string) {
    setSemaforoFilter(next);
    const qs = next === "all" ? "" : `?semaforo=${encodeURIComponent(next)}`;
    const res = await fetch(`/api/admin/overview${qs}`);
    if (res.ok) {
      const data = (await res.json()) as AdminOverviewData;
      setMatches(data.matches);
    }
  }

  async function handleSaveRule(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRule) return;
    setSavingRule(true);
    setRuleFeedback(null);

    const positiveTerms = positiveDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const negativeTerms = negativeDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/admin/cnae-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cnaeCode: selectedRule.cnaeCode,
          segment: selectedRule.segment,
          nature: natureDraft,
          positiveTerms,
          negativeTerms,
          active: true,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setRuleFeedback(err?.error ?? "Não foi possível salvar a regra.");
        return;
      }

      setRules((prev) =>
        prev.map((r) =>
          r.cnaeCode === selectedRule.cnaeCode
            ? { ...r, nature: natureDraft, positiveTerms, negativeTerms }
            : r,
        ),
      );
      setRuleFeedback("Regra atualizada no banco sem necessidade de deploy.");
    } finally {
      setSavingRule(false);
    }
  }

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dashboard.companies.filter((c) => {
      if (companyFilter === "paid") {
        if (!(c.planId !== "free" && !c.isTrial && c.planStatus === "active")) return false;
      } else if (companyFilter === "trial") {
        if (!c.isTrial) return false;
      } else if (companyFilter === "free") {
        if (!(c.planId === "free" && !c.trialExpired && c.planStatus !== "cancelled")) return false;
      } else if (companyFilter === "risk") {
        if (
          !(
            c.planStatus === "past_due" ||
            c.planStatus === "cancelled" ||
            c.trialExpired ||
            (c.isTrial && c.trialDaysRemaining !== null && c.trialDaysRemaining <= 3)
          )
        ) {
          return false;
        }
      }

      if (!q) return true;
      const digits = q.replace(/\D/g, "");
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.razaoSocial.toLowerCase().includes(q) ||
        (digits.length > 0 && c.cnpj.includes(digits)) ||
        c.ownerEmail.toLowerCase().includes(q) ||
        c.municipio.toLowerCase().includes(q) ||
        c.uf.toLowerCase().includes(q) ||
        (c.assessoriaName?.toLowerCase().includes(q) ?? false) ||
        c.linkedCompanies.some(
          (lc) =>
            lc.razaoSocial.toLowerCase().includes(q) ||
            (digits.length > 0 && lc.cnpj.includes(digits)),
        )
      );
    });
  }, [dashboard.companies, searchQuery, companyFilter]);

  const { financial } = dashboard;
  const { metrics, funnel, recentRuns } = initialOverview;

  const maxMonthlyVal = Math.max(
    1,
    ...financial.monthlySeries.map((pt) =>
      Math.max(pt.newAccounts, pt.newCompanies, pt.newPaidSubs),
    ),
  );

  const funnelSteps = [
    { label: "Contas criadas", value: funnel.accountsCreated },
    { label: "Empresas vinculadas", value: funnel.companiesRegistered },
    { label: "Em trial ativo", value: financial.trialingAccounts },
    { label: "Assinantes pagos", value: financial.payingAccounts },
    { label: "Propostas enviadas", value: funnel.submittedProposals },
    { label: "Licitações ganhas", value: funnel.wonProposals },
  ];
  const funnelMax = Math.max(1, ...funnelSteps.map((s) => s.value));

  return (
    <div className="mx-auto max-w-[1220px] px-5 pb-20 pt-8">
      {/* Cabeçalho + resumo rápido */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] tracking-[-0.02em] text-[var(--ink)] sm:text-[30px]">
            Central Administrativa
          </h1>
          <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
            Gestão de empresas, ativação manual de planos, financeiro SaaS e operação do radar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-[var(--surface)] p-1 text-[13px]">
            {(
              [
                { id: "companies", label: `Empresas (${dashboard.companies.length})` },
                { id: "financial", label: "Financeiro & KPIs" },
                { id: "operations", label: "Operação" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-full px-4 py-1.5 transition-colors ${
                  tab === item.id
                    ? "bg-[var(--brand)] font-semibold text-white"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Toast flutuante discreto */}
      <AnimatePresence>
        {toast && (
          <m.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`mt-4 flex items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-[13px] font-medium ${
              toast.kind === "ok"
                ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                : "bg-[var(--danger-soft)] text-[var(--danger)]"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {toast.kind === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              {toast.text}
            </span>
            <button type="button" onClick={() => setToast(null)} aria-label="Fechar aviso">
              <X className="h-4 w-4" />
            </button>
          </m.div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* ABA 1: EMPRESAS (CARDS COMPACTOS E ORGANIZADOS)                       */}
      {/* ===================================================================== */}
      {tab === "companies" && (
        <section className="mt-6 space-y-5">
          {/* Faixa compacta de resumo */}
          <div className="surface-card-sm grid grid-cols-2 divide-y divide-[var(--hairline)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="text-[11.5px] text-[var(--ink-muted)]">Empresas cadastradas</p>
              <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--ink)]">
                {financial.totalCompanies}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11.5px] text-[var(--ink-muted)]">MRR ativo</p>
              <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--brand)]">
                {formatBrl(financial.mrrBrl)}
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11.5px] text-[var(--ink-muted)]">Pagantes · Em Trial</p>
              <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--ink)]">
                {financial.payingAccounts}{" "}
                <span className="text-[14px] text-[var(--ink-muted)]">
                  · {financial.trialingAccounts} trial
                </span>
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11.5px] text-[var(--ink-muted)]">Pipeline em Trial</p>
              <p className="font-display font-mono-num mt-1 text-[22px] text-[var(--ink)]">
                {formatBrl(financial.potentialTrialMrrBrl)}
              </p>
            </div>
          </div>

          {/* Barra de busca + filtros limpos */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar empresa, CNPJ, e-mail ou cidade..."
                className="input-field h-10 w-full pl-10 pr-4 text-[13.5px]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
              {(
                [
                  { id: "all", label: "Todas" },
                  { id: "paid", label: "Pagos" },
                  { id: "trial", label: "Em Trial" },
                  { id: "free", label: "Grátis" },
                  { id: "risk", label: "Atenção" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCompanyFilter(f.id)}
                  className={`rounded-full px-3.5 py-1.5 transition-colors ${
                    companyFilter === f.id
                      ? "bg-[var(--ink)] font-semibold text-[var(--bg)]"
                      : "bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grid de cards pequenos */}
          {filteredCompanies.length === 0 ? (
            <div className="surface-card p-10 text-center text-[14px] text-[var(--ink-muted)]">
              Nenhuma empresa encontrada para este filtro.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredCompanies.map((company) => {
                const badge = getPlanBadgeTone(company);
                return (
                  <article
                    key={company.id}
                    className="surface-card-sm flex flex-col justify-between p-4 transition-transform hover:-translate-y-0.5"
                  >
                    <div>
                      {/* Linha 1: Nome (Assessoria ou Razão Social do CNPJ) + badge de plano */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2
                            title={company.displayName}
                            className="truncate text-[14.5px] font-semibold text-[var(--ink)]"
                          >
                            {company.displayName}
                          </h2>
                          {company.isAssessoriaGroup ? (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] text-[var(--ink-muted)]">
                              <Building2 className="h-3 w-3 shrink-0" />
                              <span>
                                Assessoria ·{" "}
                                <span className="font-mono-num">
                                  {company.linkedCompaniesCount}
                                </span>{" "}
                                {company.linkedCompaniesCount === 1
                                  ? "CNPJ na carteira"
                                  : "CNPJs na carteira"}
                              </span>
                            </p>
                          ) : (
                            <p className="font-mono-num mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                              {formatCnpj(company.cnpj)} · {company.municipio}/{company.uf}
                            </p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {/* Linha 2: E-mail do titular */}
                      <div className="mt-2.5 flex items-center gap-2 text-[12px] text-[var(--ink-secondary)]">
                        <span className="truncate" title={company.ownerEmail}>
                          {company.ownerEmail}
                        </span>
                      </div>

                      {/* Linha 3: Mini métricas */}
                      <div className="mt-3 flex items-center justify-between rounded-[12px] bg-[var(--bg)] px-3 py-2 text-[11.5px]">
                        <span className="text-[var(--ink-secondary)]">
                          <strong className="font-mono-num text-[var(--ink)]">
                            {company.matchesCount}
                          </strong>{" "}
                          matches ·{" "}
                          <strong className="font-mono-num text-[var(--ink)]">
                            {company.interestedCount}
                          </strong>{" "}
                          salvos
                        </span>
                        <span className="font-mono-num font-semibold text-[var(--ink)]">
                          {company.planPriceMonthly > 0 && !company.isTrial && company.planStatus === "active"
                            ? `${formatBrl(company.planPriceMonthly)}/mês`
                            : company.porte}
                        </span>
                      </div>
                    </div>

                    {/* Linha 4: Ações administrativas */}
                    <div className="mt-3.5 flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={!company.ownerUserId}
                        onClick={() => openPlanModal(company)}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 text-[12px] font-semibold text-[var(--brand)] transition-opacity hover:opacity-85 disabled:opacity-40"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Gerenciar plano
                      </button>

                      <div className="flex items-center gap-1.5">
                        {company.ownerWhatsapp ? (
                          <a
                            href={buildClientWhatsAppUrl(
                              company.ownerWhatsapp,
                              company.displayName,
                              badge.label,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`WhatsApp: ${company.ownerWhatsapp}`}
                            aria-label={`Chamar ${company.razaoSocial} no WhatsApp`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#16a34a]/12 text-[#16a34a] transition-colors hover:bg-[#16a34a]/20"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={!company.ownerUserId}
                            onClick={() => openContactModal(company)}
                            title="Adicionar WhatsApp do cliente"
                            aria-label={`Adicionar WhatsApp de ${company.razaoSocial}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] disabled:opacity-40"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {company.ownerEmail !== "—" && (
                          <a
                            href={`mailto:${company.ownerEmail}?subject=${encodeURIComponent(`Mei Achou — ${company.displayName}`)}`}
                            title={`E-mail: ${company.ownerEmail}`}
                            aria-label={`Enviar e-mail para ${company.ownerEmail}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink)]"
                          >
                            <Mail className="h-3.5 w-3.5" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => { setDeleteTarget(company); setDeleteCompanyId(company.id); }}
                          title="Excluir empresa"
                          aria-label={`Excluir ${company.razaoSocial}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)] transition-opacity hover:opacity-80"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* ABA 2: DASHBOARD FINANCEIRO & KPIS SAAS                               */}
      {/* ===================================================================== */}
      {tab === "financial" && (
        <section className="mt-6 space-y-5">
          {/* Ação de exportação */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[20px] text-[var(--ink)]">
                Indicadores Financeiros & Crescimento
              </h2>
              <p className="text-[13px] text-[var(--ink-secondary)]">
                Receita recorrente deduplicada por conta pagante (contas admin excluídas).
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn-secondary h-9 px-4 text-[12.5px]"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV financeiro
            </button>
          </div>

          {/* 4 Hero KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="surface-card-sm p-5">
              <div className="flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
                <span>MRR (Receita Mensal)</span>
                <Wallet className="h-4 w-4 text-[var(--brand)]" />
              </div>
              <p className="font-display font-mono-num mt-2 text-[26px] text-[var(--brand)]">
                {formatBrl(financial.mrrBrl)}
              </p>
              <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                {financial.payingAccounts}{" "}
                {financial.payingAccounts === 1 ? "assinante pagante" : "assinantes pagantes"}
              </p>
            </div>

            <div className="surface-card-sm p-5">
              <div className="flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
                <span>ARR Projetado (12m)</span>
                <TrendingUp className="h-4 w-4 text-[var(--brand)]" />
              </div>
              <p className="font-display font-mono-num mt-2 text-[26px] text-[var(--ink)]">
                {formatBrl(financial.arrBrl)}
              </p>
              <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                Pipeline trial: +{formatBrl(financial.potentialTrialMrrBrl)}/mês
              </p>
            </div>

            <div className="surface-card-sm p-5">
              <div className="flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
                <span>ARPU · LTV Estimado</span>
                <CreditCard className="h-4 w-4 text-[var(--brand)]" />
              </div>
              <p className="font-display font-mono-num mt-2 text-[26px] text-[var(--ink)]">
                {formatBrl(financial.arpuBrl)}
              </p>
              <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                LTV estimado:{" "}
                <strong className="font-mono-num text-[var(--ink)]">
                  {formatBrl(financial.ltvBrl)}
                </strong>
              </p>
            </div>

            <div className="surface-card-sm p-5">
              <div className="flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
                <span>Conversão Trial → Pago</span>
                <Users className="h-4 w-4 text-[var(--brand)]" />
              </div>
              <p className="font-display font-mono-num mt-2 text-[26px] text-[var(--ink)]">
                {financial.trialToPaidConversionPercent !== null
                  ? `${financial.trialToPaidConversionPercent}%`
                  : "—"}
              </p>
              <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                {financial.trialingAccounts} em trial · {financial.freeAccounts} grátis
              </p>
            </div>
          </div>

          {/* 4 KPIs secundários de saúde e risco */}
          <div className="surface-card-sm grid grid-cols-2 divide-y divide-[var(--hairline)] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            <div className="p-4">
              <p className="text-[11.5px] text-[var(--ink-muted)]">Receita em risco</p>
              <p
                className={`font-display font-mono-num mt-1 text-[20px] ${
                  financial.revenueAtRiskBrl > 0 ? "text-[var(--warn)]" : "text-[var(--ink)]"
                }`}
              >
                {formatBrl(financial.revenueAtRiskBrl)}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                {financial.pastDueAccounts} pendente(s) + trials ≤ 3d
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11.5px] text-[var(--ink-muted)]">Churn Rate</p>
              <p className="font-display font-mono-num mt-1 text-[20px] text-[var(--ink)]">
                {financial.churnRatePercent !== null ? `${financial.churnRatePercent}%` : "0%"}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                {financial.cancelledAccounts} cancelada(s) no histórico
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11.5px] text-[var(--ink-muted)]">Contas · Empresas</p>
              <p className="font-display font-mono-num mt-1 text-[20px] text-[var(--ink)]">
                {financial.totalAccounts} · {financial.totalCompanies}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                Média de {financial.avgCompaniesPerAccount} CNPJ/conta
              </p>
            </div>
            <div className="p-4">
              <p className="text-[11.5px] text-[var(--ink-muted)]">Contas Assessoria</p>
              <p className="font-display font-mono-num mt-1 text-[20px] text-[var(--ink)]">
                {financial.assessoriaAccounts}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
                {financial.totalAccounts > 0
                  ? `${Math.round((financial.assessoriaAccounts / financial.totalAccounts) * 100)}% da base`
                  : "0% da base"}
              </p>
            </div>
          </div>

          {/* Mix de Receita por Plano + Evolução 6 meses */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Mix de MRR */}
            <div className="surface-card p-6">
              <h3 className="font-display text-[17px] text-[var(--ink)]">
                Mix de Receita por Plano
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                Distribuição de assinantes ativos, trials em aberto e fatia do MRR.
              </p>

              <div className="mt-5 space-y-4">
                {financial.planBreakdown.map((row) => (
                  <div key={row.planId}>
                    <div className="flex items-baseline justify-between gap-2 text-[13px]">
                      <div>
                        <span className="font-semibold text-[var(--ink)]">{row.planLabel}</span>
                        <span className="ml-2 text-[12px] text-[var(--ink-muted)]">
                          {formatBrl(row.priceMonthly)}/mês
                        </span>
                      </div>
                      <div className="font-mono-num text-right">
                        <span className="font-semibold text-[var(--ink)]">
                          {formatBrl(row.mrrBrl)}
                        </span>
                        <span className="ml-1.5 text-[11.5px] text-[var(--ink-muted)]">
                          ({row.sharePercent}%)
                        </span>
                      </div>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                      <div
                        className="h-full rounded-full bg-[var(--brand)] transition-all"
                        style={{ width: `${Math.max(row.sharePercent, row.activeCount > 0 ? 6 : 0)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11.5px] text-[var(--ink-muted)]">
                      {row.activeCount} ativo(s) · {row.trialCount} em trial
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Evolução mensal (6 meses) */}
            <div className="surface-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-[17px] text-[var(--ink)]">
                    Evolução (Últimos 6 meses)
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                    Novas contas, CNPJs vinculados e assinaturas pagas por mês.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[var(--ink-muted)]/50" /> Contas
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[var(--brand)]/55" /> CNPJs
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[var(--brand)]" /> Pagos
                  </span>
                </div>
              </div>

              <div className="mt-6 grid h-44 grid-cols-6 items-end gap-3">
                {financial.monthlySeries.map((pt) => (
                  <div key={pt.monthKey} className="flex h-full flex-col items-center justify-end gap-2">
                    <div className="flex h-32 w-full items-end justify-center gap-1">
                      <div
                        title={`${pt.label}: ${pt.newAccounts} conta(s)`}
                        className="w-2.5 rounded-t-md bg-[var(--ink-muted)]/35 transition-all"
                        style={{
                          height: `${Math.max(6, Math.round((pt.newAccounts / maxMonthlyVal) * 100))}%`,
                        }}
                      />
                      <div
                        title={`${pt.label}: ${pt.newCompanies} empresa(s)`}
                        className="w-2.5 rounded-t-md bg-[var(--brand)]/55 transition-all"
                        style={{
                          height: `${Math.max(6, Math.round((pt.newCompanies / maxMonthlyVal) * 100))}%`,
                        }}
                      />
                      <div
                        title={`${pt.label}: ${pt.newPaidSubs} assinatura(s) paga(s)`}
                        className="w-2.5 rounded-t-md bg-[var(--brand)] transition-all"
                        style={{
                          height: `${Math.max(6, Math.round((pt.newPaidSubs / maxMonthlyVal) * 100))}%`,
                        }}
                      />
                    </div>
                    <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {pt.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Funil de Conversão + Alertas Comerciais acionáveis */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Funil */}
            <div className="surface-card p-6">
              <h3 className="font-display text-[17px] text-[var(--ink)]">
                Funil Completo do Produto
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                Da criação de conta até propostas enviadas e licitações ganhas.
              </p>

              <div className="mt-5 space-y-3">
                {funnelSteps.map((step, idx) => {
                  const pctOfTop = Math.round((step.value / funnelMax) * 100);
                  const prevStep = idx > 0 ? funnelSteps[idx - 1] : undefined;
                  const stepConv =
                    prevStep && prevStep.value > 0
                      ? `${Math.round((step.value / prevStep.value) * 100)}%`
                      : null;

                  return (
                    <div key={step.label}>
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="text-[var(--ink-secondary)]">{step.label}</span>
                        <span className="font-mono-num font-semibold text-[var(--ink)]">
                          {step.value}
                          {stepConv && (
                            <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-muted)]">
                              ({stepConv})
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                        <div
                          className="h-full rounded-full bg-[var(--brand)]"
                          style={{ width: `${Math.max(pctOfTop, step.value > 0 ? 4 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Alertas Comerciais */}
            <div className="surface-card p-6">
              <h3 className="font-display text-[17px] text-[var(--ink)]">
                Atenção Comercial ({financial.atRiskAccounts.length})
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                Trials vencendo, expirados ou cobranças pendentes prontas para contato.
              </p>

              {financial.atRiskAccounts.length === 0 ? (
                <div className="mt-6 rounded-[14px] bg-[var(--bg)] p-6 text-center text-[13px] text-[var(--ink-muted)]">
                  Nenhuma conta em risco ou trial vencendo agora.
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {financial.atRiskAccounts.map((item) => {
                    const compMatch = dashboard.companies.find((c) => c.id === item.companyId);
                    return (
                      <div
                        key={`${item.userId}-${item.reason}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--bg)] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-[var(--ink)]">
                            {item.razaoSocial}
                          </p>
                          <p className="text-[11.5px] text-[var(--ink-secondary)]">
                            <span
                              className={
                                item.reason === "past_due" || item.reason === "trial_expired"
                                  ? "font-medium text-[var(--danger)]"
                                  : "font-medium text-[var(--warn)]"
                              }
                            >
                              {item.reasonLabel}
                            </span>{" "}
                            · {formatBrl(item.monthlyValueBrl)}/mês
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {item.ownerWhatsapp && (
                            <a
                              href={buildClientWhatsAppUrl(
                                item.ownerWhatsapp,
                                item.razaoSocial,
                                item.reasonLabel,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-full bg-[#16a34a]/12 px-3 text-[11.5px] font-semibold text-[#16a34a] hover:bg-[#16a34a]/20"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              WhatsApp
                            </a>
                          )}
                          {compMatch && (
                            <button
                              type="button"
                              onClick={() => openPlanModal(compMatch)}
                              className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 text-[11.5px] font-semibold text-[var(--brand)] hover:opacity-85"
                            >
                              Ativar
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* ABA 3: OPERAÇÃO (MATCHES, REGRAS CNAE E SINCRONIZAÇÕES PNCP)          */}
      {/* ===================================================================== */}
      {tab === "operations" && (
        <section className="mt-6 space-y-5">
          <div className="surface-card-sm grid divide-y divide-[var(--hairline)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-[12px] text-[var(--ink-muted)]">Oportunidades PNCP</p>
              <p className="font-display font-mono-num mt-1.5 text-[24px] text-[var(--ink)]">
                {metrics.opportunitiesMg}
              </p>
            </div>
            <div className="p-5">
              <p className="text-[12px] text-[var(--ink-muted)]">Matches gerados</p>
              <p className="font-display font-mono-num mt-1.5 text-[24px] text-[var(--ink)]">
                {metrics.totalMatches}
              </p>
            </div>
            <div className="p-5">
              <p className="text-[12px] text-[var(--ink-muted)]">Precisão medida</p>
              <p className="font-display font-mono-num mt-1.5 text-[24px] text-[var(--brand)]">
                {metrics.precisionPercent !== null ? `${metrics.precisionPercent}%` : "Sem feedback"}
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-full bg-[var(--surface)] p-1 text-[13px]">
            <button
              type="button"
              onClick={() => setOpsSubTab("matches")}
              className={`rounded-full px-4 py-1.5 transition-colors ${
                opsSubTab === "matches"
                  ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Revisar matches ({matches.length})
            </button>
            <button
              type="button"
              onClick={() => setOpsSubTab("rules")}
              className={`rounded-full px-4 py-1.5 transition-colors ${
                opsSubTab === "rules"
                  ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Regras CNAE → termos ({rules.length})
            </button>
          </div>

          {opsSubTab === "matches" && (
            <div className="surface-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-[19px] text-[var(--ink)]">Matches recentes</h2>
                <div className="inline-flex rounded-full bg-[var(--bg)] p-1 text-[12px]">
                  {(["all", "vale", "avalie", "ignore"] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleFilterMatches(opt)}
                      className={`rounded-full px-3.5 py-1 transition-colors ${
                        semaforoFilter === opt
                          ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {opt === "all" ? "Todos" : opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-[var(--hairline)] text-[11.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                    <tr>
                      <th className="pb-3 pr-4 font-semibold">Semáforo</th>
                      <th className="pb-3 pr-4 font-semibold">Empresa</th>
                      <th className="pb-3 pr-4 font-semibold">Oportunidade (PNCP)</th>
                      <th className="pb-3 font-semibold">Motivo principal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)]">
                    {matches.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-[var(--ink-muted)]">
                          Nenhum match encontrado para este filtro.
                        </td>
                      </tr>
                    ) : (
                      matches.map((row) => {
                        const dotColor =
                          row.semaforo === "vale"
                            ? "bg-[var(--brand)]"
                            : row.semaforo === "avalie"
                              ? "bg-[var(--warn)]"
                              : "bg-[var(--ink-muted)]";

                        return (
                          <tr
                            key={row.id}
                            onClick={() => setDrawerMatch(row)}
                            className="cursor-pointer align-top transition-colors hover:bg-[var(--surface-elevated)]/60"
                          >
                            <td className="font-mono-num whitespace-nowrap py-3.5 pr-4 text-[12px]">
                              <span className="inline-flex items-center gap-1.5 font-semibold uppercase text-[var(--ink)]">
                                <span className={`status-dot ${dotColor}`} />
                                {row.semaforo}
                              </span>
                              <span className="ml-2 text-[var(--ink-muted)]">{row.score} pts</span>
                            </td>
                            <td className="py-3.5 pr-4">
                              <p className="font-semibold text-[var(--ink)]">{row.companyName}</p>
                              <p className="text-[12px] text-[var(--ink-muted)]">{row.companyCity}</p>
                            </td>
                            <td className="max-w-md py-3.5 pr-4">
                              <p className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                                {row.opportunityControl} · {row.opportunityCity}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-[var(--ink-secondary)]">
                                {row.opportunityObject}
                              </p>
                            </td>
                            <td className="max-w-sm py-3.5 text-[12.5px] text-[var(--ink-muted)]">
                              <p className="line-clamp-2">{row.reasons[0] ?? "—"}</p>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {opsSubTab === "rules" && (
            <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
              <div className="surface-card-sm max-h-[520px] space-y-1 overflow-y-auto p-3">
                {rules.map((rule) => (
                  <button
                    key={rule.cnaeCode}
                    type="button"
                    onClick={() => selectRule(rule)}
                    className={`w-full rounded-[12px] px-3 py-2.5 text-left text-[12.5px] transition-colors ${
                      selectedRule?.cnaeCode === rule.cnaeCode
                        ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand)]"
                        : "text-[var(--ink-secondary)] hover:bg-[var(--bg)]"
                    }`}
                  >
                    <p className="font-mono-num">{rule.cnaeCode}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      {rule.nature} · {rule.positiveTerms.length} termos
                    </p>
                  </button>
                ))}
              </div>

              {selectedRule && (
                <form onSubmit={handleSaveRule} className="surface-card space-y-4 p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[18px] text-[var(--ink)]">
                      CNAE {selectedRule.cnaeCode}
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg)] px-3 py-1 text-[11.5px] text-[var(--ink-secondary)]">
                      <SlidersHorizontal className="h-3 w-3" />
                      {selectedRule.segment}
                    </span>
                  </div>

                  <label className="block text-[13px]">
                    <span className="text-[var(--ink-secondary)]">Natureza</span>
                    <select
                      value={natureDraft}
                      onChange={(e) => setNatureDraft(e.target.value as CnaeNature)}
                      className="input-field mt-1.5 h-10 w-full px-3 text-[13.5px]"
                    >
                      <option value="servico">Serviço</option>
                      <option value="material">Material</option>
                      <option value="misto">Misto</option>
                    </select>
                  </label>

                  <label className="block text-[13px]">
                    <span className="text-[var(--ink-secondary)]">
                      Termos positivos (separados por vírgula)
                    </span>
                    <textarea
                      rows={4}
                      value={positiveDraft}
                      onChange={(e) => setPositiveDraft(e.target.value)}
                      className="input-field mt-1.5 w-full p-3 text-[13px]"
                    />
                  </label>

                  <label className="block text-[13px]">
                    <span className="text-[var(--ink-secondary)]">
                      Termos negativos (separados por vírgula)
                    </span>
                    <textarea
                      rows={3}
                      value={negativeDraft}
                      onChange={(e) => setNegativeDraft(e.target.value)}
                      className="input-field mt-1.5 w-full p-3 text-[13px]"
                    />
                  </label>

                  {ruleFeedback && (
                    <p className="text-[12.5px] text-[var(--brand)]">{ruleFeedback}</p>
                  )}

                  <button
                    type="submit"
                    disabled={savingRule}
                    className="btn-primary h-10 px-5 text-[13.5px]"
                  >
                    {savingRule ? "Salvando..." : "Salvar regra no banco"}
                  </button>
                </form>
              )}
            </div>
          )}

          {recentRuns.length > 0 && (
            <div className="surface-card-sm p-5">
              <h3 className="text-[13.5px] font-semibold text-[var(--ink)]">
                Últimas sincronizações PNCP
              </h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {recentRuns.map((run) => (
                  <div key={run.id} className="rounded-[12px] bg-[var(--bg)] p-3 text-[12px]">
                    <p className="font-semibold text-[var(--ink)]">{run.source}</p>
                    <p className="font-mono-num mt-1 text-[11px] text-[var(--ink-secondary)]">
                      +{run.insertedCount} novas · {run.updatedCount} atualiz.
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-[var(--ink-muted)]">
                      {new Date(run.startedAt).toLocaleString("pt-BR")}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* MODAL 1: GERENCIAR PLANO DA EMPRESA                                   */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {planTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <m.button
              type="button"
              aria-label="Fechar modal de plano"
              onClick={() => setPlanTarget(null)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <m.div
              role="dialog"
              aria-modal="true"
              aria-label="Gerenciar plano"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="surface-card relative z-10 w-full max-w-md p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-[20px] text-[var(--ink)]">Gerenciar plano</h2>
                  <p className="mt-0.5 truncate text-[12.5px] text-[var(--ink-secondary)]">
                    {planTarget.displayName} · {planTarget.ownerEmail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPlanTarget(null)}
                  className="rail-btn shrink-0"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSavePlan} className="mt-5 space-y-4">
                <label className="block text-[13px]">
                  <span className="text-[var(--ink-secondary)]">Plano</span>
                  <select
                    value={planDraft}
                    onChange={(e) => setPlanDraft(e.target.value as PlanId)}
                    className="input-field mt-1.5 h-11 w-full px-3.5 text-[13.5px]"
                  >
                    <option value="free">Teste Grátis (R$ 0)</option>
                    <option value="essencial">Essencial (R$ 49,90/mês)</option>
                    <option value="pronto_para_disputar">
                      Pronto para Disputar (R$ 79,90/mês)
                    </option>
                    <option value="assessoria">Assessoria — 10 CNPJs (R$ 149,90/mês)</option>
                  </select>
                </label>

                {planDraft !== "free" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-[13px]">
                        <span className="text-[var(--ink-secondary)]">Status</span>
                        <select
                          value={statusDraft}
                          onChange={(e) => setStatusDraft(e.target.value as SubscriptionStatus)}
                          className="input-field mt-1.5 h-11 w-full px-3 text-[13.5px]"
                        >
                          <option value="active">Ativo (Pago)</option>
                          <option value="trialing">Em Trial</option>
                          <option value="past_due">Pendente</option>
                          <option value="cancelled">Cancelado</option>
                        </select>
                      </label>

                      <label className="block text-[13px]">
                        <span className="text-[var(--ink-secondary)]">Vigência (dias)</span>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={durationDraft}
                          onChange={(e) =>
                            setDurationDraft(Math.min(365, Math.max(1, Number(e.target.value) || 30)))
                          }
                          className="input-field font-mono-num mt-1.5 h-11 w-full px-3.5 text-[13.5px]"
                        />
                      </label>
                    </div>

                    <label className="block text-[13px]">
                      <span className="text-[var(--ink-secondary)]">Meio de pagamento</span>
                      <select
                        value={paymentDraft}
                        onChange={(e) =>
                          setPaymentDraft(e.target.value as "pix_automatico" | "card" | "")
                        }
                        className="input-field mt-1.5 h-11 w-full px-3.5 text-[13.5px]"
                      >
                        <option value="pix_automatico">PIX (Manual / Automático)</option>
                        <option value="card">Cartão de crédito</option>
                        <option value="">Não informado</option>
                      </select>
                    </label>
                  </>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setPlanTarget(null)}
                    className="btn-secondary h-10 px-4 text-[13px]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingPlan}
                    className="btn-primary h-10 px-5 text-[13px]"
                  >
                    {savingPlan ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      "Salvar plano"
                    )}
                  </button>
                </div>
              </form>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* MODAL 2: SALVAR WHATSAPP DO CLIENTE                                   */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {contactTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <m.button
              type="button"
              aria-label="Fechar modal de contato"
              onClick={() => setContactTarget(null)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <m.div
              role="dialog"
              aria-modal="true"
              aria-label="WhatsApp do cliente"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="surface-card relative z-10 w-full max-w-sm p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[19px] text-[var(--ink)]">WhatsApp do cliente</h2>
                  <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                    {contactTarget.displayName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setContactTarget(null)}
                  className="rail-btn shrink-0"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveContact} className="mt-4 space-y-4">
                <label className="block text-[13px]">
                  <span className="text-[var(--ink-secondary)]">DDD + Número (somente dígitos)</span>
                  <input
                    type="tel"
                    placeholder="31999999999"
                    value={whatsappDraft}
                    onChange={(e) => setWhatsappDraft(e.target.value)}
                    className="input-field font-mono-num mt-1.5 h-11 w-full px-3.5 text-[14px]"
                  />
                </label>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setContactTarget(null)}
                    className="btn-secondary h-10 px-4 text-[13px]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingContact}
                    className="btn-primary h-10 px-5 text-[13px]"
                  >
                    {savingContact ? "Salvando..." : "Salvar contato"}
                  </button>
                </div>
              </form>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* MODAL 3: CONFIRMAR EXCLUSÃO DE EMPRESA                                */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <m.button
              type="button"
              aria-label="Fechar confirmação"
              onClick={() => setDeleteTarget(null)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            />
            <m.div
              role="dialog"
              aria-modal="true"
              aria-label="Excluir empresa"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="surface-card relative z-10 w-full max-w-md p-6 shadow-2xl"
            >
              <h2 className="font-display text-[20px] text-[var(--ink)]">Excluir empresa?</h2>
              {deleteTarget.linkedCompanies.length > 1 ? (
                <div className="mt-3 space-y-3">
                  <p className="text-[13px] text-[var(--ink-secondary)]">
                    Selecione qual CNPJ cliente da carteira{" "}
                    <strong className="text-[var(--ink)]">{deleteTarget.displayName}</strong> deseja
                    remover permanentemente:
                  </p>
                  <select
                    value={deleteCompanyId || deleteTarget.id}
                    onChange={(e) => setDeleteCompanyId(e.target.value)}
                    className="input-field h-11 w-full px-3 text-[13px]"
                  >
                    {deleteTarget.linkedCompanies.map((lc) => (
                      <option key={lc.id} value={lc.id}>
                        {lc.razaoSocial} ({formatCnpj(lc.cnpj)})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
                  Você está removendo{" "}
                  <strong className="text-[var(--ink)]">{deleteTarget.razaoSocial}</strong> (
                  {formatCnpj(deleteTarget.cnpj)}). Matches, certidões, contratos e vínculos desta
                  empresa serão apagados permanentemente.
                </p>
              )}

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="btn-secondary h-10 px-4 text-[13px]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingCompany}
                  onClick={handleConfirmDelete}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--danger)] px-5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {deletingCompany ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Excluindo...
                    </>
                  ) : (
                    "Sim, excluir empresa"
                  )}
                </button>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* DRAWER DE DETALHE DO MATCH (ABA OPERAÇÃO)                             */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {drawerMatch && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <m.button
              type="button"
              aria-label="Fechar detalhes do match"
              onClick={() => setDrawerMatch(null)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            />
            <m.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.2 }}
              className="surface-card relative z-10 h-full w-full max-w-lg overflow-y-auto rounded-none p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                    {drawerMatch.opportunityControl}
                  </p>
                  <h3 className="mt-1 font-display text-[20px] text-[var(--ink)]">
                    {drawerMatch.companyName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerMatch(null)}
                  className="rail-btn shrink-0"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-[13.5px]">
                <div className="rounded-[14px] bg-[var(--bg)] p-4">
                  <p className="text-[11.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Objeto PNCP
                  </p>
                  <p className="mt-1 text-[var(--ink)]">{drawerMatch.opportunityObject}</p>
                </div>

                <div>
                  <p className="text-[12px] font-semibold text-[var(--ink)]">
                    Justificativa do score ({drawerMatch.score} pts · {drawerMatch.semaforo})
                  </p>
                  <ul className="mt-2 space-y-1.5 text-[13px] text-[var(--ink-secondary)]">
                    {drawerMatch.reasons.map((r, i) => (
                      <li key={i} className="rounded-[10px] bg-[var(--bg)] px-3 py-2">
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </m.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
