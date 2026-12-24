import { describe, expect, it } from "vitest";
import { analyzeOpportunityWatchdog } from "@/modules/ia/watchdog";
import { buildFallbackProposalDraft } from "@/modules/ia/proposal-generator";
import { buildFallbackCopilotReply } from "@/modules/ia/copilot";

describe("Onda 3 — Watchdog de Pontos de Atenção", () => {
  const now = new Date("2026-12-20T12:00:00Z");

  it("detecta prazo exíguo, menção a marca sem similaridade e ausência de exclusividade ME/EPP", () => {
    const report = analyzeOpportunityWatchdog(
      {
        objeto:
          "Aquisição de tintas exclusivamente da marca XYZ com exigência de atestado de capacidade técnica.",
        valorEstimado: 45_000,
        dataEncerramento: "2026-12-22T12:00:00Z", // 2 dias
        exclusivoMeEpp: false,
        linkSistemaOrigem: "https://pncp.gov.br/app/editais/123",
        companyPorte: "ME",
      },
      now,
    );

    expect(report.riskLevel).toBe("alto");
    const codes = report.flags.map((f) => f.code);
    expect(codes).toContain("PRAZO_EXIGUO");
    expect(codes).toContain("POSSIVEL_DIRECIONAMENTO_MARCA");
    expect(codes).toContain("EXIGENCIA_TECNICA_OU_GARANTIA");
    expect(codes).toContain("CONFERIR_EXCLUSIVIDADE_ME_EPP");
  });

  it("sinaliza teto MEI quando valor global ultrapassa R$ 81.000 fora de credenciamento", () => {
    const report = analyzeOpportunityWatchdog(
      {
        objeto: "Reforma completa de prédio municipal",
        valorEstimado: 150_000,
        dataEncerramento: "2027-01-15T12:00:00Z",
        exclusivoMeEpp: false,
        linkSistemaOrigem: "https://pncp.gov.br/app/editais/456",
        companyPorte: "MEI",
      },
      now,
    );

    expect(report.flags.some((f) => f.code === "ACIMA_TETO_MEI")).toBe(true);
  });
});

describe("Onda 3 — Gerador de Proposta Estruturada e Copiloto Start", () => {
  it("gera carta e proposta comercial sem inventar preço quando sugerido é nulo", () => {
    const draft = buildFallbackProposalDraft({
      company: {
        razaoSocial: "Pinturas Minas ME",
        cnpj: "11222333000181",
        porte: "ME",
        municipio: "Belo Horizonte",
        uf: "MG",
        cnaes: ["Serviços de pintura de edifícios em geral"],
      },
      opportunity: {
        numeroControlePncp: "18715383000140-1-000010/2026",
        orgaoNome: "Prefeitura de Contagem",
        municipio: "Contagem",
        uf: "MG",
        objeto: "Serviços de pintura predial em escolas municipais",
        valorEstimado: null,
        dataEncerramento: "2027-01-20T12:00:00Z",
      },
      items: [
        {
          itemNumber: 1,
          description: "Pintura acrílica interna",
          quantity: 500,
          unit: "m²",
          unitValue: 28,
        },
      ],
      suggestedPrice: null,
    });

    expect(draft.mode).toBe("estruturado");
    expect(draft.cartaApresentacao).toContain("Pinturas Minas ME");
    expect(draft.propostaComercial).toContain("PREENCHER");
    expect(draft.propostaComercial).toContain("Pintura acrílica interna");
    expect(draft.disclaimer).toContain("edital oficial");
  });

  it("responde no Copiloto Start incorporando certidões pendentes e alertas do Watchdog", () => {
    const watchdog = analyzeOpportunityWatchdog(
      {
        objeto: "Serviços de pintura escolar",
        valorEstimado: 30_000,
        dataEncerramento: "2026-12-22T12:00:00Z",
        exclusivoMeEpp: true,
        linkSistemaOrigem: "https://pncp.gov.br/app/editais/789",
        companyPorte: "MEI",
      },
      new Date("2026-12-20T12:00:00Z"),
    );

    const reply = buildFallbackCopilotReply({
      question: "Quais riscos existem neste edital?",
      company: {
        razaoSocial: "Carlos Pintor MEI",
        porte: "MEI",
        municipio: "Belo Horizonte",
        uf: "MG",
        validDocsCount: 3,
        totalDocsCount: 5,
      },
      opportunity: {
        numeroControlePncp: "18715383000140-1-000011/2026",
        orgaoNome: "Prefeitura de Betim",
        municipio: "Betim",
        uf: "MG",
        objeto: "Serviços de pintura escolar",
        valorEstimado: 30_000,
        dataEncerramento: "2026-12-22T12:00:00Z",
        semaforo: "vale",
        score: 84,
        reasons: ["Combina com seu CNAE."],
      },
      watchdog,
    });

    expect(reply.mode).toBe("estruturado");
    expect(reply.answer).toContain("Watchdog");
    expect(reply.cautions.some((c) => c.includes("certidão"))).toBe(true);
  });
});
