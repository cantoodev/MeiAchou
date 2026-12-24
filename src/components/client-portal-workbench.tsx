"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  Building2,
  Calculator,
  Compass,
  ExternalLink,
  FileCheck2,
  FileSignature,
  FileText,
  Kanban,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  MessageSquare,
  Search,
  X,
} from "lucide-react";
import { formatCnpj } from "@/lib/security/cnpj";
import { BrandWordmark } from "@/components/navbar";
import { NavbarScrollBlur } from "@/components/navbar-scroll-blur";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccountMenu } from "@/components/account-menu";
import { NotificationsBell } from "@/components/notifications-bell";
import { CompanySwitcher } from "@/components/company-switcher";
import { OpportunityDetailDrawer } from "@/components/opportunity-detail-drawer";
import { AlertsPreferencesPanel } from "@/components/alerts-preferences-panel";
import { OpportunityExplorer } from "@/components/opportunity-explorer";
import { OpportunityKanban } from "@/components/opportunity-kanban";
import { PerformancePanel } from "@/components/performance-panel";
import { MgHeatmapPanel } from "@/components/mg-heatmap-panel";
import { ContractsTrackerPanel } from "@/components/contracts-tracker-panel";
import { Supplier360Panel } from "@/components/supplier-360-panel";
import { ArpCaronasPanel } from "@/components/arp-caronas-panel";
import { AiCopilotPanel } from "@/components/ai-copilot-panel";
import { HistoricalIntelligencePanel } from "@/components/historical-intelligence-panel";
import { JurisprudencePanel } from "@/components/jurisprudence-panel";
import { PlanGateCard } from "@/components/plan-gate-card";
import { PlansModal } from "@/components/plans-modal";
import { TrialStatusBanner } from "@/components/trial-status-banner";
import {
  hasFeature,
  resolveEffectivePlan,
  type EffectivePlanState,
  type PlanId,
} from "@/modules/planos/entitlements";
import {
  ProposalKitPanel,
  type ExternalProposalDraft,
} from "@/components/proposal-kit-panel";
import type { OwnedCompanySummary } from "@/modules/matching/kanban";
import type { CompanyDocumentView } from "@/modules/documentos/service";

export interface ClientMatchItem {
  matchId: string;
  score: number;
  semaforo: "vale" | "avalie" | "ignore";
  status: string;
  reasons: string[];
  numeroControlePncp: string;
  orgaoNome: string;
  municipio: string;
  uf: string;
  objeto: string;
  valorEstimado: number | null;
  dataEncerramento: string | null;
  linkSistemaOrigem: string | null;
  createdAt?: string | null;
}

interface ClientPortalWorkbenchProps {
  userEmail?: string;
  isAdmin?: boolean;
  planState?: EffectivePlanState;
  company: OwnedCompanySummary;
  companies?: OwnedCompanySummary[];
  initialMatches: ClientMatchItem[];
  initialDocuments: CompanyDocumentView[];
}

const PORTAL_TABS = [
  { key: "oportunidades", label: "Radar" },
  { key: "explorar", label: "Buscar" },
  { key: "mapa", label: "Mapa" },
  { key: "contratos", label: "Contratos" },
  { key: "empresa", label: "Empresa" },
  { key: "kit", label: "Proposta" },
  { key: "copiloto", label: "Copiloto" },
  { key: "gestao", label: "Gestão" },
] as const;

type PortalTabKey = (typeof PORTAL_TABS)[number]["key"];

const MATCH_STATUS_LABEL: Record<string, string> = {
  interested: "Interesse",
  ignored: "Ignorada",
  submitted: "Proposta enviada",
  won: "Ganha",
  lost: "Não ganha",
};

