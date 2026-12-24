import { describe, expect, it } from "vitest";
import {
  buildProposalDraftText,
  calculateProposalPricing,
} from "@/modules/proposta/calculator";
import { computeDocumentExpiration } from "@/modules/documentos/catalog";

describe("Kit de proposta: calculadora reproduzível e rascunho", () => {
  it("calcula preço de forma determinística incluindo frete, embalagem, prazo e imposto", () => {
    const input = {
      directCost: 5000,
      freightCost: 300,
      packagingCost: 100,
      taxRatePercent: 6,
      paymentTermDays: 30,
      monthlyCapitalCostPercent: 1.5,
      targetMarginPercent: 20,
      referenceEstimate: 8000,
    };

    const first = calculateProposalPricing(input);
    const second = calculateProposalPricing(input);

    expect(first).toEqual(second);
    expect(first.subtotalDirectCosts).toBe(5400);
    expect(first.workingCapitalCost).toBe(81);
    expect(first.suggestedPrice).toBeGreaterThan(first.minimumBreakEvenPrice);
    expect(first.exceedsReferenceEstimate).toBe(false);
  });

  it("alerta quando o preço sugerido ultrapassa o valor estimado do órgão", () => {
    const res = calculateProposalPricing({
      directCost: 10000,
      freightCost: 500,
      packagingCost: 0,
      taxRatePercent: 6,
      paymentTermDays: 60,
      monthlyCapitalCostPercent: 1.5,
      targetMarginPercent: 25,
      referenceEstimate: 12000,
    });

    expect(res.exceedsReferenceEstimate).toBe(true);
    expect(res.warnings.some((w) => w.includes("acima do valor estimado"))).toBe(true);
    expect(res.warnings.some((w) => w.includes("Prazo de recebimento longo"))).toBe(true);
  });

  it("gera rascunho de proposta deixando claro que não há envio automático", () => {
    const draft = buildProposalDraftText({
      companyName: "Pintura BH MEI",
      companyCnpjFormatted: "11.222.333/0001-81",
      opportunityControl: "MG-2026-001",
      orgaoNome: "Prefeitura de Contagem",
      objeto: "Serviço de pintura predial",
      suggestedPrice: 7406.76,
    });

    expect(draft).toContain("MG-2026-001");
    expect(draft).toContain("nunca envia propostas automaticamente");
  });
});

describe("Carteira de documentos: faixas de vencimento (15, 7 e 1 dia)", () => {
  const now = new Date("2026-12-20T12:00:00Z");

  it("classifica corretamente válido, vencendo (15/7/1 dia) e vencido", () => {
    expect(
      computeDocumentExpiration("valid", new Date("2027-02-01T12:00:00Z"), now),
    ).toMatchObject({ status: "valid", alertBucket: null });

    expect(
      computeDocumentExpiration("valid", new Date("2027-01-02T12:00:00Z"), now),
    ).toMatchObject({ status: "expiring", alertBucket: 15 });

    expect(
      computeDocumentExpiration("valid", new Date("2026-12-25T12:00:00Z"), now),
    ).toMatchObject({ status: "expiring", alertBucket: 7 });

    expect(
      computeDocumentExpiration("valid", new Date("2026-12-21T10:00:00Z"), now),
    ).toMatchObject({ status: "expiring", alertBucket: 1 });

    expect(
      computeDocumentExpiration("valid", new Date("2026-12-19T12:00:00Z"), now),
    ).toMatchObject({ status: "expired", daysRemaining: 0 });
  });
});
