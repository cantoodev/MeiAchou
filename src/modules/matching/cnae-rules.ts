import type { OpportunityNature } from "@/modules/ingestao-pncp/types";
import type { CnaeTermRule } from "./types";

/**
 * Normaliza texto para comparação determinística (sem acentos, minúsculas, espaços simples).
 */
export function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s/.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Matching por fronteira de palavra/expressão inteira.
 * Evita falsos positivos de substring (ex.: "eletrico" dentro de palavras ou expressões fora de contexto).
 */
export function containsWholeTerm(normalizedText: string, term: string): boolean {
  const cleanTerm = normalizeForMatch(term);
  if (!cleanTerm || !normalizedText) return false;
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(cleanTerm)}(?:$|[^a-z0-9])`);
  return pattern.test(normalizedText);
}

const MIXED_CUES = [
  "fornecimento e instalacao",
  "fornecimento com instalacao",
  "com fornecimento de material",
  "com fornecimento de pecas",
  "servico com material",
  "servicos com fornecimento",
  "aquisicao e instalacao",
] as const;

const MATERIAL_CUES = [
  "aquisicao de",
  "fornecimento de",
  "fornecimento parcelado",
  "compra de",
  "registro de precos para aquisicao",
  "registro de precos para fornecimento",
  "material eletrico",
  "materiais eletricos",
  "material hidraulico",
  "material de escritorio",
  "material de expediente",
  "material de limpeza",
  "generos alimenticios",
  "suprimentos de informatica",
] as const;

const SERVICE_CUES = [
  "contratacao de servico",
  "contratacao de servicos",
  "prestacao de servico",
  "prestacao de servicos",
  "execucao de servico",
  "execucao de servicos",
  "manutencao preventiva",
  "manutencao corretiva",
  "manutencao predial",
  "manutencao eletrica",
  "manutencao hidraulica",
  "mao de obra",
  "servico de pintura",
  "servicos de pintura",
  "reforma predial",
  "pequenos reparos",
  "instalacao eletrica",
  "instalacao hidraulica",
  "dedetizacao",
  "desratizacao",
  "controle de pragas",
  "rocada",
  "poda de arvores",
  "limpeza predial",
  "conservacao predial",
  "locacao de",
] as const;

/**
 * Classifica o objeto do PNCP em `material`, `servico`, `misto` ou `indefinido`
 * para impedir que compras de material caiam em prestadores de serviço e vice-versa.
 */
export function classifyOpportunityNature(objeto: string): OpportunityNature {
  const norm = normalizeForMatch(objeto);
  if (!norm) return "indefinido";

  if (MIXED_CUES.some((cue) => containsWholeTerm(norm, cue))) {
    return "misto";
  }

  const hasMaterial = MATERIAL_CUES.some((cue) => containsWholeTerm(norm, cue));
  const hasService = SERVICE_CUES.some((cue) => containsWholeTerm(norm, cue));

  if (hasMaterial && hasService) return "misto";
  if (hasMaterial) return "material";
  if (hasService) return "servico";
  return "indefinido";
}

/**
 * Ruídos reais observados em amostras do PNCP de MG que geram falsos positivos
 * em buscas simples por palavra-chave.
 */
const GLOBAL_NEGATIVE_TERMS = [
  "trio eletrico",
  "caminhao trio eletrico",
  "locacao de trio eletrico",
  "veiculo eletrico",
  "carro eletrico",
  "motocicleta eletrica",
  "bicicleta eletrica",
  "patinete eletrico",
  "cadeira de rodas eletrica",
  "pavimentacao asfaltica",
  "construcao de ponte",
  "viaduto",
  "barragem",
  "aeronave",
  "helicoptero",
  "tomografo",
  "ressonancia magnetica",
  "medicamento oncologico",
  "show artistico",
  "apresentacao musical",
] as const;

/**
 * Tabela curada inicial dos 2 segmentos prioritários de MG, com separação
 * explícita entre `servico` e `material`.
 */
export const DEFAULT_CNAE_TERM_RULES: readonly CnaeTermRule[] = [
  // =========================================================================
  // Segmento 1: Manutenção, reparos e pintura (SERVIÇOS)
  // =========================================================================
  {
    cnaeCode: "4330404",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "pintura predial",
      "servico de pintura",
      "servicos de pintura",
      "pintura de fachada",
      "pintura interna",
      "pintura externa",
      "impermeabilizacao",
      "manutencao predial",
      "reparo de fachada",
    ],
    negativeTerms: [
      ...GLOBAL_NEGATIVE_TERMS,
      "pintura viaria",
      "sinalizacao horizontal",
      "pintura automotiva",
      "aquisicao de tintas",
      "fornecimento de tintas",
    ],
  },
  {
    cnaeCode: "4321500",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "instalacao eletrica",
      "instalacoes eletricas",
      "manutencao eletrica",
      "reparo eletrico",
      "quadro eletrico",
      "iluminacao predial",
      "eletricista",
      "manutencao predial",
    ],
    negativeTerms: [
      ...GLOBAL_NEGATIVE_TERMS,
      "material eletrico",
      "materiais eletricos",
      "subestacao 138kv",
      "linha de transmissao",
      "usina fotovoltaica",
      "iluminacao publica municipal",
    ],
  },
  {
    cnaeCode: "4322301",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "instalacao hidraulica",
      "manutencao hidraulica",
      "reparo hidraulico",
      "bombeiro hidraulico",
      "reparo hidrossanitario",
      "desentupimento",
      "limpeza de caixa d agua",
    ],
    negativeTerms: [
      ...GLOBAL_NEGATIVE_TERMS,
      "material hidraulico",
      "materiais hidraulicos",
      "estacao de tratamento de esgoto",
    ],
  },
  {
    cnaeCode: "4322302",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "manutencao de ar condicionado",
      "instalacao de ar condicionado",
      "higienizacao de ar condicionado",
      "climatizacao",
      "manutencao preventiva split",
      "pmoc",
    ],
    negativeTerms: [
      ...GLOBAL_NEGATIVE_TERMS,
      "aquisicao de ar condicionado",
      "chiller industrial",
    ],
  },
  {
    cnaeCode: "4399103",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "manutencao predial",
      "pequenos reparos",
      "reforma predial",
      "servico de alvenaria",
      "reparo de telhado",
      "manutencao de calha",
      "pedreiro",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS, "obra de arte especial", "terraplenagem"],
  },
  {
    cnaeCode: "2542000",
    segment: "manutencao_reparos_pintura",
    nature: "misto",
    positiveTerms: [
      "serralheria",
      "grade metalica",
      "portao metalico",
      "esquadria metalica",
      "estrutura metalica",
      "servico de solda",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS],
  },
  {
    cnaeCode: "8130300",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "jardinagem",
      "rocada",
      "poda de arvores",
      "capina",
      "manutencao de areas verdes",
      "paisagismo",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS, "reflorestamento industrial"],
  },
  {
    cnaeCode: "8121400",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "limpeza predial",
      "conservacao predial",
      "higienizacao predial",
      "lavagem de caixa d agua",
      "limpeza de vidros",
    ],
    negativeTerms: [
      ...GLOBAL_NEGATIVE_TERMS,
      "material de limpeza",
      "coleta de residuos hospitalares",
    ],
  },
  {
    cnaeCode: "8122200",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "dedetizacao",
      "desratizacao",
      "controle de pragas",
      "sanitizacao",
      "desinsetizacao",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS],
  },
  {
    cnaeCode: "9511800",
    segment: "manutencao_reparos_pintura",
    nature: "servico",
    positiveTerms: [
      "manutencao de computadores",
      "suporte tecnico de informatica",
      "manutencao de impressoras",
      "reparo de notebooks",
    ],
    negativeTerms: [
      ...GLOBAL_NEGATIVE_TERMS,
      "aquisicao de computadores",
      "datacenter tier",
    ],
  },

  // =========================================================================
  // Segmento 2: Fornecedores recorrentes (MATERIAIS)
  // =========================================================================
  {
    cnaeCode: "4761003",
    segment: "fornecedores_recorrentes",
    nature: "material",
    positiveTerms: [
      "material de escritorio",
      "papelaria",
      "papel a4",
      "material de expediente",
      "caneta esferografica",
      "caderno",
      "toner",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS],
  },
  {
    cnaeCode: "4789005",
    segment: "fornecedores_recorrentes",
    nature: "material",
    positiveTerms: [
      "material de limpeza",
      "produtos de limpeza",
      "produtos de higiene",
      "saneantes",
      "desinfetante",
      "papel higienico",
      "detergente",
      "saco de lixo",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS, "limpeza predial", "terceirizacao de limpeza"],
  },
  {
    cnaeCode: "4712100",
    segment: "fornecedores_recorrentes",
    nature: "material",
    positiveTerms: [
      "generos alimenticios",
      "cafe em po",
      "acucar cristal",
      "agua mineral",
      "coffee break",
      "copa e cozinha",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS, "merenda escolar em larga escala"],
  },
  {
    cnaeCode: "4751201",
    segment: "fornecedores_recorrentes",
    nature: "material",
    positiveTerms: [
      "suprimentos de informatica",
      "perifericos de informatica",
      "cartucho de tinta",
      "toner",
      "teclado e mouse",
      "cabo de rede",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS, "manutencao de computadores"],
  },
  {
    cnaeCode: "4744001",
    segment: "fornecedores_recorrentes",
    nature: "material",
    positiveTerms: [
      "material eletrico",
      "materiais eletricos",
      "material hidraulico",
      "ferragens",
      "ferramentas",
      "lampada led",
      "fechadura",
    ],
    negativeTerms: [
      ...GLOBAL_NEGATIVE_TERMS,
      "manutencao eletrica",
      "instalacao eletrica",
      "prestacao de servico",
    ],
  },
  {
    cnaeCode: "4741500",
    segment: "fornecedores_recorrentes",
    nature: "material",
    positiveTerms: [
      "tintas",
      "verniz",
      "massa corrida",
      "rolo de pintura",
      "solvente",
      "material para pintura",
    ],
    negativeTerms: [...GLOBAL_NEGATIVE_TERMS, "servico de pintura", "pintura predial"],
  },
];

export function resolveRulesForCompanyCnaes(
  companyCnaeCodes: readonly string[],
  customRules: readonly CnaeTermRule[] = [],
): CnaeTermRule[] {
  const byCode = new Map<string, CnaeTermRule>();
  for (const rule of DEFAULT_CNAE_TERM_RULES) {
    byCode.set(rule.cnaeCode, rule);
  }
  for (const custom of customRules) {
    byCode.set(custom.cnaeCode, custom);
  }

  const matched: CnaeTermRule[] = [];
  for (const rawCode of companyCnaeCodes) {
    const clean = rawCode.replace(/\D/g, "").padStart(7, "0").slice(0, 7);
    const rule = byCode.get(clean);
    if (rule) matched.push(rule);
  }
  return matched;
}

const CNAE_STOPWORDS = new Set([
  "comercio",
  "varejista",
  "atacadista",
  "servico",
  "servicos",
  "atividade",
  "atividades",
  "outro",
  "outros",
  "outra",
  "outras",
  "exceto",
  "especializado",
  "especializados",
  "especializada",
  "especializadas",
  "especificado",
  "especificados",
  "especificada",
  "especificadas",
  "anteriormente",
  "geral",
  "gerais",
  "prestacao",
  "para",
  "pelo",
  "pela",
  "pelos",
  "pelas",
  "como",
  "sobre",
  "entre",
  "atraves",
  "tipo",
  "tipos",
  "forma",
  "formas",
  "artigo",
  "artigos",
  "produto",
  "produtos",
  "material",
  "materiais",
  "equipamento",
  "equipamentos",
  "aparelho",
  "aparelhos",
  "peca",
  "pecas",
  "acessorio",
  "acessorios",
  "fabricacao",
  "producao",
  "instalacao",
  "manutencao",
  "reparacao",
  "reparo",
  "obras",
  "obra",
  "nao",
  "sem",
  "com",
  "por",
  "dos",
  "das",
  "nos",
  "nas",
  "que",
  "uso",
  "novo",
  "novos",
  "usado",
  "usados",
  "proprio",
  "proprios",
  "terceiro",
  "terceiros",
  "inclusive",
  "exclusivamente",
  "predominancia",
]);

/**
 * Extrai termos relevantes das descrições oficiais dos CNAEs da Receita Federal
 * para empresas cujos CNAEs ainda não estão na tabela curada.
 */
export function extractDynamicTermsFromCnaeDescriptions(
  descriptions: readonly string[],
): string[] {
  const terms = new Set<string>();

  for (const raw of descriptions) {
    const norm = normalizeForMatch(raw);
    if (!norm) continue;

    const words = norm
      .split(/[\s/.-]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 4 && !/^[0-9]+$/.test(w) && !CNAE_STOPWORDS.has(w));

    for (const w of words) {
      terms.add(w);
    }

    // Também captura pares consecutivos significativos (ex.: "energia solar", "ar condicionado")
    for (let i = 0; i < words.length - 1; i += 1) {
      const a = words[i];
      const b = words[i + 1];
      if (a && b && a !== b) {
        terms.add(`${a} ${b}`);
      }
    }
  }

  return Array.from(terms).slice(0, 30);
}
