export type WatchdogSeverity = "alto" | "atencao" | "info";

export interface WatchdogFlag {
  code: string;
  severity: WatchdogSeverity;
  title: string;
  detail: string;
  legalBasis: string;
  actionHint: string;
}

export interface WatchdogInput {
  objeto: string;
  valorEstimado: number | null;
  dataEncerramento: string | null;
  exclusivoMeEpp?: boolean | null;
  linkSistemaOrigem?: string | null;
  companyPorte?: string | null;
}

export interface WatchdogReport {
  riskLevel: "baixo" | "atencao" | "alto";
  attentionScore: number; // 0 = limpo, 100 = muitos pontos de conferência
  flags: WatchdogFlag[];
  checkedAtIso: string;
  disclaimer: string;
}

const MS_PER_DAY = 86_400_000;
const MEI_ANNUAL_CAP_BRL = 81_000;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function analyzeOpportunityWatchdog(
  input: WatchdogInput,
  now: Date = new Date(),
): WatchdogReport {
  const flags: WatchdogFlag[] = [];
  const normObj = normalizeText(input.objeto);

  // 1. Prazo de encerramento exíguo
  if (input.dataEncerramento) {
    const closeDate = new Date(input.dataEncerramento);
    if (!Number.isNaN(closeDate.getTime())) {
      const daysLeft = Math.ceil((closeDate.getTime() - now.getTime()) / MS_PER_DAY);
      if (daysLeft < 0) {
        flags.push({
          code: "PRAZO_ENCERRADO",
          severity: "alto",
          title: "Prazo de proposta aparentemente encerrado",
          detail: `A data de encerramento registrada no PNCP venceu há ${Math.abs(daysLeft)} dia(s).`,
          legalBasis: "Conferência de cronograma (Lei 14.133/2021, art. 55)",
          actionHint: "Verifique no portal oficial se houve prorrogação ou retificação do edital.",
        });
      } else if (daysLeft <= 2) {
        flags.push({
          code: "PRAZO_EXIGUO",
          severity: "alto",
          title: `Prazo muito curto para envio (${daysLeft} dia${daysLeft === 1 ? "" : "s"})`,
          detail: "Janela reduzida aumenta o risco de erro em planilhas, certidões ou anexos obrigatórios.",
          legalBasis: "Prazos mínimos de divulgação (Lei 14.133/2021, art. 55)",
          actionHint: "Priorize a conferência de certidões e habilitação imediatamente antes de cotar.",
        });
      } else if (daysLeft <= 5) {
        flags.push({
          code: "PRAZO_CURTO",
          severity: "atencao",
          title: `Encerramento próximo (${daysLeft} dias)`,
          detail: "Há poucos dias úteis para esclarecimentos ou impugnação de cláusulas restritivas.",
          legalBasis: "Pedido de esclarecimento até 3 dias úteis antes (Lei 14.133/2021, art. 164)",
          actionHint: "Se houver dúvida técnica no Termo de Referência, protocole esclarecimento hoje.",
        });
      }
    }
  } else {
    flags.push({
      code: "PRAZO_NAO_INFORMADO",
      severity: "atencao",
      title: "Data de encerramento não informada no resumo PNCP",
      detail: "O resumo ingerido não trouxe a data limite de envio de propostas.",
      legalBasis: "Publicidade do instrumento convocatório (Lei 14.133/2021, art. 54)",
      actionHint: "Abra o edital oficial no PNCP para confirmar a data e o horário da sessão.",
    });
  }

  // 2. Indicação de marca sem cláusula de similaridade/equivalência
  const mentionsBrand =
    /\b(marca|fabricante|exclusivamente da marca|somente marca)\b/.test(normObj);
  const allowsEquivalent =
    /\b(similar|equivalente|ou superior|referencia|padrao de qualidade)\b/.test(normObj);
  if (mentionsBrand && !allowsEquivalent) {
    flags.push({
      code: "POSSIVEL_DIRECIONAMENTO_MARCA",
      severity: "alto",
      title: "Menção a marca sem termo de equivalência no resumo",
      detail:
        "O texto cita marca/fabricante sem mencionar expressamente 'equivalente', 'similar' ou 'de melhor qualidade'.",
      legalBasis: "Vedação à indicação injustificada de marca (Lei 14.133/2021, art. 41, I)",
      actionHint:
        "Confira o Termo de Referência completo; se não houver justificativa técnica formal, cabe pedido de esclarecimento.",
    });
  }

  // 3. Exigências técnicas ou garantias que impactam MEI/ME
  const hasHeavyRequirement =
    /\b(atestado de capacidade tecnica|acervo tecnico|crea|cau|caucao|garantia de proposta|seguro garantia|balanco patrimonial)\b/.test(
      normObj,
    );
  if (hasHeavyRequirement) {
    flags.push({
      code: "EXIGENCIA_TECNICA_OU_GARANTIA",
      severity: "atencao",
      title: "Sinal de exigência técnica, registro de conselho ou garantia",
      detail:
        "O objeto menciona atestado técnico, registro profissional (CREA/CAU), garantia ou balanço.",
      legalBasis: "Habilitação técnica e econômico-financeira (Lei 14.133/2021, arts. 67 e 69)",
      actionHint:
        "Confirme no edital se sua empresa possui os atestados/registros exigidos antes de investir tempo na cotação.",
    });
  }

  // 4. Benefício ME/EPP até R$ 80 mil (LC 123/2006)
  if (
    input.valorEstimado !== null &&
    input.valorEstimado > 0 &&
    input.valorEstimado <= 80_000 &&
    input.exclusivoMeEpp === false
  ) {
    flags.push({
      code: "CONFERIR_EXCLUSIVIDADE_ME_EPP",
      severity: "atencao",
      title: "Valor até R$ 80 mil sem marcação de exclusividade ME/EPP",
      detail:
        "Contratações até R$ 80.000,00 em regra devem ser destinadas exclusivamente a ME/EPP/MEI, salvo exceções legais.",
      legalBasis: "Tratamento diferenciado ME/EPP (LC 123/2006, art. 48, I)",
      actionHint:
        "Verifique no edital se o benefício foi aplicado corretamente ou se há justificativa para ampla concorrência.",
    });
  }

  // 5. Orçamento sigiloso / valor não informado ou teto MEI
  const isCredenciamento = /\b(credenciamento|chamamento)\b/.test(normObj);
  if (input.valorEstimado === null) {
    flags.push({
      code: "VALOR_NAO_DIVULGADO",
      severity: "info",
      title: "Valor estimado ausente ou sigiloso",
      detail:
        "O PNCP não exibe valor estimado aberto; a precificação precisa partir da sua planilha de custos reais.",
      legalBasis: "Orçamento sigiloso motivado (Lei 14.133/2021, art. 24)",
      actionHint:
        "Use a aba Proposta (Simulador de 3 Cenários) para calcular preço mínimo seguro com impostos e frete.",
    });
  } else if (
    input.companyPorte === "MEI" &&
    !isCredenciamento &&
    input.valorEstimado > MEI_ANNUAL_CAP_BRL
  ) {
    flags.push({
      code: "ACIMA_TETO_MEI",
      severity: "alto",
      title: "Valor global acima do limite anual do MEI (R$ 81.000)",
      detail: `O valor estimado (R$ ${input.valorEstimado.toLocaleString("pt-BR")}) supera o teto anual de faturamento do MEI.`,
      legalBasis: "Limite de receita bruta do MEI (LC 123/2006, art. 18-A)",
      actionHint:
        "Verifique se a disputa é por itens/lotes menores ou se exigiria desenquadramento para ME.",
    });
  }

  // 6. Link de origem ausente
  if (!input.linkSistemaOrigem) {
    flags.push({
      code: "LINK_ORIGEM_AUSENTE",
      severity: "info",
      title: "Link direto do sistema de origem não informado",
      detail: "O registro não trouxe URL direta da plataforma de disputa.",
      legalBasis: "Consulta oficial no Portal Nacional de Contratações Públicas",
      actionHint: "Acesse pelo número de controle diretamente em pncp.gov.br para baixar o edital.",
    });
  }

  const rawPoints = flags.reduce(
    (acc, f) => acc + (f.severity === "alto" ? 35 : f.severity === "atencao" ? 18 : 8),
    0,
  );
  const attentionScore = Math.min(100, rawPoints);

  const hasAlto = flags.some((f) => f.severity === "alto");
  const hasAtencao = flags.some((f) => f.severity === "atencao");
  const riskLevel: WatchdogReport["riskLevel"] = hasAlto
    ? "alto"
    : hasAtencao
      ? "atencao"
      : "baixo";

  return {
    riskLevel,
    attentionScore,
    flags,
    checkedAtIso: now.toISOString(),
    disclaimer:
      "Alertas objetivos baseados nos metadados do PNCP para orientar sua leitura. O texto integral do edital oficial sempre prevalece.",
  };
}
