import type {
  CompanyLookupResult,
  ReadinessDiagnosis,
  ReadinessItem,
} from "./types";

export interface DeclaredDocumentState {
  sicaf?: "valid" | "expired" | "pending";
  cndFederal?: "valid" | "expired" | "pending";
  cndEstadual?: "valid" | "expired" | "pending";
  cndMunicipal?: "valid" | "expired" | "pending";
  fgts?: "valid" | "expired" | "pending";
}

/**
 * Motor determinístico de diagnóstico de prontidão para compras públicas.
 * Mesma entrada sempre gera a mesma pontuação e os mesmos itens faltantes com links oficiais.
 */
export function calculateReadinessDiagnosis(
  company: CompanyLookupResult,
  docs: DeclaredDocumentState = {},
): ReadinessDiagnosis {
  const isActive = company.situacaoCadastral === "ATIVA";
  const isSmallBusiness =
    company.porte === "MEI" || company.porte === "ME" || company.porte === "EPP";
  const hasCnaes = company.cnaes.length > 0;
  const inInitialScopeMg = company.uf === "MG";

  const items: ReadinessItem[] = [
    {
      id: "situacao_cadastral",
      title: "Situação cadastral ativa na Receita Federal",
      status: isActive ? "ok" : "pendente",
      impactPoints: 25,
      actionLabel: "Consultar comprovante de inscrição",
      officialUrl: "https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/cnpjreva_solicitacao.asp",
      detail: isActive
        ? "CNPJ ativo e apto a iniciar habilitação."
        : `Situação atual: ${company.situacaoCadastral}. Regularize antes de enviar propostas.`,
    },
    {
      id: "enquadramento_porte",
      title: "Enquadramento MEI / ME / EPP",
      status: isSmallBusiness ? "ok" : "atencao",
      impactPoints: 15,
      actionLabel: "Ver benefícios da LC 123/2006",
      officialUrl: "https://www.gov.br/compras/pt-br",
      detail: isSmallBusiness
        ? `Porte ${company.porte}: elegível a contratações exclusivas de até R$ 80 mil e preferência de empate.`
        : "Empresa fora do recorte MEI/ME/EPP; ainda pode disputar, mas sem exclusividade de pequeno porte.",
    },
    {
      id: "cnaes_mapeaveis",
      title: "Atividades (CNAEs) compatíveis com compras públicas",
      status: hasCnaes ? "ok" : "pendente",
      impactPoints: 10,
      actionLabel: "Conferir CNAEs no Portal do Empreendedor",
      officialUrl: "https://www.gov.br/empresas-e-negocios/pt-br/empreendedor",
      detail: hasCnaes
        ? `${company.cnaes.length} CNAE(s) identificado(s) para cruzamento com o PNCP.`
        : "Nenhum CNAE retornado; verifique o cadastro do CNPJ.",
    },
    {
      id: "sicaf",
      title: "Cadastro no SICAF (Compras.gov.br)",
      status: docs.sicaf === "valid" ? "ok" : "pendente",
      impactPoints: 20,
      actionLabel: "Acessar SICAF oficial",
      officialUrl: "https://www3.comprasnet.gov.br/sicaf-web/index.jsf",
      detail:
        docs.sicaf === "valid"
          ? "SICAF marcado como regular."
          : "Obrigatório para a maioria das dispensas e pregões no Compras.gov.br.",
    },
    {
      id: "cnd_federal",
      title: "Certidão Negativa Federal (Receita / PGFN)",
      status: docs.cndFederal === "valid" ? "ok" : "pendente",
      impactPoints: 10,
      actionLabel: "Emitir certidão na Receita",
      officialUrl: "https://solucoes.receita.fazenda.gov.br/Servicos/certidaointernet/PJ/Emitir",
      detail:
        docs.cndFederal === "valid"
          ? "Certidão federal marcada como válida."
          : "Exigida em praticamente todas as compras públicas; emissão gratuita online.",
    },
    {
      id: "cnd_estadual_municipal",
      title: "Regularidade Estadual (SEF/MG) e Municipal",
      status:
        docs.cndEstadual === "valid" && docs.cndMunicipal === "valid"
          ? "ok"
          : "pendente",
      impactPoints: 10,
      actionLabel: "Consultar SEF/MG",
      officialUrl: "https://www2.fazenda.mg.gov.br/sol/",
      detail:
        docs.cndEstadual === "valid" && docs.cndMunicipal === "valid"
          ? "Certidões estadual e municipal marcadas como válidas."
          : "Prefeituras e órgãos estaduais cobram CND estadual e municipal válidas na habilitação.",
    },
    {
      id: "fgts",
      title: "Regularidade do FGTS (CRF Caixa)",
      status: docs.fgts === "valid" ? "ok" : "pendente",
      impactPoints: 10,
      actionLabel: "Consultar CRF na Caixa",
      officialUrl: "https://consulta-crf.caixa.gov.br/consultacrf/pages/consultaEmpregador.jsf",
      detail:
        docs.fgts === "valid"
          ? "CRF do FGTS marcada como válida."
          : "Necessária mesmo para MEI sem funcionário; a emissão é imediata.",
    },
  ];

  const earned = items.reduce((acc, item) => {
    if (item.status === "ok") return acc + item.impactPoints;
    if (item.status === "atencao") return acc + Math.floor(item.impactPoints / 2);
    return acc;
  }, 0);

  const score = Math.max(0, Math.min(100, earned));
  const missingCount = items.filter((i) => i.status !== "ok").length;

  const level: ReadinessDiagnosis["level"] =
    score >= 80 ? "pronta" : score >= 50 ? "quase_pronta" : "precisa_ajustes";

  const summary = inInitialScopeMg
    ? `Sua empresa está ${score}% pronta para disputar compras públicas em ${company.municipio}/${company.uf}.`
    : `Sua empresa está ${score}% pronta. Nosso beta atual monitora Minas Gerais; você já pode organizar sua prontidão e entrar na lista do seu estado.`;

  return {
    score,
    level,
    inInitialScopeMg,
    summary,
    missingCount,
    items,
  };
}
