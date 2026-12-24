"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { formatCnpj } from "@/lib/security/cnpj";
import type {
  BrasilApiEnrichment,
  Readiness360Result,
} from "@/modules/fornecedor/profile360";

interface Supplier360Response {
  company: {
    id: string;
    cnpj: string;
    razaoSocial: string;
    nomeFantasia: string | null;
    municipio: string;
    uf: string;
    porte: string;
    situacaoCadastral: string;
    source: string;
  };
  enrichment: BrasilApiEnrichment | null;
  cnaes: Array<{
    code: string;
    description: string;
    isPrimary: boolean;
  }>;
  documentsSummary: {
    valid: number;
    total: number;
  };
  historySummary: {
    totalMatches: number;
    submitted: number;
    won: number;
    activeContracts: number;
  };
  sanctions: {
    mode: "live_api" | "manual_link";
    ceisCount: number | null;
    cnepCount: number | null;
    checkedAt: string | null;
    note: string;
    officialLinks: {
      ceis: string;
      cnep: string;
      tcuConsolidada: string;
    };
  };
  readiness: Readiness360Result;
}

interface Supplier360PanelProps {
  companyId: string;
  onOpenDocuments?: () => void;
  onOpenContracts?: () => void;
}

function formatCurrency(value: number | null): string {
  if (value === null) return "Não informado";
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 2,
  });
}

function formatDateIsoBr(raw: string | null): string {
  if (!raw) return "Não informado";
  const normalized = raw.length === 10 ? `${raw}T12:00:00Z` : raw;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString("pt-BR");
}

