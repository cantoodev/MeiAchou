import { z } from "zod";

export const proposalLineItemSchema = z.object({
  id: z.string().min(1).max(60),
  itemNumber: z.number().int().min(1).max(9999).optional(),
  description: z.string().min(1).max(400),
  quantity: z.number().positive().max(1_000_000),
  unit: z.string().max(40).default("UN"),
  unitDirectCost: z.number().min(0).max(10_000_000),
});

export type ProposalLineItemInput = z.infer<typeof proposalLineItemSchema>;

export interface PricedLineItem extends ProposalLineItemInput {
  totalDirectCost: number;
  suggestedUnitPrice: number;
  suggestedTotalPrice: number;
}

export const proposalPricingInputSchema = z.object({
  directCost: z.number().min(0).max(10_000_000),
  freightCost: z.number().min(0).max(1_000_000).default(0),
  packagingCost: z.number().min(0).max(1_000_000).default(0),
  taxRatePercent: z.number().min(0).max(40).default(6),
  paymentTermDays: z.number().int().min(0).max(180).default(30),
  monthlyCapitalCostPercent: z.number().min(0).max(10).default(1.5),
  targetMarginPercent: z.number().min(0).max(60).default(20),
  referenceEstimate: z.number().positive().nullable().optional(),
  lineItems: z.array(proposalLineItemSchema).max(50).optional(),
});

export type ProposalPricingInput = z.infer<typeof proposalPricingInputSchema>;