export function ClientPortalWorkbench({
  userEmail,
  isAdmin = false,
  planState,
  company,
  companies,
  initialMatches,
  initialDocuments,
}: ClientPortalWorkbenchProps) {
  const effectivePlan = useMemo(
    () => planState ?? resolveEffectivePlan({ plan: "free", status: "active", isAdmin }),
    [planState, isAdmin],
  );
  const canRadarFull = hasFeature(effectivePlan, "radar_full");
  const canExplorar = hasFeature(effectivePlan, "explorar_busca");
  const canMapa = hasFeature(effectivePlan, "mapa_calor");
  const canArp = hasFeature(effectivePlan, "caronas_arp");
  const canAlertas = hasFeature(effectivePlan, "alertas");
  const canFornecedor360 = hasFeature(effectivePlan, "fornecedor_360");
  const canPropostaKit = hasFeature(effectivePlan, "proposta_kit");
  const canKanban = hasFeature(effectivePlan, "kanban");
  const canContratos = hasFeature(effectivePlan, "contratos");
  const canCopiloto = hasFeature(effectivePlan, "copiloto");
  const canJurisprudencia = hasFeature(effectivePlan, "jurisprudencia");
  const canInteligencia = hasFeature(effectivePlan, "inteligencia");
  const canPerformance = hasFeature(effectivePlan, "performance");
  const canMultiCompany = hasFeature(effectivePlan, "multi_company");

  const [tab, setTab] = useState<PortalTabKey>("oportunidades");
  const [explorarSubTab, setExplorarSubTab] = useState<"licitacoes" | "arp">("licitacoes");
  const [empresaSubTab, setEmpresaSubTab] = useState<"perfil360" | "certidoes">(
    canFornecedor360 ? "perfil360" : "certidoes",
  );
  const [copilotoSubTab, setCopilotoSubTab] = useState<"assistente" | "jurisprudencia">("assistente");
  const [gestaoSubTab, setGestaoSubTab] = useState<"performance" | "inteligencia" | "alertas">("performance");
  const [matches, setMatches] = useState(initialMatches);
  const [docs, setDocs] = useState(initialDocuments);
  const [filter, setFilter] = useState<"relevantes" | "all" | "vale" | "avalie" | "ignore">("relevantes");
  const [sortBy, setSortBy] = useState<"score" | "recent" | "deadline">("score");
  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshingRadar, setRefreshingRadar] = useState(false);
  const [radarRefreshMsg, setRadarRefreshMsg] = useState<string | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");
  const [externalProposalDraft, setExternalProposalDraft] =
    useState<ExternalProposalDraft | null>(null);

  function handleOpenProposalFromExternal(opp: ExternalProposalDraft) {
    const existingMatch = matches.find(
      (m) => m.numeroControlePncp === opp.numeroControlePncp,
    );
    if (existingMatch) {
      setExternalProposalDraft(null);
      setSelectedMatchId(existingMatch.matchId);
    } else {
      setSelectedMatchId("");
      setExternalProposalDraft(opp);
    }
    setTab("kit");
    scrollToPageTop();
  }

  function scrollToPageTop() {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  function handleSelectTab(nextTab: PortalTabKey) {
    if (tab !== nextTab) {
      setTab(nextTab);
    }
    setMobileMoreOpen(false);
    scrollToPageTop();
  }
  const [detailMatchId, setDetailMatchId] = useState<string | null>(null);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [highlightedPlan, setHighlightedPlan] = useState<PlanId | null>(null);

  function openPlansModal(plan?: PlanId) {
    setHighlightedPlan(plan ?? null);
    setPlansModalOpen(true);
  }

  const [docStatusMsg, setDocStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setMatches(initialMatches);
    setSelectedMatchId((prev) =>
      prev && initialMatches.some((item) => item.matchId === prev) ? prev : "",
    );
  }, [initialMatches]);

  useEffect(() => {
    setDocs(initialDocuments);
  }, [initialDocuments]);

  const detailMatch = detailMatchId
    ? matches.find((m) => m.matchId === detailMatchId) ?? null
    : null;

  const filteredMatches = useMemo(() => {
    const bySemaforo =
      filter === "relevantes"
        ? matches.filter((m) => m.semaforo !== "ignore" && m.status !== "ignored")
        : filter === "all"
          ? matches
          : matches.filter((m) => m.semaforo === filter);
    const q = searchQuery.trim().toLowerCase();
    const searched = q
      ? bySemaforo.filter(
          (m) =>
            m.orgaoNome.toLowerCase().includes(q) ||
            m.objeto.toLowerCase().includes(q) ||
            m.municipio.toLowerCase().includes(q) ||
            m.numeroControlePncp.toLowerCase().includes(q),
        )
      : bySemaforo;

    return [...searched].sort((a, b) => {
      if (sortBy === "recent") {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (tb !== ta) return tb - ta;
        return b.score - a.score;
      }
      if (sortBy === "deadline") {
        const da = a.dataEncerramento
          ? new Date(a.dataEncerramento).getTime()
          : Number.MAX_SAFE_INTEGER;
        const db = b.dataEncerramento
          ? new Date(b.dataEncerramento).getTime()
          : Number.MAX_SAFE_INTEGER;
        if (da !== db) return da - db;
        return b.score - a.score;
      }
      if (b.score !== a.score) return b.score - a.score;
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [matches, filter, searchQuery, sortBy]);

  async function handleRefreshRadar() {
    setRefreshingRadar(true);
    setRadarRefreshMsg(null);
    try {
      const res = await fetch("/api/app/radar/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: company.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setRadarRefreshMsg(
          data?.error ?? "Não foi possível atualizar o Radar agora. Tente em instantes.",
        );
        return;
      }
      if (Array.isArray(data.matches)) {
        setMatches(data.matches as ClientMatchItem[]);
      }
      const inserted = Number(data.pncpInserted ?? 0);
      const evaluated = Number(data.matchSummary?.evaluatedCount ?? 0);
      const editalLabel = evaluated === 1 ? "edital aberto" : "editais abertos";
      const novoLabel = inserted === 1 ? "novo edital" : "novos editais";
      const warning =
        typeof data.pncpSyncWarning === "string"
          ? " (PNCP lento agora — usados os editais já coletados)"
          : "";
      setRadarRefreshMsg(
        inserted > 0
          ? `Radar atualizado: ${inserted} ${novoLabel} do PNCP · ${evaluated} ${editalLabel} em ${company.uf}${warning}.`
          : `Radar atualizado: ${evaluated} ${editalLabel} em ${company.uf} reavaliados${warning}.`,
      );
    } catch {
      setRadarRefreshMsg("Erro de rede ao sincronizar o Radar.");
    } finally {
      setRefreshingRadar(false);
    }
  }

  const [discardMenuMatchId, setDiscardMenuMatchId] = useState<string | null>(null);
  const [funnelToast, setFunnelToast] = useState<{ matchId: string; title: string } | null>(null);

  useEffect(() => {
    if (!funnelToast) return;
    const timer = window.setTimeout(() => setFunnelToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [funnelToast]);

  async function sendFeedback(
    matchId: string,
    response: "interested" | "remove_from_funnel" | "wrong_city" | "low_value" | "wrong_service",
    options?: { silentToast?: boolean; title?: string },
  ) {
    setDiscardMenuMatchId(null);
    const res = await fetch("/api/app/matches/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyId: company.id, matchId, response }),
    });
    if (res.ok) {
      setMatches((prev) =>
        prev.map((m) =>
          m.matchId === matchId
            ? { ...m, status: response === "interested" ? "interested" : response === "remove_from_funnel" ? "new" : "ignored" }
            : m,
        ),
      );
      if (response === "interested" && !options?.silentToast) {
        setFunnelToast({
          matchId,
          title: options?.title ?? "Oportunidade",
        });
      }
    }
  }

  function handlePrepareProposalFromRadar(item: ClientMatchItem) {
    setDiscardMenuMatchId(null);
    setFunnelToast(null);
    if (item.status === "new") {
      void sendFeedback(item.matchId, "interested", { silentToast: true });
    }
    setExternalProposalDraft(null);
    setSelectedMatchId(item.matchId);
    handleSelectTab("kit");
  }

  async function updateDocument(
    docType: CompanyDocumentView["docType"],
    declaredStatus: "valid" | "pending" | "expired",
    expiresDateInput: string,
  ) {
    setDocStatusMsg(null);
    const expiresAt = expiresDateInput
      ? new Date(`${expiresDateInput}T23:59:59Z`).toISOString()
      : null;
    const res = await fetch("/api/app/documentos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyId: company.id,
        docType,
        declaredStatus,
        expiresAt,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      setDocs((prev) =>
        prev.map((d) =>
          d.docType === docType
            ? {
                ...d,
                status: data.computed.status,
                expiresAt,
                daysRemaining: data.computed.daysRemaining,
              }
            : d,
        ),
      );
      setDocStatusMsg("Carteira de certidões atualizada.");
    }
  }

  async function recordOutcome(
    matchId: string,
    outcome: "submitted" | "won" | "lost",
  ) {
    const res = await fetch("/api/app/matches/outcome", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyId: company.id, matchId, outcome }),
    });
    if (res.ok) {
      setMatches((prev) =>
        prev.map((m) => (m.matchId === matchId ? { ...m, status: outcome } : m)),
      );
    }
  }

  const visibleMatches = useMemo(() => {
    if (canRadarFull || effectivePlan.radarPreviewLimit === null) {
      return filteredMatches;
    }
    return filteredMatches.slice(0, effectivePlan.radarPreviewLimit);
  }, [canRadarFull, effectivePlan.radarPreviewLimit, filteredMatches]);
  const hiddenMatchesCount = Math.max(0, filteredMatches.length - visibleMatches.length);

  const validDocsCount = docs.filter((d) => d.status === "valid").length;
  const relevantCount = matches.filter(
    (m) => m.semaforo !== "ignore" && m.status !== "ignored",
  ).length;
  const valeCount = matches.filter(
    (m) => m.semaforo === "vale" && m.status !== "ignored",
  ).length;
  const activePipelineCount = matches.filter(
    (m) => m.status === "interested" || m.status === "submitted" || m.status === "won",
  ).length;

  return (
    <>
      <NavbarScrollBlur />
      {/* Navbar logada padrão Vamos Orçar: pílula central controla as seções do painel */}
      <header className="sticky top-4 z-40 mx-auto w-full max-w-[1180px] px-5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div className="justify-self-start">
            <Link
              href="/app"
              aria-label="Mei Achou — Início do painel"
              onClick={(e) => {
                e.preventDefault();
                handleSelectTab("oportunidades");
              }}
            >
              <BrandWordmark />
            </Link>
          </div>

          <div className="justify-self-center">
            <nav
              aria-label="Navegação do painel"
              className="nav-glass-pill hidden items-center gap-0.5 rounded-full p-1.5 text-[12.5px] text-white/80 lg:flex"
            >
              {PORTAL_TABS.map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectTab(item.key)}
                    className={`rounded-full px-3 py-1.5 transition-colors ${
                      active
                        ? "bg-white font-semibold text-[#141618]"
                        : "text-white/80 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 justify-self-end">
            <CompanySwitcher
              activeCompany={company}
              companies={companies && companies.length > 0 ? companies : [company]}
              multiCompanyAllowed={canMultiCompany}
              maxCompanies={effectivePlan.maxCompanies}
              planName={effectivePlan.planName}
              align="right"
              compact
              onOpenPlans={openPlansModal}
            />
            <NotificationsBell
              companyId={company.id}
              onSelectMatch={(matchId) => {
                setTab("oportunidades");
                setDetailMatchId(matchId);
              }}
              onOpenCertidoes={() => {
                setTab("empresa");
                setEmpresaSubTab("certidoes");
              }}
              onOpenAlertSettings={() => {
                setTab("gestao");
                setGestaoSubTab("alertas");
              }}
            />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => handleSelectTab("kit")}
              className="btn-primary hidden h-10 px-4 text-[13.5px] xl:inline-flex"
            >
              <Plus className="h-4 w-4" />
              Proposta
            </button>
            <AccountMenu userEmail={userEmail} isAdmin={isAdmin} />
          </div>
        </div>
      </header>

      <div className="relative mx-auto max-w-[1060px] px-5 pb-28 pt-10 sm:pt-20 lg:pb-20">
        {/* Rail lateral flutuante à esquerda — sincronizado com a pílula central */}
        <aside
          aria-label="Atalhos do painel"
          className="fixed left-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2.5 xl:flex"
        >
          {(
            [
              {
                id: "radar",
                label: "Radar",
                active: tab === "oportunidades",
                Icon: Compass,
                onClick: () => handleSelectTab("oportunidades"),
              },
              {
                id: "empresa",
                label: "Empresa",
                active: tab === "empresa" && empresaSubTab === "perfil360",
                Icon: Building2,
                onClick: () => {
                  handleSelectTab("empresa");
                  setEmpresaSubTab("perfil360");
                },
              },
              {
                id: "certidoes",
                label: "Certidões",
                active: tab === "empresa" && empresaSubTab === "certidoes",
                Icon: FileCheck2,
                onClick: () => {
                  handleSelectTab("empresa");
                  setEmpresaSubTab("certidoes");
                },
              },
              {
                id: "buscar",
                label: "Buscar",
                active: tab === "explorar",
                Icon: Search,
                onClick: () => handleSelectTab("explorar"),
              },
              {
                id: "proposta",
                label: "Proposta",
                active: tab === "kit",
                Icon: Calculator,
                onClick: () => handleSelectTab("kit"),
              },
              {
                id: "copiloto",
                label: "Copiloto",
                active: tab === "copiloto",
                Icon: MessageSquare,
                onClick: () => handleSelectTab("copiloto"),
              },
              {
                id: "alertas",
                label: "Alertas",
                active: tab === "gestao" && gestaoSubTab === "alertas",
                Icon: Bell,
                onClick: () => {
                  handleSelectTab("gestao");
                  setGestaoSubTab("alertas");
                },
              },
              {
                id: "mapa",
                label: "Mapa",
                active: tab === "mapa",
                Icon: MapPin,
                onClick: () => handleSelectTab("mapa"),
              },
              {
                id: "contratos",
                label: "Contratos",
                active: tab === "contratos",
                Icon: FileSignature,
                onClick: () => handleSelectTab("contratos"),
              },
              {
                id: "performance",
                label: "Performance",
                active: tab === "gestao" && gestaoSubTab === "performance",
                Icon: BarChart3,
                onClick: () => {
                  handleSelectTab("gestao");
                  setGestaoSubTab("performance");
                },
              },
            ] as const
          ).map(({ id, label, active, Icon, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              aria-label={label}
              className={`rail-btn group relative ${active ? "rail-btn-active" : ""}`}
            >
              <Icon className="h-[18px] w-[18px]" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-40 -translate-x-1.5 -translate-y-1/2 whitespace-nowrap rounded-full bg-[#14151a] px-3 py-1.5 text-[12px] font-semibold text-white opacity-0 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.28)] transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 dark:bg-white dark:text-[#14151a]"
              >
                {label}
              </span>
            </button>
          ))}
        </aside>

        {/* Banner de status do período de teste (ativo ou expirado) para qualquer plano */}
        <TrialStatusBanner
          planState={effectivePlan}
          companiesCount={companies?.length ?? 1}
          onOpenPlans={openPlansModal}
        />

        {/* Cabeçalho compacto do Painel */}
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-display text-[20px] tracking-[-0.02em] text-[var(--ink)] sm:text-[23px]">
                {company.razaoSocial}
              </h1>
              <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                {company.porte}
              </span>
              <button
                type="button"
                onClick={() => openPlansModal()}
                className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand)] transition-opacity hover:opacity-85"
                title="Ver ou comparar planos"
              >
                Plano {effectivePlan.planName}
              </button>
            </div>
            <p className="font-mono-num mt-0.5 text-[12px] text-[var(--ink-muted)]">
              {formatCnpj(company.cnpj)} · {company.municipio}/{company.uf}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleSelectTab("kit")}
            className="btn-primary h-9 shrink-0 px-4 text-[13px]"
          >
            Preparar proposta
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </header>

        {/* Faixa compacta de 3 métricas: uma única linha horizontal no desktop */}
        <section className="surface-card-sm mt-3.5 grid grid-cols-3 divide-x divide-[var(--hairline)]">
          <button
            type="button"
            onClick={() => {
              handleSelectTab("oportunidades");
              setViewMode("list");
              setFilter("relevantes");
            }}
            className="px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-elevated)]/60 sm:flex sm:items-baseline sm:justify-between sm:px-4 sm:py-2.5"
          >
            <span className="block truncate text-[11px] text-[var(--ink-muted)] sm:text-[12.5px]">
              <span className="sm:hidden">Compatíveis</span>
              <span className="hidden sm:inline">Compatíveis ({company.uf})</span>
            </span>
            <span className="font-display font-mono-num mt-0.5 block text-[18px] text-[var(--ink)] sm:mt-0 sm:text-[20px]">
              {relevantCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleSelectTab("oportunidades");
              setViewMode("list");
              setFilter("vale");
            }}
            className="px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-elevated)]/60 sm:flex sm:items-baseline sm:justify-between sm:px-4 sm:py-2.5"
          >
            <span className="block truncate text-[11px] text-[var(--ink-muted)] sm:text-[12.5px]">
              <span className="sm:hidden">Vale</span>
              <span className="hidden sm:inline">Vale participar</span>
            </span>
            <span className="font-display font-mono-num mt-0.5 block text-[18px] text-[var(--brand)] sm:mt-0 sm:text-[20px]">
              {valeCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleSelectTab("oportunidades");
              setViewMode("kanban");
            }}
            className="px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-elevated)]/60 sm:flex sm:items-baseline sm:justify-between sm:px-4 sm:py-2.5"
          >
            <span className="block truncate text-[11px] text-[var(--ink-muted)] sm:text-[12.5px]">
              No funil
            </span>
            <span className="font-display font-mono-num mt-0.5 block text-[18px] text-[var(--ink)] sm:mt-0 sm:text-[20px]">
              {activePipelineCount}
            </span>
          </button>
        </section>

        {/* Conteúdo animado por aba */}
        <AnimatePresence mode="wait">
          {tab === "oportunidades" && (
            <m.section
              key="oportunidades"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="surface-card mt-5 p-6"
            >
              {/* Linha 1: Título + Modo de visualização + Atualizar Radar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-[19px] text-[var(--ink)]">
                  Oportunidades em {company.uf}
                </h2>

                <div className="flex items-center gap-2">
                  <div className="inline-flex h-9 items-center rounded-full bg-[var(--bg)] p-1 text-[12px]">
                    <button
                      type="button"
                      onClick={() => setViewMode("list")}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 transition-colors ${
                        viewMode === "list"
                          ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                      Lista
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("kanban")}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 transition-colors ${
                        viewMode === "kanban"
                          ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <Kanban className="h-3.5 w-3.5" />
                      Kanban
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleRefreshRadar}
                    disabled={refreshingRadar}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3.5 text-[12.5px] font-semibold text-[var(--brand)] transition-colors hover:bg-[var(--brand)] hover:text-white disabled:opacity-60"
                    title="Buscar novidades no PNCP e recalcular o Radar agora"
                  >
                    {refreshingRadar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {refreshingRadar ? "Atualizando..." : "Atualizar Radar"}
                  </button>
                </div>
              </div>

              {/* Linha 2: Semáforo à esquerda · Busca + Ordenação à direita */}
              <div className="mt-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="inline-flex max-w-full items-center overflow-x-auto rounded-full bg-[var(--bg)] p-1 text-[12px]">
                  {(
                    [
                      { key: "relevantes", label: "Relevantes" },
                      { key: "vale", label: "Vale" },
                      { key: "avalie", label: "Avalie" },
                      { key: "ignore", label: "Ignorar" },
                      { key: "all", label: "Todas" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setFilter(opt.key)}
                      className={`h-7 shrink-0 rounded-full px-3 transition-colors ${
                        filter === opt.key
                          ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                  <div className="relative flex-1 sm:flex-initial">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                    <input
                      type="text"
                      placeholder="Buscar órgão ou cidade..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="input-field h-9 w-full rounded-full pl-9 pr-4 text-[12.5px] sm:w-56"
                    />
                  </div>

                  <select
                    aria-label="Ordenar oportunidades"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as "score" | "recent" | "deadline")
                    }
                    className="input-field h-9 shrink-0 rounded-full px-3.5 text-[12.5px] font-medium"
                  >
                    <option value="score">Maior aderência</option>
                    <option value="recent">Mais recentes</option>
                    <option value="deadline">Prazo mais curto</option>
                  </select>
                </div>
              </div>

              {radarRefreshMsg && (
                <div className="mt-3.5 flex items-center justify-between gap-3 rounded-[12px] bg-[var(--bg)] px-3.5 py-2 text-[12.5px] text-[var(--ink-secondary)]">
                  <span className="truncate">{radarRefreshMsg}</span>
                  <button
                    type="button"
                    onClick={() => setRadarRefreshMsg(null)}
                    aria-label="Fechar aviso"
                    className="shrink-0 rounded-full p-1 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {viewMode === "kanban" ? (
                canKanban ? (
                  <OpportunityKanban
                    matches={filteredMatches}
                    onOpenDetail={(id) => setDetailMatchId(id)}
                    onOpenKit={(id) => {
                      setExternalProposalDraft(null);
                      setSelectedMatchId(id);
                      setTab("kit");
                    }}
                    onFeedback={sendFeedback}
                    onOutcome={recordOutcome}
                  />
                ) : (
                  <div className="mt-5">
                    <PlanGateCard
                      title="Funil Kanban de Disputas"
                      description="Organize cada licitação por etapa (Interesse, Proposta Enviada, Ganha ou Não Ganha) sem depender de planilhas."
                      requiredPlan="pronto_para_disputar"
                      currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                      highlights={[
                        "Quadro visual com passagem rápida de etapa",
                        "Vinculação direta com o Tracker de Contratos ganhos",
                        "Histórico de taxa de conversão no painel de Performance",
                      ]}
                    />
                  </div>
                )
              ) : (
              <div className="mt-5 divide-y divide-[var(--hairline)]">
                {filteredMatches.length === 0 ? (
                  <div className="py-12 text-center text-[14px] text-[var(--ink-muted)]">
                    <p>
                      {filter === "relevantes" && matches.length > 0
                        ? "Nenhuma oportunidade relevante dentro das suas preferências atuais."
                        : "Nenhuma oportunidade compatível neste filtro ainda."}
                    </p>
                    {filter === "relevantes" && matches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setFilter("all")}
                        className="mt-2.5 text-[13px] font-semibold text-[var(--brand)] hover:underline"
                      >
                        Ver todas ({matches.length}, incluindo ignoradas)
                      </button>
                    )}
                  </div>
                ) : (
                  visibleMatches.map((item) => {
                    const dotColor =
                      item.semaforo === "vale"
                        ? "bg-[var(--brand)]"
                        : item.semaforo === "avalie"
                          ? "bg-[var(--warn)]"
                          : "bg-[var(--ink-muted)]";
                    const textColor =
                      item.semaforo === "vale"
                        ? "text-[var(--brand)]"
                        : item.semaforo === "avalie"
                          ? "text-[var(--warn)]"
                          : "text-[var(--ink-muted)]";

                    return (
                      <article key={item.matchId} className="py-5 first:pt-2 last:pb-1">
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                          <div className="min-w-0 flex-1">
                            <div className="font-mono-num flex flex-wrap items-center gap-2 text-[11.5px] uppercase tracking-wide text-[var(--ink-muted)]">
                              <span
                                className={`inline-flex items-center gap-1.5 font-semibold ${textColor}`}
                              >
                                <span className={`status-dot ${dotColor}`} />
                                {item.semaforo}
                              </span>
                              <span>·</span>
                              <span>{item.score} pts</span>
                              <span>·</span>
                              <span>
                                {item.municipio}/{item.uf}
                              </span>
                              <span>·</span>
                              <span>{item.numeroControlePncp}</span>
                              {item.createdAt &&
                                Date.now() - new Date(item.createdAt).getTime() <
                                  24 * 60 * 60 * 1000 && (
                                  <>
                                    <span>·</span>
                                    <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand)]">
                                      Novo
                                    </span>
                                  </>
                                )}
                              {MATCH_STATUS_LABEL[item.status] && (
                                <>
                                  <span>·</span>
                                  <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink)]">
                                    {MATCH_STATUS_LABEL[item.status]}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="mt-1.5 font-display text-[17px] text-[var(--ink)]">
                              {item.orgaoNome}
                            </h3>
                            <p className="mt-1 text-[14px] leading-relaxed text-[var(--ink-secondary)]">
                              {item.objeto}
                            </p>
                          </div>

                          <div className="font-mono-num shrink-0 text-left text-[12.5px] sm:text-right">
                            <p className="text-[11.5px] text-[var(--ink-muted)]">Valor estimado</p>
                            <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                              {item.valorEstimado !== null
                                ? item.valorEstimado.toLocaleString("pt-BR", {
                                    style: "currency",
                                    currency: "BRL",
                                  })
                                : "Não informado no PNCP"}
                            </p>
                            <p className="mt-2 text-[11.5px] text-[var(--ink-muted)]">
                              {item.dataEncerramento
                                ? `Fecha ${new Date(item.dataEncerramento).toLocaleDateString("pt-BR")}`
                                : "Prazo no edital"}
                            </p>
                          </div>
                        </div>

                        <ul className="mt-3 space-y-1 text-[12.5px] text-[var(--ink-muted)]">
                          {item.reasons.map((reason, idx) => (
                            <li key={idx}>• {reason}</li>
                          ))}
                        </ul>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2 text-[12px]">
                            <button
                              type="button"
                              onClick={() => handlePrepareProposalFromRadar(item)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-1.5 font-semibold text-white transition-opacity hover:opacity-90"
                            >
                              Preparar proposta
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>

                            {item.status === "interested" ||
                            item.status === "submitted" ||
                            item.status === "won" ? (
                              <button
                                type="button"
                                title="Clique para remover do funil"
                                onClick={() => sendFeedback(item.matchId, "remove_from_funnel")}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3.5 py-1.5 font-semibold text-[var(--brand)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                              >
                                <Check className="h-3.5 w-3.5" />
                                No funil
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  sendFeedback(item.matchId, "interested", {
                                    title: item.objeto,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3.5 py-1.5 font-semibold text-[var(--brand)] transition-colors hover:bg-[var(--brand)] hover:text-white"
                              >
                                <Bookmark className="h-3.5 w-3.5" />
                                Salvar no funil
                              </button>
                            )}

                            <div className="relative">
                              <button
                                type="button"
                                aria-expanded={discardMenuMatchId === item.matchId}
                                onClick={() =>
                                  setDiscardMenuMatchId((curr) =>
                                    curr === item.matchId ? null : item.matchId,
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-full bg-[var(--bg)] px-3 py-1.5 text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink)]"
                              >
                                Descartar
                                <ChevronDown className="h-3.5 w-3.5" />
                              </button>

                              {discardMenuMatchId === item.matchId && (
                                <div className="surface-card absolute left-0 top-full z-20 mt-1.5 w-52 p-1.5 shadow-lg">
                                  <button
                                    type="button"
                                    onClick={() => sendFeedback(item.matchId, "wrong_city")}
                                    className="w-full rounded-[10px] px-3 py-2 text-left text-[12px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                                  >
                                    Fora da minha região
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => sendFeedback(item.matchId, "low_value")}
                                    className="w-full rounded-[10px] px-3 py-2 text-left text-[12px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                                  >
                                    Valor baixo
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => sendFeedback(item.matchId, "wrong_service")}
                                    className="w-full rounded-[10px] px-3 py-2 text-left text-[12px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                                  >
                                    Não faço esse serviço
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-[12.5px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setDetailMatchId(item.matchId)}
                              className="inline-flex items-center gap-1 text-[var(--ink)] hover:text-[var(--brand)]"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Ver itens e edital
                            </button>
                            {item.linkSistemaOrigem && (
                              <a
                                href={item.linkSistemaOrigem}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                              >
                                Portal oficial
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              )}

              {hiddenMatchesCount > 0 && (
                <div className="mt-5 flex flex-col justify-between gap-4 rounded-[16px] bg-[var(--brand-soft)] p-5 sm:flex-row sm:items-center">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--brand)]">
                      <Lock className="h-3.5 w-3.5" />
                      Prévia do Teste Grátis ({visibleMatches.length} de {filteredMatches.length} oportunidades)
                    </p>
                    <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
                      Existem mais{" "}
                      <strong className="font-mono-num font-semibold text-[var(--ink)]">
                        {hiddenMatchesCount} oportunidade(s)
                      </strong>{" "}
                      compatíveis para este CNPJ. Libere o Radar completo a partir do plano Essencial (R$ 49,90/mês).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openPlansModal("essencial")}
                    className="btn-primary h-10 shrink-0 px-5 text-[13px]"
                  >
                    Ver planos
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <p className="mt-5 border-t border-[var(--hairline)] pt-4 text-[12px] text-[var(--ink-muted)]">
                Resumo para apoio à decisão. O edital oficial sempre prevalece e deve ser conferido
                antes do envio da proposta no portal do governo.
              </p>
            </m.section>
          )}

          {tab === "empresa" && (
            <m.div
              key="empresa"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="mt-5 space-y-4"
            >
              <div className="inline-flex rounded-full bg-[var(--surface)] p-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => setEmpresaSubTab("perfil360")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    empresaSubTab === "perfil360"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Fornecedor 360°
                </button>
                <button
                  type="button"
                  onClick={() => setEmpresaSubTab("certidoes")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    empresaSubTab === "certidoes"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Certidões ({validDocsCount}/{docs.length})
                </button>
              </div>

              {empresaSubTab === "perfil360" &&
                (canFornecedor360 ? (
                  <Supplier360Panel
                    companyId={company.id}
                    onOpenDocuments={() => setEmpresaSubTab("certidoes")}
                    onOpenContracts={() => setTab("contratos")}
                  />
                ) : (
                  <PlanGateCard
                    title="Perfil Fornecedor 360°"
                    description="Enriquecimento completo de Simples Nacional/MEI, score 0–100 de prontidão e consulta de integridade no CEIS, CNEP e TCU."
                    requiredPlan="pronto_para_disputar"
                    currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                    highlights={[
                      "Verificação de sanções e impedimentos (CEIS/CNEP/TCU)",
                      "Score 0–100 cruzando Receita Federal, CNAEs e certidões",
                      "Visão unificada para habilitar sua empresa sem surpresas",
                    ]}
                  />
                ))}

              {empresaSubTab === "certidoes" && (
            <m.section
              key="documentos"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="surface-card mt-5 p-6"
            >
              <h2 className="font-display text-[19px] text-[var(--ink)]">
                Carteira de certidões e vencimentos
              </h2>
              <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
                Por segurança e LGPD, não armazenamos PDFs — apenas o status e a data declarada para
                lembretes 15, 7 e 1 dia antes.
              </p>

              <div className="mt-5 divide-y divide-[var(--hairline)]">
                {docs.map((doc) => {
                  const dotClass =
                    doc.status === "valid"
                      ? "bg-[var(--brand)]"
                      : doc.status === "expiring"
                        ? "bg-[var(--warn)]"
                        : doc.status === "expired"
                          ? "bg-[var(--danger)]"
                          : "bg-[var(--ink-muted)]";

                  return (
                    <div
                      key={doc.docType}
                      className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`status-dot ${dotClass}`} />
                          <p className="text-[14.5px] font-semibold text-[var(--ink)]">
                            {doc.label}
                          </p>
                        </div>
                        <p className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
                          {doc.description}
                        </p>
                        <a
                          href={doc.officialIssueUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--brand)] hover:underline"
                        >
                          Emitir no site oficial
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <select
                          aria-label={`Status de ${doc.label}`}
                          value={doc.status === "expiring" ? "valid" : doc.status}
                          onChange={(e) =>
                            updateDocument(
                              doc.docType,
                              e.target.value as "valid" | "pending" | "expired",
                              doc.expiresAt ? doc.expiresAt.slice(0, 10) : "",
                            )
                          }
                          className="input-field h-9 px-3 text-[13px]"
                        >
                          <option value="pending">Pendente</option>
                          <option value="valid">Válida</option>
                          <option value="expired">Vencida</option>
                        </select>
                        <input
                          type="date"
                          aria-label={`Vencimento de ${doc.label}`}
                          defaultValue={doc.expiresAt ? doc.expiresAt.slice(0, 10) : ""}
                          onBlur={(e) =>
                            updateDocument(
                              doc.docType,
                              doc.status === "pending"
                                ? "valid"
                                : doc.status === "expiring"
                                  ? "valid"
                                  : doc.status,
                              e.target.value,
                            )
                          }
                          className="input-field font-mono-num h-9 px-3 text-[13px]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              {docStatusMsg && (
                <p className="mt-4 text-[13px] font-semibold text-[var(--brand)]">
                  {docStatusMsg}
                </p>
              )}
            </m.section>
              )}
            </m.div>
          )}

          {tab === "kit" && !canPropostaKit && (
            <m.div
              key="kit-locked"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="mt-5"
            >
              <PlanGateCard
                title="Calculadora em 3 Cenários e Kit de Proposta"
                description="Calcule custos, frete, impostos e capital de giro nos cenários Conservador, Competitivo e Agressivo e exporte sua carta-proposta pronta."
                requiredPlan="pronto_para_disputar"
                currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                highlights={[
                  "Simulação automática em 3 cenários de margem",
                  "Comparação direta com o valor estimado do edital",
                  "Checklist de habilitação e exportação do kit completo (.txt)",
                ]}
              />
            </m.div>
          )}

          {tab === "kit" && canPropostaKit && (
            <m.section
              key="kit"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="mt-5"
            >
              <ProposalKitPanel
                company={company}
                matches={matches}
                selectedMatchId={selectedMatchId}
                onSelectMatchId={setSelectedMatchId}
                externalOpportunity={externalProposalDraft}
                onClearExternalOpportunity={() => setExternalProposalDraft(null)}
              />
            </m.section>
          )}
          {tab === "explorar" && (
            <m.div
              key="explorar"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="mt-5 space-y-4"
            >
              <div className="inline-flex rounded-full bg-[var(--surface)] p-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => setExplorarSubTab("licitacoes")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    explorarSubTab === "licitacoes"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Licitações &amp; Propostas Abertas
                </button>
                <button
                  type="button"
                  onClick={() => setExplorarSubTab("arp")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    explorarSubTab === "arp"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Mapa de Caronas ARP
                </button>
              </div>

              {explorarSubTab === "licitacoes" ? (
                canExplorar ? (
                  <OpportunityExplorer
                    defaultUf={company.uf}
                    onPrepareProposal={handleOpenProposalFromExternal}
                  />
                ) : (
                  <PlanGateCard
                    title="Busca Livre de Licitações (Todo o Brasil)"
                    description="Pesquise em toda a base aberta do PNCP por palavra-chave, cidade, valor e prazo de encerramento."
                    requiredPlan="essencial"
                    currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                    highlights={[
                      "Filtros por município, janela de fechamento e exclusividade ME/EPP",
                      "Busca além dos seus CNAEs principais para descobrir novas oportunidades",
                    ]}
                  />
                )
              ) : canArp ? (
                <ArpCaronasPanel companyId={company.id} />
              ) : (
                <PlanGateCard
                  title="Mapa de Caronas (Atas de Registro de Preços)"
                  description="Encontre Atas vigentes compatíveis com a sua atividade para aderir sem enfrentar pregão do zero."
                  requiredPlan="essencial"
                  currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                  highlights={[
                    "Consulta direta às ARPs oficiais publicadas no PNCP",
                    "Alerta de vigência e link direto para o documento da ata",
                  ]}
                />
              )}
            </m.div>
          )}

          {tab === "mapa" && (
            <m.div
              key="mapa"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="mt-5"
            >
              {canMapa ? (
                <MgHeatmapPanel
                  companyId={company.id}
                  companyMunicipio={company.municipio}
                  companyUf={company.uf}
                  onExploreCity={(municipio) => {
                    setSearchQuery(municipio);
                    setFilter("all");
                    setTab("oportunidades");
                  }}
                  onPrepareProposal={handleOpenProposalFromExternal}
                />
              ) : (
                <PlanGateCard
                  title="Mapa de Calor de Compras Públicas"
                  description="Veja onde estão concentradas as compras públicas nos 5.570 municípios do Brasil e clique na cidade para abrir os editais."
                  requiredPlan="essencial"
                  currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                  highlights={[
                    "Volume financeiro e quantidade de editais por município",
                    "Distância exata a partir da sede da sua empresa",
                  ]}
                />
              )}
            </m.div>
          )}

          {tab === "contratos" && (
            <m.div
              key="contratos"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="mt-5"
            >
              {canContratos ? (
                <ContractsTrackerPanel
                  companyId={company.id}
                  wonMatches={matches
                    .filter((item) => item.status === "won")
                    .map((item) => ({
                      matchId: item.matchId,
                      numeroControlePncp: item.numeroControlePncp,
                      orgaoNome: item.orgaoNome,
                      objeto: item.objeto,
                      valorEstimado: item.valorEstimado,
                    }))}
                />
              ) : (
                <PlanGateCard
                  title="Tracker de Contratos Ganhos"
                  description="Acompanhe vigência, medições executadas, saldo a faturar e alertas de aditivo/renovação (90, 60 e 30 dias)."
                  requiredPlan="pronto_para_disputar"
                  currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                  highlights={[
                    "Importação em 1 clique a partir das licitações marcadas como Ganhas",
                    "Controle de empenho, saldo executado e prazo de encerramento",
                  ]}
                />
              )}
            </m.div>
          )}

          {tab === "copiloto" && (
            <m.div
              key="copiloto"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="mt-5 space-y-4"
            >
              <div className="inline-flex rounded-full bg-[var(--surface)] p-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => setCopilotoSubTab("assistente")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    copilotoSubTab === "assistente"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Copiloto, Watchdog &amp; Proposta
                </button>
                <button
                  type="button"
                  onClick={() => setCopilotoSubTab("jurisprudencia")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    copilotoSubTab === "jurisprudencia"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Jurisprudência Curada (TCU)
                </button>
              </div>

              {copilotoSubTab === "assistente" ? (
                canCopiloto ? (
                  <AiCopilotPanel
                    companyId={company.id}
                    companyPorte={company.porte}
                    matches={matches}
                    initialMatchId={selectedMatchId}
                    suggestedPrice={null}
                    onApplyToProposalDraft={(id) => {
                      setExternalProposalDraft(null);
                      setSelectedMatchId(id);
                      setTab("kit");
                    }}
                  />
                ) : (
                  <PlanGateCard
                    title="Copiloto Start, Watchdog e Gerador de Proposta"
                    description="Detecte pegadinhas no edital antes de disputar, tire dúvidas práticas e gere rascunho comercial completo."
                    requiredPlan="pronto_para_disputar"
                    currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                    highlights={[
                      "Watchdog de prazo curto, marca sem similar e teto do MEI",
                      "Copiloto prático baseado na Lei 14.133 e LC 123",
                      "Gerador de carta e proposta comercial para revisar e enviar",
                    ]}
                  />
                )
              ) : canJurisprudencia ? (
                <JurisprudencePanel />
              ) : (
                <PlanGateCard
                  title="Jurisprudência Curada (TCU · Lei 14.133 · LC 123)"
                  description="Consulte súmulas verificadas do TCU e artigos essenciais para embasar pedidos de esclarecimento e impugnações."
                  requiredPlan="pronto_para_disputar"
                  currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                  highlights={[
                    "Súmulas 247, 263, 272 e 275 do TCU com links oficiais",
                    "Busca instantânea por tema e texto pronto de referência",
                  ]}
                />
              )}
            </m.div>
          )}

          {tab === "gestao" && (
            <m.div
              key="gestao"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24 }}
              className="mt-5 space-y-4"
            >
              <div className="inline-flex rounded-full bg-[var(--surface)] p-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => setGestaoSubTab("performance")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    gestaoSubTab === "performance"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Análise de Performance
                </button>
                <button
                  type="button"
                  onClick={() => setGestaoSubTab("inteligencia")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    gestaoSubTab === "inteligencia"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Inteligência (UASG · Risco · Setor)
                </button>
                <button
                  type="button"
                  onClick={() => setGestaoSubTab("alertas")}
                  className={`rounded-full px-4 py-1.5 transition-colors ${
                    gestaoSubTab === "alertas"
                      ? "bg-[var(--surface-elevated)] font-semibold text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  Meus Alertas &amp; Preferências
                </button>
              </div>

              {gestaoSubTab === "performance" &&
                (canPerformance ? (
                  <PerformancePanel
                    companyName={company.razaoSocial}
                    matches={matches}
                  />
                ) : (
                  <PlanGateCard
                    title="Análise de Performance Comercial"
                    description="Acompanhe taxa de conversão do funil, valor disputado versus ganho e ticket médio por órgão."
                    requiredPlan="pronto_para_disputar"
                    currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                  />
                ))}

              {gestaoSubTab === "inteligencia" &&
                (canInteligencia ? (
                  <HistoricalIntelligencePanel companyId={company.id} />
                ) : (
                  <PlanGateCard
                    title="Inteligência Histórica (UASG · Risco · Setor)"
                    description="Avalie o histórico de cada órgão comprador, risco de prazo curto e benchmarking P25/Mediana/P75 do seu setor."
                    requiredPlan="pronto_para_disputar"
                    currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                  />
                ))}

              {gestaoSubTab === "alertas" &&
                (canAlertas ? (
                  <AlertsPreferencesPanel
                    companyId={company.id}
                    companyName={company.razaoSocial}
                  />
                ) : (
                  <PlanGateCard
                    title="Meus Alertas e Preferências de Radar"
                    description="Ajuste o raio de atendimento, faixa de valor, palavras-chave e notificações rápidas no painel."
                    requiredPlan="essencial"
                    currentPlanName={effectivePlan.planName}
                      onOpenPlans={openPlansModal}
                  />
                ))}
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {/* Dock inferior fixo apenas no mobile (no desktop a navegação fica na pílula central e no rail lateral) */}
      <AnimatePresence>
        {mobileMoreOpen && (
          <m.button
            type="button"
            aria-label="Fechar menu de seções"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setMobileMoreOpen(false)}
            className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px] lg:hidden"
          />
        )}
      </AnimatePresence>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 lg:hidden">
        <AnimatePresence>
          {mobileMoreOpen && (
            <m.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto mx-3 mb-2.5 grid grid-cols-2 gap-2 rounded-[20px] bg-[var(--surface-elevated)] p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.12)] dark:shadow-[0_14px_40px_rgba(0,0,0,0.5)]"
            >
              {(
                [
                  { key: "contratos", label: "Contratos", Icon: FileSignature },
                  { key: "empresa", label: "Empresa", Icon: Building2 },
                  { key: "copiloto", label: "Copiloto", Icon: MessageSquare },
                  { key: "gestao", label: "Gestão", Icon: BarChart3 },
                ] as const
              ).map(({ key, label, Icon }) => {
                const active = tab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectTab(key)}
                    className={`flex items-center gap-2.5 rounded-[14px] px-3.5 py-3 text-left text-[13.5px] font-semibold transition-colors ${
                      active
                        ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                        : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--brand-soft)]/60"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={active ? 2.1 : 1.75} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </m.div>
          )}
        </AnimatePresence>

        <nav
          aria-label="Navegação principal mobile"
          className="pointer-events-auto grid grid-cols-5 items-stretch bg-[var(--surface-elevated)]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(0,0,0,0.06)] backdrop-blur-md dark:shadow-[0_-8px_28px_rgba(0,0,0,0.42)]"
        >
          {(
            [
              { key: "oportunidades", label: "Radar", Icon: Compass },
              { key: "explorar", label: "Buscar", Icon: Search },
              { key: "mapa", label: "Mapa", Icon: MapPin },
              { key: "kit", label: "Proposta", Icon: Calculator },
            ] as const
          ).map(({ key, label, Icon }) => {
            const active = !mobileMoreOpen && tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectTab(key)}
                className={`relative flex h-[62px] flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
                  active
                    ? "font-semibold text-[var(--brand)]"
                    : "font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon
                  className="h-[21px] w-[21px] shrink-0"
                  strokeWidth={active ? 2.15 : 1.7}
                />
                <span className="leading-none">{label}</span>
                {active && (
                  <m.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: "spring", stiffness: 520, damping: 36 }}
                    className="absolute bottom-0 h-[3px] w-8 rounded-t-full bg-[var(--brand)]"
                  />
                )}
              </button>
            );
          })}

          {(() => {
            const isMoreTab =
              tab === "contratos" || tab === "empresa" || tab === "copiloto" || tab === "gestao";
            const active = mobileMoreOpen || isMoreTab;
            return (
              <button
                type="button"
                onClick={() => setMobileMoreOpen((prev) => !prev)}
                aria-expanded={mobileMoreOpen}
                className={`relative flex h-[62px] flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
                  active
                    ? "font-semibold text-[var(--brand)]"
                    : "font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {mobileMoreOpen ? (
                  <X className="h-[21px] w-[21px] shrink-0" strokeWidth={2.15} />
                ) : (
                  <LayoutGrid
                    className="h-[21px] w-[21px] shrink-0"
                    strokeWidth={active ? 2.15 : 1.7}
                  />
                )}
                <span className="leading-none">Mais</span>
                {active && (
                  <m.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: "spring", stiffness: 520, damping: 36 }}
                    className="absolute bottom-0 h-[3px] w-8 rounded-t-full bg-[var(--brand)]"
                  />
                )}
              </button>
            );
          })()}
        </nav>
      </div>

      <OpportunityDetailDrawer
        companyId={company.id}
        match={detailMatch}
        onClose={() => setDetailMatchId(null)}
        onOpenKit={(id) => {
          setSelectedMatchId(id);
          setTab("kit");
        }}
        onRecordOutcome={recordOutcome}
      />

      <AnimatePresence>
        {funnelToast && (
          <m.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="surface-card fixed bottom-20 right-4 z-40 flex max-w-sm flex-col gap-2.5 p-4 shadow-2xl lg:bottom-6 lg:right-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--brand)]">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  Salvo em Em acompanhamento
                </p>
                <p className="mt-0.5 line-clamp-1 text-[12px] text-[var(--ink-secondary)]">
                  {funnelToast.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setFunnelToast(null)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => {
                  setFunnelToast(null);
                  setViewMode("kanban");
                }}
                className="rounded-full bg-[var(--bg)] px-3 py-1.5 font-medium text-[var(--ink)] transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
              >
                Ver no funil
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = funnelToast.matchId;
                  setFunnelToast(null);
                  setExternalProposalDraft(null);
                  setSelectedMatchId(targetId);
                  handleSelectTab("kit");
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--brand)] px-3.5 py-1.5 font-semibold text-white transition-opacity hover:opacity-90"
              >
                Preparar proposta
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      <PlansModal
        open={plansModalOpen}
        currentPlanId={effectivePlan.planId}
        currentPlanName={effectivePlan.planName}
        highlightedPlan={highlightedPlan}
        onClose={() => setPlansModalOpen(false)}
      />
    </>
  );
}
