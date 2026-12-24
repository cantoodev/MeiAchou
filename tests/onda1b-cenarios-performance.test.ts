import { describe, expect, it } from "vitest";
import { simulateProposalScenarios } from "@/modules/proposta/scenarios";
import { computeCompanyPerformance } from "@/modules/matching/performance";

describe("Onda 1B: Simulador de 3 cenários e Análise de Performance", () => {
  it("gera cenários Agressivo < Competitivo < Conservador de forma determinística", () => {
    const scenarios = simulateProposalScenarios({
      directCost: 5000,
      freightCost: 300,
      packagingCost: 100,
      taxRatePercent: 6,
      paymentTermDays: 30,
      monthlyCapitalCostPercent: 1.5,
      targetMarginPercent: 20,
      referenceEstimate: 9000,
    });

    expect(scenarios).toHaveLength(3);
    const agressivo = scenarios[0];
    const competitivo = scenarios[1];
    const conservador = scenarios[2];

    expect(agressivo?.key).toBe("agressivo");
    expect(competitivo?.key).toBe("competitivo");
    expect(conservador?.key).toBe("conservador");
    expect(agressivo!.result.suggestedPrice).toBeLessThan(competitivo!.result.suggestedPrice);
    expect(competitivo!.result.suggestedPrice).toBeLessThan(conservador!.result.suggestedPrice);
  });

  it("calcula taxa de interesse, taxa de vitória e valores disputados/ganhos corretamente", () => {
    const perf = computeCompanyPerformance([
      { semaforo: "vale", status: "won", valorEstimado: 20000 },
      { semaforo: "vale", status: "lost", valorEstimado: 10000 },
      { semaforo: "avalie", status: "submitted", valorEstimado: 15000 },
      { semaforo: "avalie", status: "interested", valorEstimado: 8000 },
      { semaforo: "ignore", status: "ignored", valorEstimado: 50000 },
    ]);

    expect(perf.totalMatches).toBe(5);
    expect(perf.interestedCount).toBe(4);
    expect(perf.submittedCount).toBe(3);
    expect(perf.wonCount).toBe(1);
    expect(perf.lostCount).toBe(1);
    expect(perf.interestRatePercent).toBe(80);
    expect(perf.winRatePercent).toBe(50);
    expect(perf.totalWonValue).toBe(20000);
    expect(perf.totalDisputedValue).toBe(45000);
    expect(perf.averageDisputedTicket).toBe(15000);
  });
});
