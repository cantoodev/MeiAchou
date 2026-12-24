"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { formatCnpj } from "@/lib/security/cnpj";
import type { OwnedCompanySummary } from "@/modules/matching/kanban";
import {
  buildProposalDraftText,
  calculateLineItemsBreakdown,
  calculateProposalPricing,
  DEFAULT_PROPOSAL_CHECKLIST,
  type ProposalLineItemInput,
  type ProposalPricingInput,
} from "@/modules/proposta/calculator";
import {
  buildExportableKitDocument,
  buildPrintableProposalHtml,
} from "@/modules/proposta/export";
import { simulateProposalScenarios } from "@/modules/proposta/scenarios";

export interface ProposalMatchOption {
  matchId: string;
  score: number;
  semaforo: "vale" | "avalie" | "ignore";
  status: string;
  numeroControlePncp: string;
  orgaoNome: string;
  municipio: string;
  uf: string;
  objeto: string;
  valorEstimado: number | null;
  dataEncerramento: string | null;
  linkSistemaOrigem: string | null;
}

export interface ExternalProposalDraft {
  source: "buscar" | "mapa";
  numeroControlePncp: string;
  orgaoNome: string;
  municipio: string;
  uf: string;
  objeto: string;
  valorEstimado: number | null;
  linkSistemaOrigem: string | null;
}

interface ProposalKitPanelProps {
  company: OwnedCompanySummary;
  matches: ProposalMatchOption[];
  selectedMatchId: string;
  onSelectMatchId: (matchId: string) => void;
  externalOpportunity?: ExternalProposalDraft | null;
  onClearExternalOpportunity?: () => void;
}

interface LoadedKitResponse {
  kit: {
    id: string;
    checklist: Array<{ id: string; label: string; done: boolean }>;
    pricingInputs: ProposalPricingInput;
    draftText: string | null;
    updatedAt: string;
  } | null;
  pncpItems: Array<{
    id: string;
    itemNumber: number;
    description: string;
    quantity: number;
    unit: string;
    unitValue: number | null;
  }>;
}

interface AiProposalResponse {
  coverLetter?: string;
  technicalSummary?: string;
  declarations?: string[];
  mode?: string;
}

function makeDefaultChecklist(): Array<{ id: string; label: string; done: boolean }> {
  return DEFAULT_PROPOSAL_CHECKLIST.map((item) => ({
    id: item.id,
    label: item.label,
    done: Boolean(item.done),
  }));
}

