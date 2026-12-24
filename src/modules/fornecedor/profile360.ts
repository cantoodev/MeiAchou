export interface BrasilApiEnrichment {
  opcaoPeloSimples: boolean | null;
  dataOpcaoSimples: string | null;
  opcaoPeloMei: boolean | null;
  dataOpcaoMei: string | null;
  naturezaJuridica: string | null;
  capitalSocial: number | null;
  dataInicioAtividade: string | null;
  qsaCount: number;
  regimeTributarioLabel: string;
}

export interface Readiness360Input {
  situacaoCadastral: string;
  porte: string;
  cnaeCount: number;
  validDocsCount: number;
  totalDocsCount: number;
  submittedMatchesCount: number;
  wonMatchesCount: number;
  activeContractsCount: number;
  sanctionsCount: number | null;
}

export interface Readiness360Pillar {
  key: "cadastro" | "certidoes" | "radar" | "execucao";
  label: string;
  score: number;
  maxScore: number;
  summary: string;
}

export interface Readiness360Result {
  totalScore: number;
  level: "pronto" | "avancado" | "em_preparacao";
  pillars: Readiness360Pillar[];
  nextActions: string[];
}

function asOptionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asOptionalBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  return null;
}

function asOptionalNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value;
  }
  return null;
}

export function deriveRegimeTributarioLabel(
  opcaoPeloMei: boolean | null,
  opcaoPeloSimples: boolean | null,
  porte?: string | null,
): string {
  if (opcaoPeloMei === true || porte === "MEI") {
    return "MEI (SIMEI / Simples Nacional)";
  }
  if (opcaoPeloSimples === true) {
    return "Optante pelo Simples Nacional";
  }
  if (opcaoPeloSimples === false) {
    return "Não optante pelo Simples Nacional";
  }
  return "Regime não informado na consulta pública";
}

export function parseBrasilApiEnrichment(
  raw: unknown,
  fallbackPorte?: string | null,
): BrasilApiEnrichment | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const opcaoPeloSimples = asOptionalBoolean(obj.opcao_pelo_simples);
  const dataOpcaoSimples = asOptionalString(obj.data_opcao_pelo_simples);
  const opcaoPeloMei = asOptionalBoolean(obj.opcao_pelo_mei);
  const dataOpcaoMei = asOptionalString(obj.data_opcao_pelo_mei);
  const naturezaJuridica = asOptionalString(obj.natureza_juridica);
  const capitalSocial = asOptionalNumber(obj.capital_social);
  const dataInicioAtividade = asOptionalString(obj.data_inicio_atividade);
  const qsaCount = Array.isArray(obj.qsa) ? obj.qsa.length : 0;

  return {
    opcaoPeloSimples,
    dataOpcaoSimples,
    opcaoPeloMei,
    dataOpcaoMei,
    naturezaJuridica,
    capitalSocial,
    dataInicioAtividade,
    qsaCount,
    regimeTributarioLabel: deriveRegimeTributarioLabel(
      opcaoPeloMei,
      opcaoPeloSimples,
      fallbackPorte,
    ),
  };
}

export function computeReadiness360Score(input: Readiness360Input): Readiness360Result {
  const isAtiva = input.situacaoCadastral.trim().toUpperCase().includes("ATIVA");
  const hasSanctions = input.sanctionsCount !== null && input.sanctionsCount > 0;

  let cadastroScore = 0;
  if (isAtiva) cadastroScore += 20;
  if (!hasSanctions) cadastroScore += 5;

  const docsRatio =
    input.totalDocsCount > 0 ? input.validDocsCount / input.totalDocsCount : 0;
  const certidoesScore = Math.round(docsRatio * 35);

  const radarScore =
    input.cnaeCount >= 3 ? 20 : input.cnaeCount >= 1 ? 15 : 0;

  let execucaoScore = 0;
  if (input.submittedMatchesCount > 0) execucaoScore += 8;
  if (input.wonMatchesCount > 0) execucaoScore += 6;
  if (input.activeContractsCount > 0) execucaoScore += 6;

  const totalScore = Math.min(
    100,
    cadastroScore + certidoesScore + radarScore + execucaoScore,
  );

  const level: Readiness360Result["level"] =
    totalScore >= 75 ? "pronto" : totalScore >= 45 ? "avancado" : "em_preparacao";

  const nextActions: string[] = [];
  if (!isAtiva) {
    nextActions.push(
      "Regularize a situação cadastral do CNPJ na Receita Federal antes de enviar propostas.",
    );
  }
  if (hasSanctions) {
    nextActions.push(
      "Verifique o apontamento no CEIS/CNEP no Portal da Transparência antes de participar.",
    );
  }
  if (input.validDocsCount < input.totalDocsCount) {
    nextActions.push(
      `Atualize as certidões pendentes (${input.validDocsCount}/${input.totalDocsCount} válidas hoje) para evitar inabilitação.`,
    );
  }
  if (input.submittedMatchesCount === 0) {
    nextActions.push(
      "Registre sua primeira proposta enviada no Radar ou Kanban para acompanhar conversão.",
    );
  }
  if (input.wonMatchesCount > 0 && input.activeContractsCount === 0) {
    nextActions.push(
      "Promova suas vitórias para o Tracker de Contratos para controlar vigência e saldo.",
    );
  }

  return {
    totalScore,
    level,
    pillars: [
      {
        key: "cadastro",
        label: "Cadastro & Integridade",
        score: cadastroScore,
        maxScore: 25,
        summary: isAtiva
          ? `CNPJ ativo (${input.porte}).`
          : `Situação cadastral: ${input.situacaoCadastral}.`,
      },
      {
        key: "certidoes",
        label: "Carteira de Certidões",
        score: certidoesScore,
        maxScore: 35,
        summary: `${input.validDocsCount} de ${input.totalDocsCount} certidões válidas.`,
      },
      {
        key: "radar",
        label: "Cobertura de CNAEs",
        score: radarScore,
        maxScore: 20,
        summary: `${input.cnaeCount} CNAE(s) mapeado(s) no motor de matching.`,
      },
      {
        key: "execucao",
        label: "Histórico & Contratos",
        score: execucaoScore,
        maxScore: 20,
        summary: `${input.submittedMatchesCount} proposta(s), ${input.wonMatchesCount} vitória(s), ${input.activeContractsCount} contrato(s).`,
      },
    ],
    nextActions,
  };
}
