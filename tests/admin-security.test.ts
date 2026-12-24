import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { upsertCnaeRuleSchema } from "@/modules/admin/service";
import { evaluateOpportunityMatch } from "@/modules/matching/engine";
import type { CnaeTermRule, CompanyMatchProfile, OpportunityCandidate } from "@/modules/matching/types";

describe("Admin: validação de regras CNAE e atualização dinâmica sem deploy", () => {
  it("valida CNAE de 7 dígitos, natureza e sanitiza termos antes de salvar", () => {
    const parsed = upsertCnaeRuleSchema.parse({
      cnaeCode: "4321-5/00",
      segment: "manutencao_reparos_pintura",
      nature: "servico",
      positiveTerms: ["  manutencao eletrica\u0000 "],
      negativeTerms: ["trio eletrico"],
    });

    expect(parsed.cnaeCode).toBe("4321500");
    expect(parsed.positiveTerms[0]).toBe("manutencao eletrica");
  });

  it("rejeita CNAE malformado ou lista vazia de termos positivos", () => {
    expect(() =>
      upsertCnaeRuleSchema.parse({
        cnaeCode: "123",
        segment: "manutencao_reparos_pintura",
        nature: "servico",
        positiveTerms: ["pintura"],
      }),
    ).toThrow();

    expect(() =>
      upsertCnaeRuleSchema.parse({
        cnaeCode: "4330404",
        segment: "manutencao_reparos_pintura",
        nature: "servico",
        positiveTerms: [],
      }),
    ).toThrow();
  });

  it("aplica termo negativo customizado vindo do banco imediatamente sem deploy", () => {
    const company: CompanyMatchProfile = {
      uf: "MG",
      municipio: "Belo Horizonte",
      porte: "MEI",
      cnaeCodes: ["4330404"],
      radiusKm: 60,
    };

    const opp: OpportunityCandidate = {
      numeroControlePncp: "MG-CUSTOM-01",
      uf: "MG",
      municipio: "Belo Horizonte",
      objeto: "Serviço de pintura predial em altura com rapel industrial",
      valorEstimado: 25000,
      dataEncerramento: new Date("2026-12-28T12:00:00Z"),
      exclusivoMeEpp: true,
    };

    const customRuleFromDb: CnaeTermRule = {
      cnaeCode: "4330404",
      segment: "manutencao_reparos_pintura",
      nature: "servico",
      positiveTerms: ["pintura predial"],
      negativeTerms: ["rapel industrial"],
    };

    const beforeRule = evaluateOpportunityMatch(
      company,
      opp,
      [],
      new Date("2026-12-20T12:00:00Z"),
    );
    const afterRule = evaluateOpportunityMatch(
      company,
      opp,
      [customRuleFromDb],
      new Date("2026-12-20T12:00:00Z"),
    );

    expect(beforeRule.semaforo).toBe("vale");
    expect(afterRule.semaforo).toBe("ignore");
    expect(afterRule.blockedTerms).toContain("rapel industrial");
  });
});
