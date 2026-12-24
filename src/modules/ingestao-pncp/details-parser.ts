import { z } from "zod";
import { sanitizeExternalUrl, sanitizePlainText } from "@/lib/security/sanitize";

export interface ParsedPncpControl {
  cnpj: string;
  tipo: string;
  sequencial: number;
  ano: number;
}

export interface NormalizedPncpDetailItem {
  itemNumber: number;
  description: string;
  quantity: number | null;
  unit: string | null;
  unitValue: number | null;
  totalValue: number | null;
}

export interface NormalizedPncpDetailFile {
  title: string;
  fileType: string | null;
  officialUrl: string;
}

const PNCP_CONTROL_REGEX = /^(\d{14})-(\d+)-(\d+)\/(\d{4})$/;

/**
 * Faz o parse estrito do numeroControlePNCP (ex.: 18715383000140-1-000123/2026)
 * para consultar itens e arquivos sob demanda na API pública do PNCP.
 */
export function parseNumeroControlePncp(raw: string): ParsedPncpControl | null {
  const trimmed = raw.trim();
  const match = PNCP_CONTROL_REGEX.exec(trimmed);
  if (!match) return null;

  const [, cnpj, tipo, seqRaw, anoRaw] = match;
  if (!cnpj || !tipo || !seqRaw || !anoRaw) return null;
  const sequencial = Number.parseInt(seqRaw, 10);
  const ano = Number.parseInt(anoRaw, 10);

  if (!Number.isFinite(sequencial) || sequencial <= 0) return null;
  if (!Number.isFinite(ano) || ano < 2020 || ano > 2100) return null;

  return { cnpj, tipo, sequencial, ano };
}

export function buildPncpPublicUrl(parsed: ParsedPncpControl): string {
  return `https://pncp.gov.br/app/editais/${parsed.cnpj}/${parsed.ano}/${parsed.sequencial}`;
}

const rawItemSchema = z.object({
  numeroItem: z.coerce.number().int().positive(),
  descricao: z.string().nullable().optional(),
  quantidade: z.coerce.number().nullable().optional(),
  unidadeMedida: z.string().nullable().optional(),
  valorUnitarioEstimado: z.coerce.number().nullable().optional(),
  valorTotal: z.coerce.number().nullable().optional(),
});

const rawFileSchema = z.object({
  titulo: z.string().nullable().optional(),
  tipoDocumentoNome: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  uri: z.string().nullable().optional(),
});

function toPositiveNumberOrNull(value: number | null | undefined, decimals = 2): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function normalizePncpDetailItems(rawList: unknown): NormalizedPncpDetailItem[] {
  if (!Array.isArray(rawList)) return [];

  const normalized: NormalizedPncpDetailItem[] = [];
  for (const entry of rawList.slice(0, 100)) {
    const parsed = rawItemSchema.safeParse(entry);
    if (!parsed.success) continue;

    const description = sanitizePlainText(parsed.data.descricao ?? "", 600);
    if (!description) continue;

    normalized.push({
      itemNumber: parsed.data.numeroItem,
      description,
      quantity: toPositiveNumberOrNull(parsed.data.quantidade, 3),
      unit: parsed.data.unidadeMedida
        ? sanitizePlainText(parsed.data.unidadeMedida, 40) || null
        : null,
      unitValue: toPositiveNumberOrNull(parsed.data.valorUnitarioEstimado, 2),
      totalValue: toPositiveNumberOrNull(parsed.data.valorTotal, 2),
    });
  }

  return normalized.sort((a, b) => a.itemNumber - b.itemNumber);
}

export function normalizePncpDetailFiles(rawList: unknown): NormalizedPncpDetailFile[] {
  if (!Array.isArray(rawList)) return [];

  const seenUrls = new Set<string>();
  const normalized: NormalizedPncpDetailFile[] = [];

  for (const entry of rawList.slice(0, 50)) {
    const parsed = rawFileSchema.safeParse(entry);
    if (!parsed.success) continue;

    const candidateUrl = parsed.data.url ?? parsed.data.uri ?? null;
    const officialUrl = sanitizeExternalUrl(candidateUrl);
    if (!officialUrl || seenUrls.has(officialUrl)) continue;
    seenUrls.add(officialUrl);

    const title = sanitizePlainText(
      parsed.data.titulo ?? parsed.data.tipoDocumentoNome ?? "Documento oficial do edital",
      200,
    );
    const fileType = parsed.data.tipoDocumentoNome
      ? sanitizePlainText(parsed.data.tipoDocumentoNome, 80) || null
      : null;

    normalized.push({
      title: title || "Documento oficial do edital",
      fileType,
      officialUrl,
    });
  }

  return normalized;
}
