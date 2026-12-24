import { describe, expect, it } from "vitest";
import {
  computeReadiness360Score,
  parseBrasilApiEnrichment,
} from "@/modules/fornecedor/profile360";
import {
  buildPncpArpPortalUrl,
  filterArpItems,
  normalizePncpArpItem,
} from "@/modules/arp/parser";

describe("Onda 2B — Perfil Fornecedor 360°", () => {
  it("identifica Simples Nacional e MEI a partir do payload público da BrasilAPI", () => {
    const simples = parseBrasilApiEnrichment({
      opcao_pelo_simples: true,
      data_opcao_pelo_simples: "2021-01-01",
      opcao_pelo_mei: false,
      natureza_juridica: "Sociedade Empresária Limitada",
      capital_social: 50000,
      data_inicio_atividade: "2021-01-01",
      qsa: [{ nome_socio: "Fulano" }, { nome_socio: "Beltrano" }],
    });

    expect(simples?.opcaoPeloSimples).toBe(true);
    expect(simples?.opcaoPeloMei).toBe(false);
    expect(simples?.regimeTributarioLabel).toBe("Optante pelo Simples Nacional");
    expect(simples?.qsaCount).toBe(2);

    const mei = parseBrasilApiEnrichment(
      { opcao_pelo_mei: true, opcao_pelo_simples: true },
      "MEI",
    );
    expect(mei?.regimeTributarioLabel).toBe("MEI (SIMEI / Simples Nacional)");
  });

  it("calcula Prontidão 360° determinística e gera próximos passos objetivos", () => {
    const result = computeReadiness360Score({
      situacaoCadastral: "ATIVA",
      porte: "ME",
      cnaeCount: 3,
      validDocsCount: 5,
      totalDocsCount: 5,
      submittedMatchesCount: 2,
      wonMatchesCount: 1,
      activeContractsCount: 0,
      sanctionsCount: 0,
    });

    expect(result.totalScore).toBe(94);
    expect(result.level).toBe("pronto");
    expect(result.nextActions).toHaveLength(1);
    expect(result.nextActions[0]).toContain("Tracker de Contratos");
  });
});

describe("Onda 2B — Mapa de Caronas ARP (PNCP)", () => {
  const now = new Date("2026-12-20T12:00:00Z");

  it("normaliza ata do PNCP, calcula vigência e monta URL pública correta", () => {
    const arp = normalizePncpArpItem(
      {
        numeroControlePNCPAta: "18715383000140-1-000120/2026-000001",
        numeroAtaRegistroPreco: "ARP 12/2026",
        anoAta: 2026,
        objetoContratacao: "Registro de preços para manutenção predial e pintura em MG",
        cancelado: false,
        dataVigenciaInicio: "2026-06-01",
        dataVigenciaFim: "2027-06-01",
        cnpjOrgao: "18715383000140",
        nomeOrgao: "MUNICIPIO DE BELO HORIZONTE",
        nomeUnidadeOrgao: "Secretaria Municipal de Obras",
      },
      now,
    );

    expect(arp).not.toBeNull();
    expect(arp?.vigente).toBe(true);
    expect(arp?.daysRemaining).toBeGreaterThan(100);
    expect(arp?.portalUrl).toBe(
      "https://pncp.gov.br/app/atas/18715383000140/2026/120/1",
    );
  });

  it("filtra atas canceladas/vencidas e aplica busca textual", () => {
    const valid = normalizePncpArpItem(
      {
        numeroControlePNCPAta: "18715383000140-1-000010/2026-000001",
        objetoContratacao: "Pintura escolar",
        cancelado: false,
        dataVigenciaFim: "2027-02-01",
        nomeOrgao: "Prefeitura de Contagem",
      },
      now,
    );
    const expired = normalizePncpArpItem(
      {
        numeroControlePNCPAta: "18715383000140-1-000011/2025-000001",
        objetoContratacao: "Pintura antiga",
        cancelado: false,
        dataVigenciaFim: "2026-01-01",
        nomeOrgao: "Prefeitura de Contagem",
      },
      now,
    );

    expect(valid).not.toBeNull();
    expect(expired).not.toBeNull();
    const list = [valid!, expired!];

    const onlyActive = filterArpItems(list, { onlyActive: true, query: "pintura" });
    expect(onlyActive).toHaveLength(1);
    expect(onlyActive[0]?.objeto).toBe("Pintura escolar");

    expect(buildPncpArpPortalUrl("formato-desconhecido", "18715383000140")).toBe(
      "https://pncp.gov.br/app/atas?q=18715383000140",
    );
  });
});
