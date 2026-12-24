import { z } from "zod";
import { sanitizePlainText } from "@/lib/security/sanitize";

const rawArpItemSchema = z.object({
  numeroControlePNCPAta: z.string().min(3).max(140),
  numeroControlePNCPCompra: z.string().nullable().optional(),
  numeroAtaRegistroPreco: z.string().nullable().optional(),
  anoAta: z.number().int().nullable().optional(),
  objetoContratacao: z.string().nullable().optional(),
  cancelado: z.boolean().nullable().optional(),
  dataVigenciaInicio: z.string().nullable().optional(),
  dataVigenciaFim: z.string().nullable().optional(),
  dataPublicacaoPncp: z.string().nullable().optional(),
  cnpjOrgao: z.string().nullable().optional(),
  nomeOrgao: z.string().nullable().optional(),
  codigoUnidadeOrgao: z.string().nullable().optional(),
  nomeUnidadeOrgao: z.string().nullable().optional(),
});

export interface ArpItemView {
  numeroControlePncpAta: string;
  numeroAta: string;
  anoAta: number | null;
  orgaoNome: string;
  orgaoCnpj: string | null;
  unidadeNome: string | null;
  objeto: string;
  cancelado: boolean;
  vigente: boolean;
  daysRemaining: number | null;
  vigenciaInicio: string | null;
  vigenciaFim: string | null;
  publicadoEm: string | null;
  portalUrl: string;
}

const MS_PER_DAY = 86_400_000;

function parseOptionalIso(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const normalized = raw.length === 10 ? `${raw}T12:00:00Z` : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function buildPncpArpPortalUrl(
  numeroControlePncpAta: string,
  orgaoCnpj: string | null,
): string {
  // Formato usual: {cnpj}-1-{sequencialCompra}/{anoCompra}-{sequencialAta}
  const match = numeroControlePncpAta.match(
    /^(\d{14})-\d+-(\d+)\/(\d{4})-(\d+)$/,
  );
  if (match) {
    const cnpj = match[1];
    const seqCompra = match[2];
    const ano = match[3];
    const seqAta = match[4];
    if (cnpj && seqCompra && ano && seqAta) {
      return `https://pncp.gov.br/app/atas/${cnpj}/${ano}/${Number.parseInt(seqCompra, 10)}/${Number.parseInt(seqAta, 10)}`;
    }
  }
  if (orgaoCnpj && /^\d{14}$/.test(orgaoCnpj)) {
    return `https://pncp.gov.br/app/atas?q=${encodeURIComponent(orgaoCnpj)}`;
  }
  return "https://pncp.gov.br/app/atas";
}

export function normalizePncpArpItem(
  raw: unknown,
  now: Date = new Date(),
): ArpItemView | null {
  const parsed = rawArpItemSchema.safeParse(raw);
  if (!parsed.success) return null;

  const item = parsed.data;
  const numeroControlePncpAta = sanitizePlainText(item.numeroControlePNCPAta, 140);
  const objeto = sanitizePlainText(item.objetoContratacao ?? "", 1000);
  if (!numeroControlePncpAta || !objeto) return null;

  const orgaoCnpj = item.cnpjOrgao ? item.cnpjOrgao.replace(/\D/g, "").slice(0, 14) || null : null;
  const orgaoNome = sanitizePlainText(item.nomeOrgao ?? "Órgão público (PNCP)", 200);
  const unidadeNome = item.nomeUnidadeOrgao
    ? sanitizePlainText(item.nomeUnidadeOrgao, 160)
    : null;
  const numeroAta = sanitizePlainText(
    item.numeroAtaRegistroPreco ?? numeroControlePncpAta,
    60,
  );
  const cancelado = Boolean(item.cancelado);
  const vigenciaInicio = parseOptionalIso(item.dataVigenciaInicio);
  const vigenciaFim = parseOptionalIso(item.dataVigenciaFim);
  const publicadoEm = parseOptionalIso(item.dataPublicacaoPncp);

  let daysRemaining: number | null = null;
  let vigente = !cancelado;
  if (vigenciaFim) {
    const diff = new Date(vigenciaFim).getTime() - now.getTime();
    daysRemaining = Math.ceil(diff / MS_PER_DAY);
    if (daysRemaining < 0) vigente = false;
  }

  return {
    numeroControlePncpAta,
    numeroAta,
    anoAta: item.anoAta ?? null,
    orgaoNome,
    orgaoCnpj,
    unidadeNome,
    objeto,
    cancelado,
    vigente,
    daysRemaining,
    vigenciaInicio,
    vigenciaFim,
    publicadoEm,
    portalUrl: buildPncpArpPortalUrl(numeroControlePncpAta, orgaoCnpj),
  };
}

export function filterArpItems(
  items: ArpItemView[],
  filters: {
    query?: string;
    onlyActive?: boolean;
  },
): ArpItemView[] {
  const q = (filters.query ?? "").trim().toLowerCase();
  const onlyActive = filters.onlyActive ?? true;

  return items.filter((item) => {
    if (onlyActive && !item.vigente) return false;
    if (!q) return true;
    return (
      item.objeto.toLowerCase().includes(q) ||
      item.orgaoNome.toLowerCase().includes(q) ||
      (item.unidadeNome?.toLowerCase().includes(q) ?? false) ||
      item.numeroAta.toLowerCase().includes(q)
    );
  });
}
