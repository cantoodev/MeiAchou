import { describe, expect, it } from "vitest";
import { buildMgHeatmapSummary } from "@/modules/geo/heatmap";
import {
  computeContractMetrics,
  summarizeContractsPortfolio,
  type ContractView,
} from "@/modules/contratos/types";

describe("Onda 2A — Heatmap Geográfico de MG", () => {
  it("agrega editais por município, calcula distância da sede e não inventa valores nulos", () => {
    const summary = buildMgHeatmapSummary(
      [
        {
          municipio: "Belo Horizonte",
          orgaoNome: "Prefeitura de BH",
          valorEstimado: 50_000,
          exclusivoMeEpp: true,
        },
        {
          municipio: "BELO HORIZONTE",
          orgaoNome: "Hospital Municipal",
          valorEstimado: null,
          exclusivoMeEpp: false,
        },
        {
          municipio: "Contagem",
          orgaoNome: "Prefeitura de Contagem",
          valorEstimado: 120_000,
          exclusivoMeEpp: true,
        },
        {
          municipio: "Montes Claros",
          orgaoNome: "Prefeitura de Montes Claros",
          valorEstimado: 80_000,
          exclusivoMeEpp: false,
        },
      ],
      "Belo Horizonte",
    );

    expect(summary.totals.totalOpportunities).toBe(4);
    expect(summary.totals.totalCities).toBe(3);
    expect(summary.totals.totalEstimatedValue).toBe(250_000);
    expect(summary.totals.exclusiveMeEppCount).toBe(2);
    // BH (0 km) + Contagem (~17 km) = 3 editais dentro de 100 km; Montes Claros fica > 300 km
    expect(summary.totals.within100kmOpportunities).toBe(3);

    const first = summary.cities[0];
    expect(first?.normalizedKey).toBe("belo horizonte");
    expect(first?.opportunityCount).toBe(2);
    expect(first?.valuedCount).toBe(1);
    expect(first?.totalEstimatedValue).toBe(50_000);
    expect(first?.distanceKm).toBe(0);
    expect(first?.countIntensity).toBe(1);
  });
});

describe("Onda 2A — Tracker de Contratos", () => {
  const now = new Date("2026-12-20T12:00:00Z");

  it("classifica alertas de vencimento e calcula saldo restante corretamente", () => {
    const critical = computeContractMetrics(
      {
        valorTotal: 40_000,
        valorExecutado: 15_000,
        dataFim: "2026-12-30T12:00:00Z", // 10 dias
        status: "ativo",
      },
      now,
    );
    expect(critical.daysRemaining).toBe(10);
    expect(critical.alertLevel).toBe("critico_15d");
    expect(critical.saldoRestante).toBe(25_000);
    expect(critical.percentualExecutado).toBe(38);

    const expired = computeContractMetrics(
      {
        valorTotal: 20_000,
        valorExecutado: 25_000, // clamp em 100% e saldo 0
        dataFim: "2026-12-10T12:00:00Z",
        status: "ativo",
      },
      now,
    );
    expect(expired.alertLevel).toBe("vencido");
    expect(expired.saldoRestante).toBe(0);
    expect(expired.percentualExecutado).toBe(100);
  });

  it("consolida portfólio considerando apenas contratos ativos ou renovados nos valores em aberto", () => {
    const contracts: ContractView[] = [
      {
        id: "c1",
        companyId: "comp-1",
        matchId: null,
        numeroContrato: "01/2026",
        orgaoNome: "Prefeitura A",
        objeto: "Pintura predial",
        valorTotal: 50_000,
        valorExecutado: 20_000,
        aditivosCount: 0,
        dataInicio: "2026-01-01T12:00:00Z",
        dataFim: "2027-01-10T12:00:00Z", // 21 dias -> atencao_30d
        status: "ativo",
        observacoes: null,
      },
      {
        id: "c2",
        companyId: "comp-1",
        matchId: null,
        numeroContrato: "02/2025",
        orgaoNome: "Prefeitura B",
        objeto: "Manutenção elétrica",
        valorTotal: 30_000,
        valorExecutado: 30_000,
        aditivosCount: 1,
        dataInicio: "2025-01-01T12:00:00Z",
        dataFim: "2025-12-31T12:00:00Z",
        status: "encerrado",
        observacoes: null,
      },
    ];

    const summary = summarizeContractsPortfolio(contracts, now);
    expect(summary.totalContracts).toBe(2);
    expect(summary.activeCount).toBe(1);
    expect(summary.expiringSoonCount).toBe(1);
    expect(summary.totalContractedValue).toBe(50_000);
    expect(summary.totalExecutedValue).toBe(20_000);
    expect(summary.totalRemainingBalance).toBe(30_000);
  });
});
