import { z } from "zod";
import type { WatchdogReport } from "@/modules/ia/watchdog";

export const aiCopilotOutputSchema = z.object({
  answer: z.string().min(20).max(3000),
  keyPoints: z.array(z.string().min(3).max(300)).min(1).max(6),
  cautions: z.array(z.string().min(3).max(300)).max(6),
  suggestedNextStep: z.string().min(5).max(300),
});

export type AiCopilotStructuredOutput = z.infer<typeof aiCopilotOutputSchema>;

export interface CopilotContextInput {
  question: string;
  company: {
    razaoSocial: string;
    porte: string;
    municipio: string;
    uf: string;
    validDocsCount: number;
    totalDocsCount: number;
  };
  opportunity: {
    numeroControlePncp: string;
    orgaoNome: string;
    municipio: string;
    uf: string;
    objeto: string;
    valorEstimado: number | null;
    dataEncerramento: string | null;
    semaforo: string;
    score: number;
    reasons: string[];
  };
  watchdog: WatchdogReport;
}

export interface CopilotReplyResult extends AiCopilotStructuredOutput {
  mode: "gemini" | "estruturado";
  disclaimer: string;
}

export const COPILOT_DISCLAIMER =
  "Orientação auxiliar baseada nos dados do PNCP e no seu cadastro. Não substitui a leitura integral do edital oficial nem assessoria jurídica.";

export function buildFallbackCopilotReply(
  ctx: CopilotContextInput,
): CopilotReplyResult {
  const q = ctx.question.toLowerCase();
  const pendingDocs = Math.max(
    0,
    ctx.company.totalDocsCount - ctx.company.validDocsCount,
  );
  const valorFmt =
    ctx.opportunity.valorEstimado !== null
      ? ctx.opportunity.valorEstimado.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })
      : "não divulgado/sigiloso";

  const highFlags = ctx.watchdog.flags.filter((f) => f.severity === "alto");
  const cautions = ctx.watchdog.flags
    .slice(0, 4)
    .map((f) => `${f.title}: ${f.actionHint}`);

  if (pendingDocs > 0) {
    cautions.unshift(
      `Você tem ${pendingDocs} certidão(ões) pendente(s) ou vencida(s) na aba Empresa → Certidões.`,
    );
  }

  let answer: string;
  let suggestedNextStep: string;

  if (q.includes("risco") || q.includes("aten") || q.includes("irregular")) {
    answer =
      ctx.watchdog.flags.length === 0
        ? `Na análise objetiva do resumo PNCP de ${ctx.opportunity.orgaoNome}, o Watchdog não detectou sinais críticos automáticos (risco baixo). Ainda assim, confira prazos, exigências de habilitação e anexos diretamente no edital oficial.`
        : `O Watchdog identificou ${ctx.watchdog.flags.length} ponto(s) de atenção (${highFlags.length} de severidade alta) nesta compra de ${ctx.opportunity.orgaoNome}. O foco principal antes de cotar deve ser revisar cada alerta abaixo diretamente no Termo de Referência oficial.`;
    suggestedNextStep =
      "Baixe o edital oficial no PNCP e valide cada ponto sinalizado pelo Watchdog antes de montar o preço.";
  } else if (q.includes("document") || q.includes("certid") || q.includes("habilit")) {
    answer = `Hoje sua empresa (${ctx.company.porte}) está com ${ctx.company.validDocsCount} de ${ctx.company.totalDocsCount} certidões marcadas como válidas. Para participar com segurança em ${ctx.opportunity.orgaoNome}, garanta que a carteira fiscal/trabalhista esteja 100% válida e confira no edital se há exigência de atestado de capacidade técnica.`;
    suggestedNextStep =
      pendingDocs > 0
        ? "Abra Empresa → Certidões para regularizar as pendências antes do encerramento."
        : "Confira no edital oficial a seção de Habilitação Jurídica e Qualificação Técnica.";
  } else if (q.includes("margem") || q.includes("pre") || q.includes("cust")) {
    answer = `Esta compra tem valor estimado de ${valorFmt} em ${ctx.opportunity.municipio}/${ctx.opportunity.uf} (sua sede fica em ${ctx.company.municipio}/${ctx.company.uf}). Considere sempre custo direto, frete/deslocamento até o município, tributos do seu porte (${ctx.company.porte}) e capital de giro pelo prazo médio de pagamento público (30 a 45 dias).`;
    suggestedNextStep =
      "Use a aba Proposta para simular os 3 cenários (Conservador, Competitivo e Agressivo) antes de definir seu piso.";
  } else {
    const verdict =
      ctx.opportunity.semaforo === "vale"
        ? "sinal positivo (Vale participar)"
        : ctx.opportunity.semaforo === "avalie"
          ? "sinal intermediário (Avalie com cuidado)"
          : "sinal de cautela (Ignore / fora dos parâmetros atuais)";
    answer = `Para ${ctx.company.razaoSocial} (${ctx.company.porte}), esta oportunidade de ${ctx.opportunity.orgaoNome} em ${ctx.opportunity.municipio}/${ctx.opportunity.uf} recebeu ${ctx.opportunity.score} pontos e ${verdict}. O valor estimado registrado é ${valorFmt} e o Watchdog classificou o risco de conferência como "${ctx.watchdog.riskLevel}".`;
    suggestedNextStep =
      ctx.opportunity.semaforo === "ignore"
        ? "Revise os motivos do score antes de investir esforço; se fizer sentido operacional, ajuste suas preferências em Gestão → Alertas."
        : "Abra os itens oficiais do PNCP no Radar e gere o rascunho na aba Proposta.";
  }

  const keyPoints = [
    ...ctx.opportunity.reasons.slice(0, 3),
    `Prontidão documental atual: ${ctx.company.validDocsCount}/${ctx.company.totalDocsCount} certidões válidas.`,
  ];

  return {
    answer,
    keyPoints,
    cautions: cautions.slice(0, 5),
    suggestedNextStep,
    mode: "estruturado",
    disclaimer: COPILOT_DISCLAIMER,
  };
}

export function buildCopilotAiPrompts(ctx: CopilotContextInput): {
  systemInstruction: string;
  userPrompt: string;
} {
  return {
    systemInstruction:
      "Você é o Copiloto Start do Mei Achou, especialista em compras públicas brasileiras (Lei 14.133/2021 e LC 123/2006) para MEI, ME, EPP e assessorias. Responda em português do Brasil em JSON estrito com as chaves: answer (string objetiva), keyPoints (array de 2-5 strings), cautions (array de 0-5 strings), suggestedNextStep (string). Baseie-se APENAS nos fatos fornecidos no JSON do usuário; nunca invente cláusulas, datas, valores ou prometa vitória.",
    userPrompt: JSON.stringify(ctx),
  };
}
