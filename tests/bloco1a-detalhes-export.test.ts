import { describe, expect, it } from "vitest";
import {
  buildPncpPublicUrl,
  normalizePncpDetailFiles,
  normalizePncpDetailItems,
  parseNumeroControlePncp,
} from "@/modules/ingestao-pncp/details-parser";
import {
  buildProposalDraftText,
  calculateProposalPricing,
  DEFAULT_PROPOSAL_CHECKLIST,
} from "@/modules/proposta/calculator";
import { buildExportableKitDocument } from "@/modules/proposta/export";

describe("PNCP details parser (sob demanda)", () => {
  it("faz parse válido de numeroControlePNCP removendo zeros à esquerda do sequencial", () => {
    const parsed = parseNumeroControlePncp("18715383000140-1-000042/2026");
    expect(parsed).toEqual({
      cnpj: "18715383000140",
      tipo: "1",
      sequencial: 42,
      ano: 2026,
    });
    expect(buildPncpPublicUrl(parsed!)).toBe(
      "https://pncp.gov.br/app/editais/18715383000140/2026/42",
    );
  });

  it("rejeita numeroControlePNCP malformado ou com tentativa de path traversal", () => {
    expect(parseNumeroControlePncp("../etc/passwd")).toBeNull();
    expect(parseNumeroControlePncp("123-1-10/2026")).toBeNull();
    expect(parseNumeroControlePncp("18715383000140-1-0/2026")).toBeNull();
  });

  it("normaliza itens preservando valores nulos/sigilosos e ordenando por número", () => {
    const items = normalizePncpDetailItems([
      {
        numeroItem: 2,
        descricao: "Serviço de pintura externa",
        quantidade: 120,
        unidadeMedida: "M2",
        valorUnitarioEstimado: 0,
        valorTotal: null,
      },
      {
        numeroItem: 1,
        descricao: "Tinta acrílica fosca 18L",
        quantidade: 10,
        unidadeMedida: "LATA",
        valorUnitarioEstimado: 320.5,
        valorTotal: 3205,
      },
    ]);

    expect(items).toHaveLength(2);
    expect(items[0]?.itemNumber).toBe(1);
    expect(items[0]?.unitValue).toBe(320.5);
    expect(items[1]?.itemNumber).toBe(2);
    expect(items[1]?.unitValue).toBeNull();
    expect(items[1]?.totalValue).toBeNull();
  });

  it("rejeita arquivos com URLs inseguras (javascript:, http:) e deduplica URLs válidas", () => {
    const files = normalizePncpDetailFiles([
      {
        titulo: "Edital Oficial",
        tipoDocumentoNome: "Edital",
        url: "https://pncp.gov.br/pncp-api/v1/orgaos/18715383000140/compras/2026/42/arquivos/1",
      },
      {
        titulo: "Duplicado",
        url: "https://pncp.gov.br/pncp-api/v1/orgaos/18715383000140/compras/2026/42/arquivos/1",
      },
      {
        titulo: "Malicioso",
        url: "javascript:alert(1)",
      },
      {
        titulo: "Inseguro HTTP",
        url: "http://pncp.gov.br/edital.pdf",
      },
    ]);

    expect(files).toHaveLength(1);
    expect(files[0]?.title).toBe("Edital Oficial");
  });
});

describe("Exportação reproduzível do Kit de Proposta", () => {
  it("inclui memória de cálculo completa, checklist e aviso legal de conferência", () => {
    const pricingInputs = {
      directCost: 5000,
      freightCost: 350,
      packagingCost: 120,
      taxRatePercent: 6,
      paymentTermDays: 30,
      monthlyCapitalCostPercent: 1.5,
      targetMarginPercent: 20,
      referenceEstimate: 9000,
    };
    const pricingResult = calculateProposalPricing(pricingInputs);
    const draftText = buildProposalDraftText({
      companyName: "Cia do Pintor MEI",
      companyCnpjFormatted: "55.428.203/0001-75",
      opportunityControl: "18715383000140-1-000042/2026",
      orgaoNome: "Prefeitura de Belo Horizonte",
      objeto: "Pintura de escola municipal",
      suggestedPrice: pricingResult.suggestedPrice,
    });

    const exported = buildExportableKitDocument({
      companyName: "Cia do Pintor MEI",
      companyCnpjFormatted: "55.428.203/0001-75",
      companyLocation: "Belo Horizonte/MG",
      opportunityControl: "18715383000140-1-000042/2026",
      orgaoNome: "Prefeitura de Belo Horizonte",
      objeto: "Pintura de escola municipal",
      officialPortalUrl: "https://pncp.gov.br/app/editais/18715383000140/2026/42",
      pricingInputs,
      pricingResult,
      checklist: DEFAULT_PROPOSAL_CHECKLIST.map((item, idx) => ({
        ...item,
        done: idx === 0,
      })),
      draftText,
      generatedAt: new Date("2026-12-20T18:00:00Z"),
    });

    expect(exported).toContain("MEI ACHOU — KIT DE PROPOSTA E MEMÓRIA DE CÁLCULO");
    expect(exported).toContain("Cia do Pintor MEI");
    expect(exported).toContain("18715383000140-1-000042/2026");
    expect(exported).toContain("[x] Li o edital/aviso oficial completo");
    expect(exported).toContain("[ ] SICAF e certidões");
    expect(exported).toContain("O edital oficial");
  });
});