export interface ProposalPricingResult {
  subtotalDirectCosts: number;
  workingCapitalCost: number;
  baseCostWithFinance: number;
  minimumBreakEvenPrice: number;
  suggestedPrice: number;
  taxAmount: number;
  netProfit: number;
  effectiveMarginPercent: number;
  exceedsReferenceEstimate: boolean;
  warnings: string[];
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Calculadora determinística e reproduzível de preço para compras públicas.
 * Inclui custo direto, frete, embalagem, custo financeiro do prazo de recebimento,
 * imposto sobre faturamento e margem alvo sobre o preço final (mark-up divisor).
 */
export function calculateProposalPricing(
  rawInput: ProposalPricingInput,
): ProposalPricingResult {
  const input = proposalPricingInputSchema.parse(rawInput);

  const subtotalDirectCosts = roundMoney(
    input.directCost + input.freightCost + input.packagingCost,
  );

  // Custo financeiro proporcional ao prazo de recebimento do órgão público
  const workingCapitalFactor =
    (input.paymentTermDays / 30) * (input.monthlyCapitalCostPercent / 100);
  const workingCapitalCost = roundMoney(subtotalDirectCosts * workingCapitalFactor);
  const baseCostWithFinance = roundMoney(subtotalDirectCosts + workingCapitalCost);

  const taxRate = input.taxRatePercent / 100;
  const marginRate = input.targetMarginPercent / 100;
  const combinedRate = taxRate + marginRate;

  if (combinedRate >= 0.95) {
    throw new Error("A soma de imposto e margem não pode atingir 95% ou mais.");
  }

  const breakEvenDivisor = 1 - taxRate;
  const minimumBreakEvenPrice =
    breakEvenDivisor > 0 ? roundMoney(baseCostWithFinance / breakEvenDivisor) : baseCostWithFinance;

  const suggestedPrice = roundMoney(baseCostWithFinance / (1 - combinedRate));
  const taxAmount = roundMoney(suggestedPrice * taxRate);
  const netProfit = roundMoney(suggestedPrice - baseCostWithFinance - taxAmount);
  const effectiveMarginPercent =
    suggestedPrice > 0 ? roundMoney((netProfit / suggestedPrice) * 100) : 0;

  const warnings: string[] = [];
  const exceedsReferenceEstimate =
    input.referenceEstimate != null && suggestedPrice > input.referenceEstimate;

  if (exceedsReferenceEstimate && input.referenceEstimate != null) {
    warnings.push(
      `Preço sugerido (R$ ${suggestedPrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}) está acima do valor estimado do órgão (R$ ${input.referenceEstimate.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}).`,
    );
  }
  if (input.paymentTermDays >= 45) {
    warnings.push(
      `Prazo de recebimento longo (${input.paymentTermDays} dias): garanta caixa para cobrir custos até o pagamento.`,
    );
  }
  if (input.freightCost === 0) {
    warnings.push("Frete/deslocamento está zerado — confirme se há entrega ou visita técnica.");
  }

  return {
    subtotalDirectCosts,
    workingCapitalCost,
    baseCostWithFinance,
    minimumBreakEvenPrice,
    suggestedPrice,
    taxAmount,
    netProfit,
    effectiveMarginPercent,
    exceedsReferenceEstimate,
    warnings,
  };
}

/**
 * Rateia o preço sugerido final proporcionalmente sobre cada item da planilha,
 * devolvendo o preço unitário e total de venda de cada linha.
 */
export function calculateLineItemsBreakdown(
  items: readonly ProposalLineItemInput[],
  suggestedTotalPrice: number,
): PricedLineItem[] {
  const totalDirect = items.reduce(
    (acc, item) => acc + item.quantity * item.unitDirectCost,
    0,
  );
  const markupFactor = totalDirect > 0 ? suggestedTotalPrice / totalDirect : 1;

  return items.map((item) => {
    const totalDirectCost = roundMoney(item.quantity * item.unitDirectCost);
    const suggestedTotalPriceForItem =
      totalDirect > 0 ? roundMoney(totalDirectCost * markupFactor) : 0;
    const suggestedUnitPrice =
      item.quantity > 0 ? roundMoney(suggestedTotalPriceForItem / item.quantity) : 0;

    return {
      ...item,
      totalDirectCost,
      suggestedUnitPrice,
      suggestedTotalPrice: suggestedTotalPriceForItem,
    };
  });
}

export const DEFAULT_PROPOSAL_CHECKLIST = [
  { id: "edital_lido", label: "Li o edital/aviso oficial completo e confirmei todos os requisitos", done: false },
  { id: "certidoes_ok", label: "SICAF e certidões (Federal, Estadual, Municipal e FGTS) estão válidas", done: false },
  { id: "prazo_local", label: "Confirmei prazo e local de entrega/execução conforme o edital", done: false },
  { id: "custos_reais", label: "Incluí frete, imposto, embalagem e prazo de recebimento no preço", done: false },
  { id: "especificacao", label: "Conferi marca/modelo/especificação técnica exigida nos itens", done: false },
] as const;

export function buildProposalDraftText(params: {
  companyName: string;
  companyCnpjFormatted: string;
  opportunityControl: string;
  orgaoNome: string;
  objeto: string;
  suggestedPrice: number;
  validityDays?: number;
  pricedItems?: readonly PricedLineItem[];
}): string {
  const validity = params.validityDays ?? 60;
  const priceFormatted = params.suggestedPrice.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const itemsBlock =
    params.pricedItems && params.pricedItems.length > 0
      ? [
          ``,
          `Planilha de itens:`,
          ...params.pricedItems.map(
            (it, idx) =>
              `${it.itemNumber ?? idx + 1}. ${it.description} — ${it.quantity} ${it.unit} x ${it.suggestedUnitPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} = ${it.suggestedTotalPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`,
          ),
        ]
      : [];

  return [
    `PROPOSTA COMERCIAL (RASCUNHO PARA REVISÃO)`,
    ...(params.opportunityControl ? [`Referência / Edital: ${params.opportunityControl}`] : []),
    ...(params.orgaoNome ? [`Órgão: ${params.orgaoNome}`] : []),
    ``,
    `Proponente: ${params.companyName} — CNPJ ${params.companyCnpjFormatted}`,
    ...(params.objeto ? [`Objeto: ${params.objeto}`] : []),
    ...itemsBlock,
    ``,
    `Valor total proposto: ${priceFormatted}`,
    `Validade da proposta: ${validity} dias corridos.`,
    `Declaração: Nos preços propostos estão inclusos todos os custos diretos e indiretos, frete, tributos e encargos necessários ao cumprimento integral do objeto, conforme o edital oficial.`,
    ``,
    `[ATENÇÃO: Revise este texto com o edital oficial e envie diretamente no portal oficial da compra. O Mei Achou nunca envia propostas automaticamente.]`,
  ].join("\n");
}
