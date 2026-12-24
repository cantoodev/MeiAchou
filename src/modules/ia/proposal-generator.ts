import { z } from "zod";
import { formatCnpj } from "@/lib/security/cnpj";

export const aiProposalOutputSchema = z.object({
  tituloProposta: z.string().min(4).max(200),
  cartaApresentacao: z.string().min(40).max(4000),
  propostaComercial: z.string().min(40).max(6000),
  premissasExecucao: z.array(z.string().min(3).max(300)).min(2).max(8),
  checklistConferencia: z.array(z.string().min(3).max(300)).min(2).max(8),
});

export type AiProposalStructuredOutput = z.infer<typeof aiProposalOutputSchema>;

export interface ProposalGenerationContext {
  company: {
    razaoSocial: string;
    cnpj: string;
    porte: string;
    municipio: string;
    uf: string;
    cnaes: string[];
  };
  opportunity: {
    numeroControlePncp: string;
    orgaoNome: string;
    municipio: string;
    uf: string;
    objeto: string;
    valorEstimado: number | null;
    dataEncerramento: string | null;
  };
  items: Array<{
    itemNumber: number;
    description: string;
    quantity: number | null;
    unit: string | null;
    unitValue: number | null;
  }>;
  suggestedPrice?: number | null;
  paymentTermDays?: number;
  validityDays?: number;
}

export interface GeneratedProposalResult extends AiProposalStructuredOutput {
  mode: "gemini" | "estruturado";
  disclaimer: string;
}

const DISCLAIMER =
  "Rascunho auxiliar estruturado a partir dos dados públicos do PNCP e do seu cadastro. Confira obrigatoriamente o edital oficial, anexos, modelos de declaração e prazos antes de protocolar.";

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function buildFallbackProposalDraft(
  ctx: ProposalGenerationContext,
): GeneratedProposalResult {
  const cnpjFormatted = formatCnpj(ctx.company.cnpj);
  const validityDays = ctx.validityDays ?? 60;
  const paymentDays = ctx.paymentTermDays ?? 30;
  const valorTexto =
    typeof ctx.suggestedPrice === "number" && ctx.suggestedPrice > 0
      ? formatBrl(ctx.suggestedPrice)
      : ctx.opportunity.valorEstimado !== null
        ? `${formatBrl(ctx.opportunity.valorEstimado)} (referência PNCP — ajustar com sua planilha de custos)`
        : "[PREENCHER COM O VALOR FINAL DA SUA PLANILHA DE CUSTOS]";

  const itemsBlock =
    ctx.items.length > 0
      ? ctx.items
          .slice(0, 10)
          .map(
            (it) =>
              `Item ${it.itemNumber}: ${it.description} — Qtd: ${it.quantity ?? "conforme edital"} ${it.unit ?? ""}${it.unitValue !== null ? ` (Ref. unit.: ${formatBrl(it.unitValue)})` : ""}`,
          )
          .join("\n")
      : `Objeto consolidado: ${ctx.opportunity.objeto}`;

  const cartaApresentacao = [
    `À Comissão de Contratação / Agente de Contratação`,
    `${ctx.opportunity.orgaoNome} (${ctx.opportunity.municipio}/${ctx.opportunity.uf})`,
    `Ref.: Processo PNCP nº ${ctx.opportunity.numeroControlePncp}`,
    "",
    `A empresa ${ctx.company.razaoSocial}, inscrita no CNPJ nº ${cnpjFormatted}, enquadrada como ${ctx.company.porte}, sediada em ${ctx.company.municipio}/${ctx.company.uf}, vem respeitosamente apresentar sua proposta comercial para o objeto: "${ctx.opportunity.objeto}".`,
    "",
    `Declaramos pleno conhecimento das condições estabelecidas no instrumento convocatório e em seus anexos, comprometendo-nos a executar o objeto com qualidade técnica, pontualidade e estrita observância à Lei nº 14.133/2021.`,
    "",
    `Atenciosamente,`,
    `${ctx.company.razaoSocial}`,
    `CNPJ: ${cnpjFormatted}`,
  ].join("\n");

  const propostaComercial = [
    `PROPOSTA COMERCIAL — ${ctx.opportunity.numeroControlePncp}`,
    `Proponente: ${ctx.company.razaoSocial} | CNPJ: ${cnpjFormatted} | Porte: ${ctx.company.porte}`,
    `Sede: ${ctx.company.municipio}/${ctx.company.uf}`,
    `Órgão: ${ctx.opportunity.orgaoNome}`,
    "",
    `1. ESCOPO / ITENS CONSIDERADOS`,
    itemsBlock,
    "",
    `2. VALOR GLOBAL PROPOSTO`,
    `Valor total: ${valorTexto}`,
    `(Estão inclusos no preço todos os custos diretos e indiretos, tributos, encargos trabalhistas/previdenciários, frete, insumos e despesas operacionais necessários à perfeita execução.)`,
    "",
    `3. CONDIÇÕES COMERCIAIS`,
    `- Validade da proposta: ${validityDays} dias corridos.`,
    `- Prazo de pagamento estimado: até ${paymentDays} dias após ateste da nota fiscal (sujeito ao cronograma do edital).`,
    `- Dados bancários e responsável legal: [COMPLETAR ANTES DO ENVIO].`,
  ].join("\n");

  return {
    tituloProposta: `Proposta Comercial — ${ctx.opportunity.orgaoNome}`,
    cartaApresentacao,
    propostaComercial,
    premissasExecucao: [
      `Atendimento com base operacional em ${ctx.company.municipio}/${ctx.company.uf} para entrega em ${ctx.opportunity.municipio}/${ctx.opportunity.uf}.`,
      "Todos os custos de tributos, deslocamento, insumos e encargos devem estar refletidos no preço unitário antes do lance.",
      "Emissão de nota fiscal regularizada e compatível com os CNAEs ativos da empresa.",
      "Prazos de início e entrega vinculados ao Termo de Referência oficial do processo.",
    ],
    checklistConferencia: [
      "Conferir se o edital exige modelo próprio de planilha de preços (Anexo) ou assinatura digital ICP-Brasil/Gov.br.",
      "Anexar declaração de enquadramento ME/EPP/MEI (LC 123/2006) caso aplicável.",
      "Validar certidões Federal, Estadual (MG), Municipal, FGTS e Trabalhista (CNDT) dentro da validade.",
      "Revisar quantitativos, unidade de medida e marca/modelo exigidos item a item no portal oficial.",
    ],
    mode: "estruturado",
    disclaimer: DISCLAIMER,
  };
}

export function buildProposalAiPrompts(ctx: ProposalGenerationContext): {
  systemInstruction: string;
  userPrompt: string;
} {
  return {
    systemInstruction:
      "Você é um especialista sênior em licitações públicas brasileiras (Lei 14.133/2021 e LC 123/2006). Gere uma proposta comercial clara, profissional e conservadora em português do Brasil, em JSON estrito com as chaves: tituloProposta, cartaApresentacao, propostaComercial, premissasExecucao (array), checklistConferencia (array). NUNCA invente preços, certidões, atestados ou promessas de vitória. Use [PREENCHER] para dados ausentes.",
    userPrompt: JSON.stringify(ctx),
  };
}

export { DISCLAIMER as PROPOSAL_AI_DISCLAIMER };
