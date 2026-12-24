import { z } from "zod";
import { getUfInfo } from "@/modules/geo/brazil-ufs";

export type DocumentType =
  | "sicaf"
  | "cnd_federal"
  | "cnd_estadual"
  | "cnd_municipal"
  | "fgts"
  | "cndt";

export type DocumentStatus = "valid" | "expiring" | "expired" | "pending";

export interface DocumentCatalogItem {
  docType: DocumentType;
  label: string;
  description: string;
  officialIssueUrl: string;
}

/**
 * Retorna o catálogo de certidões parametrizado pela UF real da empresa
 * (cobrindo os 27 portais estaduais de SEFAZ do Brasil).
 */
export function getDocumentCatalogForUf(uf?: string | null): DocumentCatalogItem[] {
  const ufInfo = getUfInfo(uf) ?? getUfInfo("MG")!;

  return [
    {
      docType: "sicaf",
      label: "Cadastro no SICAF",
      description: "Sistema de Cadastramento Unificado de Fornecedores (Compras.gov.br).",
      officialIssueUrl: "https://www3.comprasnet.gov.br/sicaf-web/index.jsf",
    },
    {
      docType: "cnd_federal",
      label: "CND Federal (Receita / PGFN)",
      description: "Certidão conjunta de débitos relativos a tributos federais e dívida ativa.",
      officialIssueUrl: "https://solucoes.receita.fazenda.gov.br/Servicos/certidaointernet/PJ/Emitir",
    },
    {
      docType: "cnd_estadual",
      label: `CND Estadual (${ufInfo.sefazName})`,
      description: `Certidão de débitos tributários estaduais de ${ufInfo.name} (${ufInfo.code}).`,
      officialIssueUrl: ufInfo.sefazCndUrl,
    },
    {
      docType: "cnd_municipal",
      label: "CND Municipal",
      description: "Regularidade fiscal junto à prefeitura da sede da empresa.",
      officialIssueUrl: "https://www.gov.br/pt-br",
    },
    {
      docType: "fgts",
      label: "CRF do FGTS (Caixa)",
      description: "Certificado de Regularidade do FGTS (obrigatório mesmo para MEI sem funcionário).",
      officialIssueUrl: "https://consulta-crf.caixa.gov.br/consultacrf/pages/consultaEmpregador.jsf",
    },
    {
      docType: "cndt",
      label: "CNDT Trabalhista (TST)",
      description: "Certidão Negativa de Débitos Trabalhistas emitida gratuitamente pelo TST.",
      officialIssueUrl: "https://www.tst.jus.br/certidao1",
    },
  ];
}

// Mantido para compatibilidade retroativa com testes existentes
export const DOCUMENT_CATALOG: readonly DocumentCatalogItem[] = getDocumentCatalogForUf("MG");

export const upsertDocumentInputSchema = z.object({
  companyId: z.string().uuid(),
  docType: z.enum([
    "sicaf",
    "cnd_federal",
    "cnd_estadual",
    "cnd_municipal",
    "fgts",
    "cndt",
  ]),
  declaredStatus: z.enum(["valid", "pending", "expired"]),
  expiresAt: z.string().datetime().nullable().optional(),
});

export type UpsertDocumentInput = z.infer<typeof upsertDocumentInputSchema>;

/**
 * Calcula status efetivo do documento e quantos dias faltam para vencer.
 * Alertas configurados para 15, 7 e 1 dia antes do vencimento.
 */
export function computeDocumentExpiration(
  declaredStatus: "valid" | "pending" | "expired",
  expiresAt: Date | null,
  now: Date = new Date(),
): { status: DocumentStatus; daysRemaining: number | null; alertBucket: 15 | 7 | 1 | null } {
  if (declaredStatus === "pending") {
    return { status: "pending", daysRemaining: null, alertBucket: null };
  }
  if (declaredStatus === "expired") {
    return { status: "expired", daysRemaining: 0, alertBucket: null };
  }
  if (!expiresAt) {
    return { status: "valid", daysRemaining: null, alertBucket: null };
  }

  const diffMs = expiresAt.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (daysRemaining <= 0) {
    return { status: "expired", daysRemaining: 0, alertBucket: null };
  }
  if (daysRemaining <= 1) {
    return { status: "expiring", daysRemaining, alertBucket: 1 };
  }
  if (daysRemaining <= 7) {
    return { status: "expiring", daysRemaining, alertBucket: 7 };
  }
  if (daysRemaining <= 15) {
    return { status: "expiring", daysRemaining, alertBucket: 15 };
  }
  return { status: "valid", daysRemaining, alertBucket: null };
}
