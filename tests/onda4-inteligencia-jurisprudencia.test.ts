import { describe, expect, it } from "vitest";
import {
  buildHistoricalIntelligence,
  classifySector,
} from "@/modules/inteligencia/historical";
import { searchCuratedJurisprudence } from "@/modules/inteligencia/jurisprudencia";

describe("Onda 4 — Score ME/EPP por UASG, Risco do Órgão e Benchmarking Setorial", () => {
  it("calcula Score ME/EPP, Score de Risco do Órgão e percentis setoriais corretamente", () => {
    const report = buildHistoricalIntelligence(
      [
        {
          orgaoCnpj: "18715383000140",
          orgaoNome: "Prefeitura de Belo Horizonte",
          municipio: "Belo Horizonte",
          objeto: "Serviços de pintura predial escolar",
          valorEstimado: 40_000,
          dataPublicacao: "2026-12-01T10:00:00Z",
          dataEncerramento: "2026-12-15T10:00:00Z",
          exclusivoMeEpp: true,
          linkSistemaOrigem: "https://pncp.gov.br/1",
        },
        {
          orgaoCnpj: "18715383000140",
          orgaoNome: "Prefeitura de Belo Horizonte",
          municipio: "Belo Horizonte",
          objeto: "Reforma de telhado e pintura",
          valorEstimado: 60_000,
          dataPublicacao: "2026-12-01T10:00:00Z",
          dataEncerramento: "2026-12-20T10:00:00Z",
          exclusivoMeEpp: true,
          linkSistemaOrigem: "https://pncp.gov.br/2",
        },
        {
          orgaoCnpj: "18715383000140",
          orgaoNome: "Prefeitura de Belo Horizonte",
          municipio: "Belo Horizonte",
          objeto: "Manutenção predial geral",
          valorEstimado: 80_000,
          dataPublicacao: "2026-12-01T10:00:00Z",
          dataEncerramento: "2026-12-18T10:00:00Z",
          exclusivoMeEpp: true,
          linkSistemaOrigem: "https://pncp.gov.br/3",
        },
        {
          orgaoCnpj: "99888777000166",
          orgaoNome: "Órgão Restritivo MG",
          municipio: "Betim",
          objeto: "Compra exclusivamente da marca ABC com caução",
          valorEstimado: null,
          dataPublicacao: "2026-12-18T10:00:00Z",
          dataEncerramento: "2026-12-20T10:00:00Z", // 2 dias
          exclusivoMeEpp: false,
          linkSistemaOrigem: null,
        },
      ],
      [50_000, 70_000],
    );

    expect(report.analyzedOpportunities).toBe(4);
    expect(report.uniqueAgencies).toBe(2);
    expect(report.companyAvgMatchedValue).toBe(60_000);

    const bestAgency = report.topMeEppAgencies[0];
    expect(bestAgency?.orgaoCnpj).toBe("18715383000140");
    expect(bestAgency?.meEppScore).toBe(100);
    expect(bestAgency?.meEppTier).toBe("amigo_me_epp");
    expect(bestAgency?.riskTier).toBe("baixo");

    const riskiest = report.highestRiskAgencies[0];
    expect(riskiest?.orgaoCnpj).toBe("99888777000166");
    expect(riskiest?.riskScore).toBe(100);
    expect(riskiest?.riskTier).toBe("alto");

    const pinturaSector = report.sectorBenchmarks.find(
      (s) => s.sectorKey === "manutencao_pintura",
    );
    expect(pinturaSector?.opportunityCount).toBe(3);
    expect(pinturaSector?.medianValue).toBe(60_000);
    expect(classifySector("Manutenção elétrica e ar condicionado").key).toBe(
      "eletrica_hidraulica",
    );
  });
});

describe("Onda 4 — Jurisprudência Curada (TCU / Lei 14.133 / LC 123)", () => {
  it("retorna súmulas e artigos verificados por busca textual e tema", () => {
    const atestadoResults = searchCuratedJurisprudence({ query: "atestado" });
    expect(atestadoResults.length).toBeGreaterThan(0);
    expect(atestadoResults[0]?.id).toBe("tcu-sumula-263");

    const meEppResults = searchCuratedJurisprudence({ topic: "me_epp" });
    expect(meEppResults.length).toBeGreaterThanOrEqual(3);
    expect(meEppResults.every((r) => r.officialUrl.startsWith("https://"))).toBe(true);
  });
});