export function Supplier360Panel({
  companyId,
  onOpenDocuments,
  onOpenContracts,
}: Supplier360PanelProps) {
  const [data, setData] = useState<Supplier360Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(
          `/api/app/fornecedor-360?companyId=${encodeURIComponent(companyId)}`,
        );
        if (!res.ok) {
          throw new Error("Não foi possível carregar o Perfil Fornecedor 360°.");
        }
        const payload: Supplier360Response = await res.json();
        if (!cancelled) setData(payload);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Erro ao carregar perfil 360°.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  if (loading) {
    return (
      <div className="surface-card flex items-center justify-center gap-2.5 py-20 text-[14px] text-[var(--ink-muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
        Consolidando Perfil Fornecedor 360° (Receita, Simples, Certidões e Sanções)...
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="surface-card p-6 text-[13.5px] text-[var(--danger)]">
        {errorMsg ?? "Dados indisponíveis no momento."}
      </div>
    );
  }

  const levelBadge =
    data.readiness.level === "pronto"
      ? {
          label: "Pronto para disputar",
          className: "bg-[var(--brand-soft)] text-[var(--brand)]",
        }
      : data.readiness.level === "avancado"
        ? {
            label: "Prontidão avançada",
            className: "bg-[var(--warn-soft)] text-[var(--warn)]",
          }
        : {
            label: "Em preparação",
            className: "bg-[var(--bg)] text-[var(--ink-secondary)]",
          };

  const totalSanctions =
    data.sanctions.mode === "live_api"
      ? (data.sanctions.ceisCount ?? 0) + (data.sanctions.cnepCount ?? 0)
      : null;

  return (
    <div className="space-y-4">
      {/* Cabeçalho 360° */}
      <div className="surface-card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--brand)]">
              <Building2 className="h-3.5 w-3.5" />
              Perfil Fornecedor 360°
            </div>
            <h2 className="font-display mt-1 text-[22px] text-[var(--ink)]">
              {data.company.razaoSocial}
            </h2>
            <p className="font-mono-num mt-0.5 text-[13px] text-[var(--ink-muted)]">
              {formatCnpj(data.company.cnpj)} · {data.company.municipio}/{data.company.uf}
              {data.company.nomeFantasia ? ` · ${data.company.nomeFantasia}` : ""}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
              <span className="rounded-full bg-[var(--bg)] px-3 py-1 font-semibold text-[var(--ink)]">
                Porte: {data.company.porte}
              </span>
              <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 font-semibold text-[var(--brand)]">
                {data.enrichment?.regimeTributarioLabel ??
                  (data.company.porte === "MEI"
                    ? "MEI (SIMEI / Simples Nacional)"
                    : "Regime tributário sob consulta")}
              </span>
              <span className={`rounded-full px-3 py-1 font-semibold ${levelBadge.className}`}>
                {levelBadge.label}
              </span>
            </div>
          </div>

          <div className="rounded-[18px] bg-[var(--bg)] px-5 py-3.5 text-left sm:text-right">
            <p className="text-[11.5px] text-[var(--ink-muted)]">Índice de Prontidão 360°</p>
            <p className="font-display font-mono-num mt-0.5 text-[30px] leading-none text-[var(--brand)]">
              {data.readiness.totalScore}
              <span className="text-[14px] text-[var(--ink-muted)]">/100</span>
            </p>
          </div>
        </div>

        {/* 4 pilares determinísticos */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.readiness.pillars.map((pillar) => {
            const pct = Math.round((pillar.score / pillar.maxScore) * 100);
            return (
              <div key={pillar.key} className="rounded-[16px] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[var(--ink)]">{pillar.label}</span>
                  <span className="font-mono-num text-[var(--brand)]">
                    {pillar.score}/{pillar.maxScore}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                  <div
                    className="h-full rounded-full bg-[var(--brand)]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11.5px] text-[var(--ink-muted)]">{pillar.summary}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Grid principal: Ficha cadastral + Sanções/Integridade */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Ficha Cadastral & Regime Tributário */}
        <div className="surface-card p-6">
          <h3 className="font-display text-[17px] text-[var(--ink)]">
            Dados cadastrais e regime tributário
          </h3>
          <dl className="mt-4 divide-y divide-[var(--hairline)] text-[13px]">
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-[var(--ink-muted)]">Situação cadastral</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {data.company.situacaoCadastral}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-[var(--ink-muted)]">Simples Nacional</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {data.enrichment?.opcaoPeloSimples === true
                  ? `Sim${data.enrichment.dataOpcaoSimples ? ` (desde ${formatDateIsoBr(data.enrichment.dataOpcaoSimples)})` : ""}`
                  : data.enrichment?.opcaoPeloSimples === false
                    ? "Não optante"
                    : "Não informado"}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-[var(--ink-muted)]">Enquadramento MEI</dt>
              <dd className="font-semibold text-[var(--ink)]">
                {data.enrichment?.opcaoPeloMei === true || data.company.porte === "MEI"
                  ? "Sim (MEI)"
                  : data.enrichment?.opcaoPeloMei === false
                    ? "Não"
                    : "Não informado"}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-[var(--ink-muted)]">Natureza jurídica</dt>
              <dd className="text-right font-semibold text-[var(--ink)]">
                {data.enrichment?.naturezaJuridica ?? "Não informado"}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-[var(--ink-muted)]">Início de atividade</dt>
              <dd className="font-mono-num font-semibold text-[var(--ink)]">
                {formatDateIsoBr(data.enrichment?.dataInicioAtividade ?? null)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-[var(--ink-muted)]">Capital social</dt>
              <dd className="font-mono-num font-semibold text-[var(--ink)]">
                {formatCurrency(data.enrichment?.capitalSocial ?? null)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-[var(--ink-muted)]">Sócios / QSA registrados</dt>
              <dd className="font-mono-num font-semibold text-[var(--ink)]">
                {data.enrichment ? data.enrichment.qsaCount : "—"}
              </dd>
            </div>
          </dl>
        </div>

        {/* Integridade & Sanções (CEIS / CNEP / TCU) */}
        <div className="flex flex-col gap-4">
          <div className="surface-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display inline-flex items-center gap-2 text-[17px] text-[var(--ink)]">
                <ShieldCheck className="h-4 w-4 text-[var(--brand)]" />
                Sanções públicas (CEIS / CNEP)
              </h3>
              {totalSanctions !== null && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                    totalSanctions === 0
                      ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "bg-[var(--danger-soft)] text-[var(--danger)]"
                  }`}
                >
                  {totalSanctions === 0
                    ? "0 apontamentos"
                    : `${totalSanctions} apontamento(s)`}
                </span>
              )}
            </div>

            <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
              {data.sanctions.note}
            </p>

            {data.sanctions.mode === "live_api" && (
              <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                <div className="rounded-[14px] bg-[var(--bg)] p-3">
                  <p className="text-[11px] text-[var(--ink-muted)]">CEIS (Inidôneas)</p>
                  <p className="font-mono-num mt-0.5 text-[18px] font-semibold text-[var(--ink)]">
                    {data.sanctions.ceisCount ?? 0}
                  </p>
                </div>
                <div className="rounded-[14px] bg-[var(--bg)] p-3">
                  <p className="text-[11px] text-[var(--ink-muted)]">CNEP (Punidas)</p>
                  <p className="font-mono-num mt-0.5 text-[18px] font-semibold text-[var(--ink)]">
                    {data.sanctions.cnepCount ?? 0}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={data.sanctions.officialLinks.tcuConsolidada}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary h-9 px-3.5 text-[12.5px]"
              >
                Certidão Consolidada TCU
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={data.sanctions.officialLinks.ceis}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary h-9 px-3.5 text-[12.5px]"
              >
                Consultar CEIS
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={data.sanctions.officialLinks.cnep}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary h-9 px-3.5 text-[12.5px]"
              >
                Consultar CNEP
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Próximas ações recomendadas */}
          <div className="surface-card flex-1 p-6">
            <h3 className="font-display text-[17px] text-[var(--ink)]">
              Próximos passos para elevar prontidão
            </h3>
            {data.readiness.nextActions.length === 0 ? (
              <div className="mt-3 flex items-center gap-2 text-[13px] text-[var(--brand)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Perfil completo e certidões em dia para disputar com segurança.
              </div>
            ) : (
              <ul className="mt-3 space-y-2 text-[13px] text-[var(--ink-secondary)]">
                {data.readiness.nextActions.map((action) => (
                  <li key={action} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warn)]" />
                    <span>{action}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex flex-wrap gap-2.5">
              {onOpenDocuments && (
                <button
                  type="button"
                  onClick={onOpenDocuments}
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--brand)] hover:underline"
                >
                  Ir para Certidões
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
              {onOpenContracts && (
                <button
                  type="button"
                  onClick={onOpenContracts}
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--brand)] hover:underline"
                >
                  Ir para Contratos
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* CNAEs vinculados */}
      <div className="surface-card p-6">
        <h3 className="font-display text-[17px] text-[var(--ink)]">
          CNAEs vinculados ao radar ({data.cnaes.length})
        </h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {data.cnaes.map((cnae) => (
            <div
              key={cnae.code}
              className="flex items-start gap-2.5 rounded-[14px] bg-[var(--bg)] p-3 text-[12.5px]"
            >
              <span className="font-mono-num shrink-0 rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--ink)]">
                {cnae.code}
              </span>
              <div className="min-w-0">
                <p className="text-[var(--ink)]">{cnae.description}</p>
                {cnae.isPrimary && (
                  <span className="text-[11px] font-semibold text-[var(--brand)]">
                    CNAE principal
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
