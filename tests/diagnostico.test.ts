import { describe, expect, it } from "vitest";
import { calculateReadinessDiagnosis } from "@/modules/consulta-cnpj/diagnostico";
import type { CompanyLookupResult } from "@/modules/consulta-cnpj/types";

const sampleMgMei: CompanyLookupResult = {
  cnpj: "11222333000181",
  razaoSocial: "LUCAS SERVICOS DE PINTURA LTDA",
  nomeFantasia: "Pintura BH",
  municipio: "Belo Horizonte",
  uf: "MG",
  porte: "MEI",
  situacaoCadastral: "ATIVA",
  cnaes: [
    {
      code: "4330404",
      description: "Serviços de pintura de edifícios em geral",
      isPrimary: true,
    },
  ],
  source: "brasilapi",
  fetchedAt: "2026-12-20T14:00:00.000Z",
};

describe("Diagnóstico determinístico de prontidão", () => {
  it("gera exatamente a mesma pontuação para a mesma entrada", () => {
    const first = calculateReadinessDiagnosis(sampleMgMei);
    const second = calculateReadinessDiagnosis(sampleMgMei);

    expect(first.score).toBe(second.score);
    expect(first.score).toBe(50);
    expect(first.inInitialScopeMg).toBe(true);
    expect(first.items.every((item) => item.officialUrl.startsWith("https://"))).toBe(true);
  });

  it("recalcula para 100% quando todas as certidões e SICAF estão válidos", () => {
    const ready = calculateReadinessDiagnosis(sampleMgMei, {
      sicaf: "valid",
      cndFederal: "valid",
      cndEstadual: "valid",
      cndMunicipal: "valid",
      fgts: "valid",
    });

    expect(ready.score).toBe(100);
    expect(ready.level).toBe("pronta");
    expect(ready.missingCount).toBe(0);
  });
});
