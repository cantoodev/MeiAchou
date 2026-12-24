import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { normalizePncpItem } from "@/modules/ingestao-pncp/client";

describe("Normalização, deduplicação e integridade de campos opcionais do PNCP", () => {
  const baseRaw = {
    numeroControlePNCP: "18715383000140-1-000123/2026",
    objetoCompra: "Contratação de serviços de pintura predial em escola municipal",
    valorTotalEstimado: 28500.5,
    dataPublicacaoPncp: "2026-12-18T10:00:00Z",
    dataEncerramentoProposta: "2026-12-26T14:00:00Z",
    modalidadeNome: "Dispensa de Licitação",
    linkSistemaOrigem: "https://compras.gov.br/edital/123",
    orgaoEntidade: {
      cnpj: "18.715.383/0001-40",
      razaoSocial: "Prefeitura Municipal de Belo Horizonte",
    },
    unidadeOrgao: {
      municipioNome: "Belo Horizonte",
      ufSigla: "MG",
    },
  };

  it("normaliza item válido, classifica natureza como serviço e gera hash determinístico", () => {
    const first = normalizePncpItem(baseRaw);
    const second = normalizePncpItem(baseRaw);

    expect(first).not.toBeNull();
    expect(first?.numeroControlePncp).toBe("18715383000140-1-000123/2026");
    expect(first?.nature).toBe("servico");
    expect(first?.exclusivoMeEpp).toBe(true);
    expect(first?.contentHash).toBe(second?.contentHash);
  });

  it("nunca inventa prazo, valor ou link ausente e trata valor 0 como nulo", () => {
    const missingOptionals = normalizePncpItem({
      ...baseRaw,
      objetoCompra: "Aquisição de material elétrico para manutenção de escolas",
      valorTotalEstimado: 0,
      dataEncerramentoProposta: null,
      linkSistemaOrigem: null,
    });

    expect(missingOptionals).not.toBeNull();
    expect(missingOptionals?.nature).toBe("material");
    expect(missingOptionals?.valorEstimado).toBeNull();
    expect(missingOptionals?.dataEncerramento).toBeNull();
    expect(missingOptionals?.linkSistemaOrigem).toBeNull();
    expect(missingOptionals?.exclusivoMeEpp).toBe(false);
  });

  it("altera contentHash quando há retificação de prazo ou valor", () => {
    const original = normalizePncpItem(baseRaw);
    const updated = normalizePncpItem({
      ...baseRaw,
      dataEncerramentoProposta: "2026-12-29T14:00:00Z",
    });

    expect(original?.contentHash).not.toBe(updated?.contentHash);
  });

  it("descarta links inseguros (HTTP ou javascript:) vindos de dados externos", () => {
    const xssItem = normalizePncpItem({
      ...baseRaw,
      linkSistemaOrigem: "javascript:alert(1)",
    });
    const httpItem = normalizePncpItem({
      ...baseRaw,
      linkSistemaOrigem: "http://portal-inseguro.gov.br/edital",
    });

    expect(xssItem?.linkSistemaOrigem).toBeNull();
    expect(httpItem?.linkSistemaOrigem).toBeNull();
  });
});
