import {
  calculateProposalPricing,
  type ProposalPricingInput,
  type ProposalPricingResult,
} from "./calculator";

export type ProposalScenarioKey = "agressivo" | "competitivo" | "conservador";

export interface ProposalScenarioCard {
  key: ProposalScenarioKey;
  label: string;
  description: string;
  targetMarginPercent: number;
  result: ProposalPricingResult;
}

function clampMargin(margin: number, taxRatePercent: number): number {
  const maxAllowed = Math.max(0, Math.min(60, 90 - taxRatePercent));
  return Math.max(2, Math.min(maxAllowed, Math.round(margin * 10) / 10));
}

/**
 * Gera 3 cenários determinísticos de precificação lado a lado:
 * Agressivo (menor margem para disputar preço), Competitivo (margem alvo)
 * e Conservador (margem de segurança).
 */
export function simulateProposalScenarios(
  baseInput: ProposalPricingInput,
): ProposalScenarioCard[] {
  const aggressiveMargin = clampMargin(
    baseInput.targetMarginPercent - 7,
    baseInput.taxRatePercent,
  );
  const competitiveMargin = clampMargin(
    baseInput.targetMarginPercent,
    baseInput.taxRatePercent,
  );
  const conservativeMargin = clampMargin(
    baseInput.targetMarginPercent + 6,
    baseInput.taxRatePercent,
  );

  const defs: Array<{
    key: ProposalScenarioKey;
    label: string;
    description: string;
    margin: number;
  }> = [
    {
      key: "agressivo",
      label: "Agressivo",
      description: "Margem enxuta para ganhar no preço",
      margin: aggressiveMargin,
    },
    {
      key: "competitivo",
      label: "Competitivo",
      description: "Sua margem alvo equilibrada",
      margin: competitiveMargin,
    },
    {
      key: "conservador",
      label: "Conservador",
      description: "Folga extra contra imprevistos",
      margin: conservativeMargin,
    },
  ];

  return defs.map((def) => ({
    key: def.key,
    label: def.label,
    description: def.description,
    targetMarginPercent: def.margin,
    result: calculateProposalPricing({
      ...baseInput,
      targetMarginPercent: def.margin,
    }),
  }));
}