export function ProposalKitPanel({
  company,
  matches,
  selectedMatchId,
  onSelectMatchId,
  externalOpportunity = null,
  onClearExternalOpportunity,
}: ProposalKitPanelProps) {
  const selectedMatch = useMemo(
    () => (selectedMatchId ? matches.find((m) => m.matchId === selectedMatchId) ?? null : null),
    [matches, selectedMatchId],
  );

  // Agrupa editais no seletor: 1) Funil ativo (interesse/enviada) 2) Relevantes (VALE/AVALIE)
  const { priorityMatches, radarMatches } = useMemo(() => {
    const priority: ProposalMatchOption[] = [];
    const radar: ProposalMatchOption[] = [];
    for (const item of matches) {
      if (item.status === "interested" || item.status === "submitted") {
        priority.push(item);
      } else if (item.semaforo !== "ignore" && item.status !== "ignored") {
        radar.push(item);
      }
    }
    return { priorityMatches: priority, radarMatches: radar };
  }, [matches]);

  // Campos do modo "Simulação livre / Edital avulso" (quando nenhum edital do Radar está selecionado)
  const [customOrgao, setCustomOrgao] = useState("");
  const [customControl, setCustomControl] = useState("");
  const [customObjeto, setCustomObjeto] = useState("");
  const [customReferenceEstimate, setCustomReferenceEstimate] = useState<string>("");

  useEffect(() => {
    if (!externalOpportunity || selectedMatchId) return;
    setCustomOrgao(externalOpportunity.orgaoNome);
    setCustomControl(externalOpportunity.numeroControlePncp);
    setCustomObjeto(externalOpportunity.objeto);
    setCustomReferenceEstimate(
      externalOpportunity.valorEstimado !== null ? String(externalOpportunity.valorEstimado) : "",
    );
    setDraftEditedManually(false);
    setLineItems([]);
  }, [externalOpportunity, selectedMatchId]);

  // Campos da calculadora
  const [directCost, setDirectCost] = useState(5000);
  const [freightCost, setFreightCost] = useState(350);
  const [packagingCost, setPackagingCost] = useState(120);
  const [taxRatePercent, setTaxRatePercent] = useState(6);
  const [paymentTermDays, setPaymentTermDays] = useState(30);
  const [targetMarginPercent, setTargetMarginPercent] = useState(20);
  const [validityDays, setValidityDays] = useState(60);

  // Planilha item a item
  const [lineItems, setLineItems] = useState<ProposalLineItemInput[]>([]);
  const [loadingKit, setLoadingKit] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Checklist e rascunho editável
  const [checklist, setChecklist] = useState(makeDefaultChecklist);
  const [draftText, setDraftText] = useState("");
  const [draftEditedManually, setDraftEditedManually] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [savingKit, setSavingKit] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [kitStatus, setKitStatus] = useState<string | null>(null);

  // Carrega kit salvo e itens reais do PNCP quando o usuário escolhe um edital
  useEffect(() => {
    if (!selectedMatchId) {
      setLineItems([]);
      setSavedNotice(null);
      setChecklist(makeDefaultChecklist());
      setDraftEditedManually(false);
      return;
    }

    let active = true;
    async function loadSavedKit() {
      setLoadingKit(true);
      setKitStatus(null);
      setSavedNotice(null);
      try {
        const qs = new URLSearchParams({
          companyId: company.id,
          matchId: selectedMatchId,
        });
        const res = await fetch(`/api/app/proposta?${qs.toString()}`);
        if (!res.ok || !active) return;
        const data = (await res.json()) as LoadedKitResponse;
        if (!active) return;

        if (data.kit) {
          const inp = data.kit.pricingInputs;
          setDirectCost(inp.directCost ?? 5000);
          setFreightCost(inp.freightCost ?? 0);
          setPackagingCost(inp.packagingCost ?? 0);
          setTaxRatePercent(inp.taxRatePercent ?? 6);
          setPaymentTermDays(inp.paymentTermDays ?? 30);
          setTargetMarginPercent(inp.targetMarginPercent ?? 20);
          if (Array.isArray(data.kit.checklist) && data.kit.checklist.length > 0) {
            setChecklist(data.kit.checklist);
          } else {
            setChecklist(makeDefaultChecklist());
          }
          if (Array.isArray(inp.lineItems) && inp.lineItems.length > 0) {
            setLineItems(inp.lineItems);
          } else if (data.pncpItems.length > 0) {
            setLineItems(
              data.pncpItems.map((it) => ({
                id: it.id,
                itemNumber: it.itemNumber,
                description: it.description,
                quantity: it.quantity > 0 ? it.quantity : 1,
                unit: it.unit || "UN",
                unitDirectCost: it.unitValue !== null ? Math.round(it.unitValue * 0.7 * 100) / 100 : 0,
              })),
            );
          } else {
            setLineItems([]);
          }
          if (data.kit.draftText) {
            setDraftText(data.kit.draftText);
            setDraftEditedManually(true);
          } else {
            setDraftEditedManually(false);
          }
          setSavedNotice(
            `Kit restaurado (salvo em ${new Date(data.kit.updatedAt).toLocaleDateString("pt-BR")}).`,
          );
        } else {
          setChecklist(makeDefaultChecklist());
          setDraftEditedManually(false);
          if (data.pncpItems.length > 0) {
            setLineItems(
              data.pncpItems.map((it) => ({
                id: it.id,
                itemNumber: it.itemNumber,
                description: it.description,
                quantity: it.quantity > 0 ? it.quantity : 1,
                unit: it.unit || "UN",
                unitDirectCost: it.unitValue !== null ? Math.round(it.unitValue * 0.7 * 100) / 100 : 0,
              })),
            );
          } else {
            setLineItems([]);
          }
        }
      } catch {
        // Silencioso: mantém valores padrão para o usuário continuar
      } finally {
        if (active) setLoadingKit(false);
      }
    }

    loadSavedKit();
    return () => {
      active = false;
    };
  }, [company.id, selectedMatchId]);

  // Se houver itens com custo > 0, o custo direto da calculadora acompanha a soma dos itens
  const itemsDirectCostSum = useMemo(
    () =>
      Math.round(
        lineItems.reduce((acc, item) => acc + item.quantity * item.unitDirectCost, 0) * 100,
      ) / 100,
    [lineItems],
  );
  const effectiveDirectCost =
    lineItems.length > 0 && itemsDirectCostSum > 0 ? itemsDirectCostSum : directCost;

  const parsedCustomEstimate = useMemo(() => {
    const num = Number(customReferenceEstimate.replace(",", "."));
    return Number.isFinite(num) && num > 0 ? num : null;
  }, [customReferenceEstimate]);

  const activeReferenceEstimate = selectedMatch
    ? selectedMatch.valorEstimado
    : parsedCustomEstimate;

  const pricing = useMemo(() => {
    try {
      return calculateProposalPricing({
        directCost: effectiveDirectCost,
        freightCost,
        packagingCost,
        taxRatePercent,
        paymentTermDays,
        monthlyCapitalCostPercent: 1.5,
        targetMarginPercent,
        referenceEstimate: activeReferenceEstimate,
      });
    } catch {
      return null;
    }
  }, [
    effectiveDirectCost,
    freightCost,
    packagingCost,
    taxRatePercent,
    paymentTermDays,
    targetMarginPercent,
    activeReferenceEstimate,
  ]);

  const scenarios = useMemo(() => {
    try {
      return simulateProposalScenarios({
        directCost: effectiveDirectCost,
        freightCost,
        packagingCost,
        taxRatePercent,
        paymentTermDays,
        monthlyCapitalCostPercent: 1.5,
        targetMarginPercent,
        referenceEstimate: activeReferenceEstimate,
      });
    } catch {
      return [];
    }
  }, [
    effectiveDirectCost,
    freightCost,
    packagingCost,
    taxRatePercent,
    paymentTermDays,
    targetMarginPercent,
    activeReferenceEstimate,
  ]);

  const pricedItems = useMemo(
    () =>
      pricing && lineItems.length > 0
        ? calculateLineItemsBreakdown(lineItems, pricing.suggestedPrice)
        : [],
    [lineItems, pricing],
  );

  const activeOrgao = selectedMatch ? selectedMatch.orgaoNome : customOrgao.trim();
  const activeControl = selectedMatch ? selectedMatch.numeroControlePncp : customControl.trim();
  const activeObjeto = selectedMatch ? selectedMatch.objeto : customObjeto.trim();

  // Atualiza rascunho automático enquanto o usuário não tiver editado manualmente
  const autoDraftText = useMemo(() => {
    if (!pricing) return "";
    return buildProposalDraftText({
      companyName: company.razaoSocial,
      companyCnpjFormatted: formatCnpj(company.cnpj),
      opportunityControl: activeControl,
      orgaoNome: activeOrgao,
      objeto: activeObjeto,
      suggestedPrice: pricing.suggestedPrice,
      validityDays,
      pricedItems,
    });
  }, [
    company.cnpj,
    company.razaoSocial,
    activeControl,
    activeOrgao,
    activeObjeto,
    pricing,
    validityDays,
    pricedItems,
  ]);

  useEffect(() => {
    if (!draftEditedManually) {
      setDraftText(autoDraftText);
    }
  }, [autoDraftText, draftEditedManually]);

  function addManualItem() {
    const nextNum =
      lineItems.reduce((acc, it) => Math.max(acc, it.itemNumber ?? 0), 0) + 1;
    setLineItems((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}-${nextNum}`,
        itemNumber: nextNum,
        description: `Item ${nextNum}`,
        quantity: 1,
        unit: "UN",
        unitDirectCost: 0,
      },
    ]);
  }

  function updateLineItem(id: string, patch: Partial<ProposalLineItemInput>) {
    setLineItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function removeLineItem(id: string) {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleSaveKit() {
    if (!selectedMatch) return;
    setSavingKit(true);
    setKitStatus(null);
    try {
      const res = await fetch("/api/app/proposta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: company.id,
          matchId: selectedMatch.matchId,
          checklist,
          pricingInputs: {
            directCost: effectiveDirectCost,
            freightCost,
            packagingCost,
            taxRatePercent,
            paymentTermDays,
            monthlyCapitalCostPercent: 1.5,
            targetMarginPercent,
            referenceEstimate: selectedMatch.valorEstimado,
            lineItems: lineItems.length > 0 ? lineItems : undefined,
          },
          draftText,
        }),
      });
      setKitStatus(
        res.ok
          ? "Kit salvo no banco com sucesso."
          : "Não foi possível salvar o kit agora.",
      );
    } catch {
      setKitStatus("Erro de conexão ao salvar o kit.");
    } finally {
      setSavingKit(false);
    }
  }

  async function handleGenerateWithAi() {
    if (!selectedMatch || !pricing) return;
    setGeneratingAi(true);
    setKitStatus(null);
    try {
      const res = await fetch("/api/app/ia/proposta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: company.id,
          matchId: selectedMatch.matchId,
          suggestedPrice: pricing.suggestedPrice,
          paymentTermDays,
          validityDays,
        }),
      });
      if (!res.ok) {
        setKitStatus("Não foi possível redigir com IA agora.");
        return;
      }
      const data = (await res.json()) as AiProposalResponse;
      const assembled = [
        data.coverLetter?.trim(),
        data.technicalSummary ? `\nESCOPO TÉCNICO:\n${data.technicalSummary.trim()}` : "",
        data.declarations && data.declarations.length > 0
          ? `\nDECLARAÇÕES:\n${data.declarations.map((d) => `- ${d}`).join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      if (assembled) {
        setDraftText(assembled);
        setDraftEditedManually(true);
        setKitStatus("Rascunho refinado com IA — revise antes de exportar.");
      }
    } catch {
      setKitStatus("Erro de conexão ao chamar o gerador de proposta.");
    } finally {
      setGeneratingAi(false);
    }
  }

  function handleCopyDraft() {
    if (!draftText) return;
    navigator.clipboard?.writeText(draftText);
    setCopiedDraft(true);
    window.setTimeout(() => setCopiedDraft(false), 1800);
  }

  function handleExportTxt() {
    if (!pricing || !draftText) return;
    const text = buildExportableKitDocument({
      companyName: company.razaoSocial,
      companyCnpjFormatted: formatCnpj(company.cnpj),
      companyLocation: `${company.municipio}/${company.uf}`,
      opportunityControl: activeControl,
      orgaoNome: activeOrgao,
      objeto: activeObjeto,
      officialPortalUrl: selectedMatch?.linkSistemaOrigem ?? externalOpportunity?.linkSistemaOrigem ?? null,
      pricingInputs: {
        directCost: effectiveDirectCost,
        freightCost,
        packagingCost,
        taxRatePercent,
        paymentTermDays,
        monthlyCapitalCostPercent: 1.5,
        targetMarginPercent,
        referenceEstimate: activeReferenceEstimate,
      },
      pricingResult: pricing,
      pricedItems,
      checklist,
      draftText,
      validityDays,
    });
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeControl = (activeControl || "simulacao-avulsa").replace(/[^a-zA-Z0-9_-]/g, "-");
    a.href = url;
    a.download = `kit-proposta-${safeControl}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleOpenPrintablePdf() {
    if (!pricing || !draftText) return;
    const html = buildPrintableProposalHtml({
      companyName: company.razaoSocial,
      companyCnpjFormatted: formatCnpj(company.cnpj),
      companyLocation: `${company.municipio}/${company.uf}`,
      opportunityControl: activeControl,
      orgaoNome: activeOrgao,
      objeto: activeObjeto,
      officialPortalUrl: selectedMatch?.linkSistemaOrigem ?? externalOpportunity?.linkSistemaOrigem ?? null,
      pricingInputs: {
        directCost: effectiveDirectCost,
        freightCost,
        packagingCost,
        taxRatePercent,
        paymentTermDays,
        monthlyCapitalCostPercent: 1.5,
        targetMarginPercent,
        referenceEstimate: activeReferenceEstimate,
      },
      pricingResult: pricing,
      pricedItems,
      checklist,
      draftText,
      validityDays,
    });
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (!win) {
      // Fallback caso o navegador bloqueie pop-up: baixa o HTML A4 pronto para abrir/imprimir
      const a = document.createElement("a");
      a.href = url;
      a.download = `proposta-timbrada-${(activeControl || "avulsa").replace(/[^a-zA-Z0-9_-]/g, "-")}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <div className="space-y-5">
      {/* Barra superior: seletor explícito de licitação ou modo simulação livre */}
      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-[19px] text-[var(--ink)]">
              Licitação da proposta
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
              Escolha um edital do seu Radar ou use o modo avulso para simular qualquer compra.
            </p>
          </div>
          {(selectedMatch?.linkSistemaOrigem ?? externalOpportunity?.linkSistemaOrigem) && (
            <a
              href={(selectedMatch?.linkSistemaOrigem ?? externalOpportunity?.linkSistemaOrigem) ?? "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-semibold text-[var(--brand)] hover:underline"
            >
              Abrir edital no portal oficial
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            aria-label="Selecionar licitação para a proposta"
            value={selectedMatch ? selectedMatch.matchId : externalOpportunity ? "__external__" : ""}
            onChange={(e) => {
              const val = e.target.value;
              if (val === "__external__") return;
              onClearExternalOpportunity?.();
              onSelectMatchId(val);
            }}
            className="input-field h-10 w-full flex-1 px-3.5 text-[13.5px] font-medium"
          >
            <option value="">Simulação livre / Edital avulso (sem vincular ao Radar)</option>
            {!selectedMatch && externalOpportunity && (
              <option value="__external__">
                [{externalOpportunity.source === "mapa" ? "Mapa" : "Busca"} ·{" "}
                {externalOpportunity.municipio}/{externalOpportunity.uf}]{" "}
                {externalOpportunity.orgaoNome} — {externalOpportunity.objeto.slice(0, 68)}
              </option>
            )}
            {selectedMatch &&
              !priorityMatches.some((m) => m.matchId === selectedMatch.matchId) &&
              !radarMatches.some((m) => m.matchId === selectedMatch.matchId) && (
                <option value={selectedMatch.matchId}>
                  [{selectedMatch.municipio}/{selectedMatch.uf}] {selectedMatch.orgaoNome} —{" "}
                  {selectedMatch.objeto.slice(0, 72)}
                </option>
              )}
            {priorityMatches.length > 0 && (
              <optgroup label="Seu funil (Interesse / Proposta enviada)">
                {priorityMatches.map((m) => (
                  <option key={m.matchId} value={m.matchId}>
                    [{m.municipio}/{m.uf}] {m.orgaoNome} — {m.objeto.slice(0, 72)}
                  </option>
                ))}
              </optgroup>
            )}
            {radarMatches.length > 0 && (
              <optgroup label="Oportunidades do Radar (VALE / AVALIE)">
                {radarMatches.map((m) => (
                  <option key={m.matchId} value={m.matchId}>
                    [{m.semaforo.toUpperCase()} · {m.municipio}/{m.uf}] {m.orgaoNome} —{" "}
                    {m.objeto.slice(0, 68)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>

          {loadingKit && (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] text-[var(--ink-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--brand)]" />
              Carregando edital...
            </span>
          )}
        </div>

        {savedNotice && (
          <p className="mt-2.5 text-[12px] font-medium text-[var(--brand)]">{savedNotice}</p>
        )}

        {/* Banner discreto quando o edital veio do Buscar ou do Mapa */}
        {!selectedMatch && externalOpportunity && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[var(--brand-soft)] px-3.5 py-2.5 text-[12.5px]">
            <div className="min-w-0">
              <span className="font-semibold text-[var(--brand)]">
                Importado {externalOpportunity.source === "mapa" ? "do Mapa" : "da Busca Livre"} ·{" "}
                {externalOpportunity.municipio}/{externalOpportunity.uf}
              </span>
              <span className="ml-2 text-[var(--ink-secondary)]">
                ({externalOpportunity.numeroControlePncp})
              </span>
            </div>
            {onClearExternalOpportunity && (
              <button
                type="button"
                onClick={() => {
                  onClearExternalOpportunity();
                  setCustomOrgao("");
                  setCustomControl("");
                  setCustomObjeto("");
                  setCustomReferenceEstimate("");
                }}
                className="text-[12px] font-semibold text-[var(--brand)] hover:underline"
              >
                Limpar
              </button>
            )}
          </div>
        )}

        {/* Campos editáveis quando estiver no modo avulso */}
        {!selectedMatch && (
          <div className="mt-4 grid gap-3 border-t border-[var(--hairline)] pt-4 sm:grid-cols-3">
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Órgão (opcional)</span>
              <input
                type="text"
                placeholder="Ex.: Prefeitura Municipal..."
                value={customOrgao}
                onChange={(e) => setCustomOrgao(e.target.value)}
                className="input-field mt-1 h-9 w-full px-3 text-[13px]"
              />
            </label>
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Nº do edital / PNCP (opcional)</span>
              <input
                type="text"
                placeholder="Ex.: Pregão 12/2026"
                value={customControl}
                onChange={(e) => setCustomControl(e.target.value)}
                className="input-field font-mono-num mt-1 h-9 w-full px-3 text-[13px]"
              />
            </label>
            <label className="block text-[12.5px]">
              <span className="text-[var(--ink-secondary)]">Valor estimado do órgão (R$)</span>
              <input
                type="number"
                min={0}
                step="100"
                placeholder="Opcional"
                value={customReferenceEstimate}
                onChange={(e) => setCustomReferenceEstimate(e.target.value)}
                className="input-field font-mono-num mt-1 h-9 w-full px-3 text-[13px]"
              />
            </label>
            <label className="block text-[12.5px] sm:col-span-3">
              <span className="text-[var(--ink-secondary)]">Objeto da contratação (opcional)</span>
              <input
                type="text"
                placeholder="Descreva resumidamente o serviço ou material cotado..."
                value={customObjeto}
                onChange={(e) => setCustomObjeto(e.target.value)}
                className="input-field mt-1 h-9 w-full px-3 text-[13px]"
              />
            </label>
          </div>
        )}

        {selectedMatch && (
          <div className="mt-3.5 rounded-[14px] bg-[var(--bg)] p-3.5 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--ink)]">{selectedMatch.orgaoNome}</span>
              <span className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                {selectedMatch.municipio}/{selectedMatch.uf} · {selectedMatch.numeroControlePncp}
              </span>
            </div>
            <p className="mt-1 leading-relaxed text-[var(--ink-secondary)]">
              {selectedMatch.objeto}
            </p>
          </div>
        )}
      </div>

      {/* Planilha item a item (puxada do PNCP ou preenchida manualmente) */}
      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[17px] text-[var(--ink)]">
              Planilha item a item{" "}
              <span className="font-sans text-[12.5px] font-normal text-[var(--ink-muted)]">
                (opcional — rateia impostos, frete e margem automaticamente)
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={addManualItem}
            className="btn-secondary h-8 px-3.5 text-[12px]"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar item
          </button>
        </div>

        {lineItems.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--hairline)] text-left text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Descrição do item</th>
                  <th className="w-20 py-2 pr-2">Qtd</th>
                  <th className="w-20 py-2 pr-2">Unid.</th>
                  <th className="w-32 py-2 pr-2">Custo unit. (R$)</th>
                  <th className="w-32 py-2 pr-2 text-right">Venda unit.</th>
                  <th className="w-32 py-2 pr-2 text-right">Subtotal</th>
                  <th className="w-9 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {lineItems.map((item, idx) => {
                  const priced = pricedItems[idx];
                  return (
                    <tr key={item.id}>
                      <td className="font-mono-num py-2 pr-2 text-[var(--ink-muted)]">
                        {item.itemNumber ?? idx + 1}
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(item.id, { description: e.target.value })
                          }
                          className="input-field h-8 w-full px-2.5 text-[12.5px]"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={0.01}
                          step="1"
                          value={item.quantity}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              quantity: Math.max(0.01, Number(e.target.value) || 1),
                            })
                          }
                          className="input-field font-mono-num h-8 w-full px-2 text-[12.5px]"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) => updateLineItem(item.id, { unit: e.target.value })}
                          className="input-field h-8 w-full px-2 text-[12.5px]"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          min={0}
                          step="10"
                          value={item.unitDirectCost}
                          onChange={(e) =>
                            updateLineItem(item.id, {
                              unitDirectCost: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="input-field font-mono-num h-8 w-full px-2 text-[12.5px]"
                        />
                      </td>
                      <td className="font-mono-num py-2 pr-2 text-right font-semibold text-[var(--brand)]">
                        {priced
                          ? priced.suggestedUnitPrice.toLocaleString("pt-BR", {
                              style: "currency",
                              currency: "BRL",
                            })
                          : "—"}
                      </td>
                      <td className="font-mono-num py-2 pr-2 text-right font-semibold text-[var(--ink)]">
                        {priced
                          ? priced.suggestedTotalPrice.toLocaleString("pt-BR", {
                              style: "currency",
                              currency: "BRL",
                            })
                          : "—"}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeLineItem(item.id)}
                          aria-label="Remover item"
                          className="rounded-full p-1 text-[var(--ink-muted)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-[12.5px] text-[var(--ink-muted)]">
            Sem itens detalhados — a calculadora está operando no modo de valor global. Clique em
            “Adicionar item” se quiser abrir a proposta por linha.
          </p>
        )}
      </div>

      {/* Grid principal: Calculadora + Checklist e Rascunho editável */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card p-6 sm:p-7">
          <h3 className="font-display text-[19px] text-[var(--ink)]">
            Calculadora de preço completa
          </h3>
          <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
            {lineItems.length > 0 && itemsDirectCostSum > 0
              ? "Custo direto sincronizado com a soma da planilha de itens acima."
              : "Simule o preço com todos os custos antes de enviar no portal oficial."}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-4 text-[13px]">
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Custo direto (R$)</span>
              <input
                type="number"
                min={0}
                step="50"
                disabled={lineItems.length > 0 && itemsDirectCostSum > 0}
                value={effectiveDirectCost}
                onChange={(e) => setDirectCost(Number(e.target.value) || 0)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px] disabled:opacity-70"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Frete / deslocamento (R$)</span>
              <input
                type="number"
                min={0}
                step="20"
                value={freightCost}
                onChange={(e) => setFreightCost(Number(e.target.value) || 0)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Embalagem / insumos (R$)</span>
              <input
                type="number"
                min={0}
                step="10"
                value={packagingCost}
                onChange={(e) => setPackagingCost(Number(e.target.value) || 0)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Imposto / DAS (%)</span>
              <input
                type="number"
                min={0}
                max={40}
                step="0.5"
                value={taxRatePercent}
                onChange={(e) => setTaxRatePercent(Number(e.target.value) || 0)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Prazo recebimento (dias)</span>
              <input
                type="number"
                min={0}
                max={180}
                value={paymentTermDays}
                onChange={(e) => setPaymentTermDays(Number(e.target.value) || 0)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Margem alvo (%)</span>
              <input
                type="number"
                min={0}
                max={60}
                value={targetMarginPercent}
                onChange={(e) => setTargetMarginPercent(Number(e.target.value) || 0)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px]"
              />
            </label>
          </div>

          {pricing && (
            <div className="font-mono-num mt-6 space-y-2.5 rounded-[16px] bg-[var(--bg)] p-5 text-[14px]">
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">Preço mínimo (empate)</span>
                <span className="text-[var(--ink)]">
                  {pricing.minimumBreakEvenPrice.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>
              <div className="flex justify-between text-[17px] font-semibold text-[var(--brand)]">
                <span>Preço sugerido</span>
                <span>
                  {pricing.suggestedPrice.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>
              <div className="flex justify-between text-[12.5px] text-[var(--ink-muted)]">
                <span>Lucro líquido estimado ({pricing.effectiveMarginPercent}%)</span>
                <span>
                  {pricing.netProfit.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                </span>
              </div>
              {pricing.warnings.map((warn, i) => (
                <p key={i} className="pt-1 text-[12.5px] text-[var(--warn)]">
                  • {warn}
                </p>
              ))}
            </div>
          )}

          {scenarios.length > 0 && (
            <div className="mt-5">
              <p className="text-[12.5px] font-semibold text-[var(--ink)]">
                Simulador de cenários (clique para aplicar)
              </p>
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                {scenarios.map((sc) => {
                  const isCurrent = Math.abs(sc.targetMarginPercent - targetMarginPercent) < 0.2;
                  return (
                    <button
                      key={sc.key}
                      type="button"
                      onClick={() => setTargetMarginPercent(sc.targetMarginPercent)}
                      className={`rounded-[14px] p-3.5 text-left transition-all ${
                        isCurrent
                          ? "bg-[var(--brand-soft)] ring-1 ring-[var(--brand)]"
                          : "bg-[var(--bg)] hover:bg-[var(--surface-elevated)]"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-semibold text-[var(--ink)]">{sc.label}</span>
                        <span className="font-mono-num text-[var(--brand)]">
                          {sc.targetMarginPercent}%
                        </span>
                      </div>
                      <p className="font-mono-num mt-1.5 text-[14.5px] font-semibold text-[var(--ink)]">
                        {sc.result.suggestedPrice.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </p>
                      <p className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        Lucro{" "}
                        {sc.result.netProfit.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="surface-card p-6 sm:p-7">
            <h3 className="font-display text-[19px] text-[var(--ink)]">
              Checklist antes de enviar no portal oficial
            </h3>
            <div className="mt-4 space-y-3 text-[14px]">
              {checklist.map((item) => (
                <label key={item.id} className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={(e) =>
                      setChecklist((prev) =>
                        prev.map((c) =>
                          c.id === item.id ? { ...c, done: e.target.checked } : c,
                        ),
                      )
                    }
                    className="mt-1 h-4 w-4 accent-[var(--brand)]"
                  />
                  <span className="text-[var(--ink-secondary)]">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="surface-card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--brand)]" />
                <h3 className="font-display text-[19px] text-[var(--ink)]">
                  Rascunho da proposta
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[12.5px] font-semibold">
                {selectedMatch && (
                  <button
                    type="button"
                    disabled={generatingAi}
                    onClick={handleGenerateWithAi}
                    className="inline-flex items-center gap-1 text-[var(--brand)] hover:underline disabled:opacity-60"
                  >
                    {generatingAi ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Bot className="h-3.5 w-3.5" />
                    )}
                    {generatingAi ? "Redigindo..." : "Redigir com IA"}
                  </button>
                )}
                {draftEditedManually && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftEditedManually(false);
                      setDraftText(autoDraftText);
                    }}
                    className="inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    title="Voltar para o rascunho automático da calculadora"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurar
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyDraft}
                  className="inline-flex items-center gap-1 text-[var(--brand)] hover:underline"
                >
                  {copiedDraft ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3 text-[12px] text-[var(--ink-muted)]">
              <label className="inline-flex items-center gap-1.5">
                <span>Validade (dias):</span>
                <input
                  type="number"
                  min={15}
                  max={180}
                  value={validityDays}
                  onChange={(e) => setValidityDays(Math.max(15, Number(e.target.value) || 60))}
                  className="input-field font-mono-num h-7 w-16 px-2 text-[12px]"
                />
              </label>
            </div>

            <textarea
              aria-label="Texto editável da proposta comercial"
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                setDraftEditedManually(true);
              }}
              rows={10}
              className="input-field mt-3 w-full resize-y rounded-[14px] p-3.5 font-mono text-[12px] leading-relaxed"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-[12px] text-[var(--ink-muted)]">{kitStatus ?? ""}</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenPrintablePdf}
                  disabled={!pricing}
                  className="btn-secondary h-9 px-3.5 text-[12.5px]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  PDF timbrado
                </button>
                <button
                  type="button"
                  onClick={handleExportTxt}
                  disabled={!pricing}
                  className="btn-secondary h-9 px-3.5 text-[12.5px]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Kit (.txt)
                </button>
                {selectedMatch && (
                  <button
                    type="button"
                    onClick={handleSaveKit}
                    disabled={savingKit}
                    className="btn-primary h-9 px-4 text-[13px]"
                  >
                    {savingKit ? "Salvando..." : "Salvar kit"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
