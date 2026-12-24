import { describe, expect, it } from "vitest";
import { evaluateOpportunityMatch } from "@/modules/matching/engine";
import { calculateMgDistanceKm } from "@/modules/matching/geo-mg";
import type { CompanyMatchProfile, OpportunityCandidate } from "@/modules/matching/types";

const now = new Date("2026-12-20T12:00:00Z");

const electricianServiceMei: CompanyMatchProfile = {
  uf: "MG",
  municipio: "Belo Horizonte",
  porte: "MEI",
  cnaeCodes: ["4321500"], // Instalações elétricas (SERVIÇO)
  radiusKm: 60,
  minValue: 1500,
  maxValue: 50000,
  expiredDocsCount: 0,
};

const electricalMaterialSupplierMe: CompanyMatchProfile = {
  uf: "MG",
  municipio: "Belo Horizonte",
  porte: "ME",
  cnaeCodes: ["4744001"], // Comércio de ferragens e material elétrico (MATERIAL)
  radiusKm: 60,
  minValue: 1500,
  maxValue: 120000,
  expiredDocsCount: 0,
};

describe("Matching preciso MG: material vs. serviço, 853 cidades, credenciamento e anti-falso-positivo", () => {
  it("separa corretamente 'material elétrico' (material) de prestador de serviço elétrico", () => {
    const opp: OpportunityCandidate = {
      numeroControlePncp: "MG-MAT-01",
      uf: "MG",
      municipio: "Contagem",
      objeto: "Aquisição de material elétrico (cabos, disjuntores e lâmpadas LED) para escolas",
      valorEstimado: 24000,
      dataEncerramento: new Date("2026-12-24T12:00:00Z"),
      exclusivoMeEpp: true,
    };

    const forElectrician = evaluateOpportunityMatch(electricianServiceMei, opp, [], now);
    const forSupplier = evaluateOpportunityMatch(electricalMaterialSupplierMe, opp, [], now);

    expect(forElectrician.opportunityNature).toBe("material");
    expect(forElectrician.semaforo).toBe("ignore");
    expect(forSupplier.semaforo).toBe("vale");
    expect(forSupplier.matchedTerms).toContain("material eletrico");
  });

  it("bloqueia falso positivo real 'caminhão trio elétrico' para eletricista e fornecedor", () => {
    const trioEletrico: OpportunityCandidate = {
      numeroControlePncp: "MG-FP-01",
      uf: "MG",
      municipio: "Belo Horizonte",
      objeto: "Locação de caminhão trio elétrico com sonorização para evento municipal",
      valorEstimado: 35000,
      dataEncerramento: new Date("2026-12-25T12:00:00Z"),
      exclusivoMeEpp: true,
    };

    const resElectrician = evaluateOpportunityMatch(electricianServiceMei, trioEletrico, [], now);
    const resSupplier = evaluateOpportunityMatch(electricalMaterialSupplierMe, trioEletrico, [], now);

    expect(resElectrician.semaforo).toBe("ignore");
    expect(resSupplier.semaforo).toBe("ignore");
    expect(resElectrician.blockedTerms.some((t) => t.includes("trio eletrico"))).toBe(true);
  });

  it("trata prazo, valor e link ausentes sem inventar dados e sem descartar bom match", () => {
    const noOptionals: OpportunityCandidate = {
      numeroControlePncp: "MG-NULL-01",
      uf: "MG",
      municipio: "Belo Horizonte",
      objeto: "Contratação de serviços de manutenção elétrica predial em posto de saúde",
      valorEstimado: null,
      dataEncerramento: null,
      linkSistemaOrigem: null,
      exclusivoMeEpp: false,
    };

    const result = evaluateOpportunityMatch(electricianServiceMei, noOptionals, [], now);

    expect(result.semaforo).toBe("avalie");
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.reasons.some((r) => r.includes("Valor estimado não informado"))).toBe(true);
    expect(result.reasons.some((r) => r.includes("Prazo de encerramento não informado"))).toBe(true);
    expect(result.reasons.some((r) => r.includes("Link direto do portal de origem ausente"))).toBe(true);
  });

  it("bloqueia cidades distantes de MG usando a base completa de 853 municípios", () => {
    const bhDiamantina = calculateMgDistanceKm("Belo Horizonte", "Diamantina");
    const nevesCouto = calculateMgDistanceKm(
      "Ribeirão das Neves",
      "Couto de Magalhães de Minas",
    );

    expect(bhDiamantina).not.toBeNull();
    expect(bhDiamantina!).toBeGreaterThan(170);
    expect(nevesCouto).not.toBeNull();
    expect(nevesCouto!).toBeGreaterThan(180);

    const diamantinaOpp: OpportunityCandidate = {
      numeroControlePncp: "MG-DIST-01",
      uf: "MG",
      municipio: "Diamantina",
      objeto: "Serviço de manutenção elétrica predial",
      valorEstimado: 25000,
      dataEncerramento: new Date("2026-12-31T12:00:00Z"),
      exclusivoMeEpp: true,
    };

    const evalDist = evaluateOpportunityMatch(
      { ...electricianServiceMei, radiusKm: 100 },
      diamantinaOpp,
      [],
      now,
    );
    expect(evalDist.semaforo).toBe("ignore");
  });

  it("permite MEI em credenciamento de valor global alto e rebaixa ME em chamamento direcionado a MEI", () => {
    const credenciamentoMeiBh: OpportunityCandidate = {
      numeroControlePncp: "MG-CRED-01",
      uf: "MG",
      municipio: "Belo Horizonte",
      objeto:
        "Chamamento Público para credenciamento de Microempreendedores Individuais (MEI) para prestação de serviços de manutenção elétrica predial",
      valorEstimado: 2111250,
      dataEncerramento: new Date("2026-12-31T12:00:00Z"),
      exclusivoMeEpp: false,
    };

    const forMei = evaluateOpportunityMatch(electricianServiceMei, credenciamentoMeiBh, [], now);
    const forMe = evaluateOpportunityMatch(
      { ...electricianServiceMei, porte: "ME" },
      credenciamentoMeiBh,
      [],
      now,
    );

    expect(forMei.semaforo).toBe("vale");
    expect(forMei.reasons.some((r) => r.includes("teto global"))).toBe(true);
    expect(forMe.semaforo).toBe("avalie");
    expect(forMe.reasons.some((r) => r.includes("direcionado a MEI"))).toBe(true);
  });
});
