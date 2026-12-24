export type JurisprudenceTopic =
  | "me_epp"
  | "habilitacao"
  | "edital_marca"
  | "dispensa_arp"
  | "prazos_recursos";

export interface CuratedJurisprudenceItem {
  id: string;
  reference: string;
  organ: "TCU" | "Legislação Federal";
  topic: JurisprudenceTopic;
  topicLabel: string;
  title: string;
  summary: string;
  practicalTip: string;
  tags: string[];
  officialUrl: string;
}

export const CURATED_JURISPRUDENCE_LIBRARY: readonly CuratedJurisprudenceItem[] = [
  {
    id: "lc123-art48-i",
    reference: "LC nº 123/2006, Art. 48, I",
    organ: "Legislação Federal",
    topic: "me_epp",
    topicLabel: "Benefícios ME / EPP / MEI",
    title: "Licitação exclusiva para ME/EPP/MEI até R$ 80.000,00",
    summary:
      "A Administração Pública deve realizar processo licitatório destinado exclusivamente à participação de microempresas e empresas de pequeno porte (incluindo MEI) nos itens de contratação cujo valor seja de até R$ 80.000,00.",
    practicalTip:
      "Se um item até R$ 80 mil estiver em ampla concorrência sem justificativa expressa (art. 49), você pode protocolar pedido de esclarecimento ou impugnação citando o art. 48, I da LC 123/2006.",
    tags: ["exclusiva", "me", "epp", "mei", "80 mil", "beneficio", "lc 123"],
    officialUrl: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm",
  },
  {
    id: "lc123-art43-p1",
    reference: "LC nº 123/2006, Art. 43, § 1º",
    organ: "Legislação Federal",
    topic: "me_epp",
    topicLabel: "Benefícios ME / EPP / MEI",
    title: "Prazo de 5 dias úteis para regularidade fiscal e trabalhista tardia",
    summary:
      "Havendo restrição na comprovação da regularidade fiscal e trabalhista de ME/EPP/MEI, é assegurado o prazo de 5 dias úteis (prorrogável por igual período) após a declaração de vencedor para regularização e emissão de certidão negativa ou positiva com efeito de negativa.",
    practicalTip:
      "Mesmo com uma certidão vencida na sessão, a ME/EPP deve apresentá-la no certame para poder usufruir do prazo legal de regularização caso vença a disputa.",
    tags: ["certidao", "regularidade fiscal", "trabalhista", "5 dias", "me", "epp", "mei"],
    officialUrl: "https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm",
  },
  {
    id: "tcu-sumula-247",
    reference: "Súmula TCU nº 247",
    organ: "TCU",
    topic: "me_epp",
    topicLabel: "Benefícios ME / EPP / MEI",
    title: "Obrigatoriedade de adjudicação por item (parcelamento do objeto)",
    summary:
      "É obrigatória a admissão da adjudicação por item e não por preço global nos editais das licitações para contratação de obras, serviços, compras e alienações cujo objeto seja divisível, desde que não haja prejuízo para o conjunto ou complexo.",
    practicalTip:
      "Ajuda a questionar editais que agrupam itens totalmente distintos em lote único e impedem pequenas empresas locais de competir.",
    tags: ["parcelamento", "item", "lote", "preco global", "competitividade", "sumula 247"],
    officialUrl: "https://pesquisa.apps.tcu.gov.br/documento/sumula/*/NUMEROSUMULA%253A247",
  },
  {
    id: "tcu-sumula-263",
    reference: "Súmula TCU nº 263",
    organ: "TCU",
    topic: "habilitacao",
    topicLabel: "Habilitação & Atestados",
    title: "Limites para exigência de atestados de capacidade técnica",
    summary:
      "Para comprovação da capacidade técnico-operacional, é legal a exigência de quantitativos mínimos apenas em relação às parcelas de maior relevância e valor significativo do objeto, devendo ser demonstrada tecnicamente a proporcionalidade.",
    practicalTip:
      "Use esta súmula ao analisar editais que exigem atestados desproporcionais ou sobre itens acessórios irrelevantes (na Lei 14.133/2021, art. 67, o limite usual é de até 50% das parcelas relevantes).",
    tags: ["atestado", "capacidade tecnica", "habilitacao", "quantitativo", "sumula 263"],
    officialUrl: "https://pesquisa.apps.tcu.gov.br/documento/sumula/*/NUMEROSUMULA%253A263",
  },
  {
    id: "tcu-sumula-272",
    reference: "Súmula TCU nº 272",
    organ: "TCU",
    topic: "habilitacao",
    topicLabel: "Habilitação & Atestados",
    title: "Vedação de custos prévios desnecessários na fase de habilitação",
    summary:
      "No edital de licitação, é vedada a inclusão de exigências de habilitação e de quesitos de pontuação técnica para cujo atendimento os licitantes tenham de incorrer em custos que não sejam necessários anteriormente à celebração do contrato.",
    practicalTip:
      "Exigir escritório já instalado na cidade, frota própria já comprada ou equipe contratada antes de assinar o contrato costuma violar a Súmula 272 — basta declaração de disponibilidade futura.",
    tags: ["custo previo", "escritorio local", "equipamento", "habilitacao", "sumula 272"],
    officialUrl: "https://pesquisa.apps.tcu.gov.br/documento/sumula/*/NUMEROSUMULA%253A272",
  },
  {
    id: "tcu-sumula-275",
    reference: "Súmula TCU nº 275",
    organ: "TCU",
    topic: "habilitacao",
    topicLabel: "Habilitação & Atestados",
    title: "Vedação de exigir simultaneamente capital social mínimo e garantia",
    summary:
      "Para fins de qualificação econômico-financeira, a Administração pode exigir capital social mínimo ou patrimônio líquido mínimo ou garantia de proposta, vedada a exigência cumulativa.",
    practicalTip:
      "Ao revisar cláusulas financeiras em obras e serviços, verifique se o edital não está somando exigências que a jurisprudência trata como alternativas.",
    tags: ["capital social", "patrimonio liquido", "garantia", "caucao", "sumula 275"],
    officialUrl: "https://pesquisa.apps.tcu.gov.br/documento/sumula/*/NUMEROSUMULA%253A275",
  },
  {
    id: "lei14133-art41-i",
    reference: "Lei nº 14.133/2021, Art. 41, I",
    organ: "Legislação Federal",
    topic: "edital_marca",
    topicLabel: "Especificação & Marca",
    title: "Indicação de marca apenas com justificativa técnica ou como referência",
    summary:
      "A indicação de uma ou mais marcas ou modelos só é admitida excepcionalmente (padronização, compatibilidade, única capaz de atender) ou como referência de qualidade acompanhada de 'ou equivalente', 'ou similar' ou 'de melhor qualidade'.",
    practicalTip:
      "Quando o Watchdog apontar menção a marca sem cláusula de equivalência, confira no Termo de Referência se há justificativa técnica; se não houver, protocole pedido de esclarecimento.",
    tags: ["marca", "direcionamento", "similar", "equivalente", "art 41", "lei 14133"],
    officialUrl: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm",
  },
  {
    id: "lei14133-art75",
    reference: "Lei nº 14.133/2021, Art. 75, I e II",
    organ: "Legislação Federal",
    topic: "dispensa_arp",
    topicLabel: "Dispensa & Caronas ARP",
    title: "Dispensa de licitação por baixo valor (com atualização anual)",
    summary:
      "Autoriza contratação direta por dispensa eletrônica para obras/serviços de engenharia (inciso I) e outros serviços e compras (inciso II) dentro dos limites legais atualizados anualmente por decreto federal, preferencialmente divulgada no PNCP por no mínimo 3 dias úteis.",
    practicalTip:
      "Dispensas eletrônicas são a principal porta de entrada para MEI e ME em MG por terem rito simplificado e prazos ágeis — acompanhe diariamente na aba Buscar → Propostas Abertas.",
    tags: ["dispensa", "baixo valor", "cotacao eletronica", "3 dias uteis", "art 75"],
    officialUrl: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm",
  },
  {
    id: "lei14133-art86",
    reference: "Lei nº 14.133/2021, Art. 86",
    organ: "Legislação Federal",
    topic: "dispensa_arp",
    topicLabel: "Dispensa & Caronas ARP",
    title: "Adesão à Ata de Registro de Preços (Carona ARP)",
    summary:
      "Permite que órgãos não participantes adiram à Ata de Registro de Preços durante sua vigência, desde que prevista a possibilidade no edital, com anuência do órgão gerenciador e aceitação do fornecedor beneficiário, observados os limites quantitativos legais.",
    practicalTip:
      "Antes de negociar carona com um órgão municipal, confirme na Ata oficial no PNCP se o edital autoriza adesão e se há saldo disponível dentro dos limites do art. 86.",
    tags: ["arp", "ata", "carona", "adesao", "registro de precos", "art 86"],
    officialUrl: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm",
  },
  {
    id: "lei14133-art164",
    reference: "Lei nº 14.133/2021, Art. 164",
    organ: "Legislação Federal",
    topic: "prazos_recursos",
    topicLabel: "Prazos, Esclarecimentos & Impugnação",
    title: "Pedido de esclarecimento e impugnação até 3 dias úteis antes da abertura",
    summary:
      "Qualquer pessoa é parte legítima para impugnar edital de licitação por irregularidade ou solicitar esclarecimento sobre seus termos, devendo protocolar o pedido até 3 dias úteis antes da data de abertura do certame.",
    practicalTip:
      "Não deixe dúvidas sobre especificação, local de entrega ou exigência de habilitação para a véspera — o prazo legal de 3 dias úteis é objetivo e vinculante.",
    tags: ["impugnacao", "esclarecimento", "prazo", "3 dias uteis", "recurso", "art 164"],
    officialUrl: "https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm",
  },
] as const;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function searchCuratedJurisprudence(params: {
  query?: string;
  topic?: JurisprudenceTopic | "all";
}): CuratedJurisprudenceItem[] {
  const topic = params.topic ?? "all";
  const tokens = normalizeText(params.query ?? "")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const filteredByTopic =
    topic === "all"
      ? [...CURATED_JURISPRUDENCE_LIBRARY]
      : CURATED_JURISPRUDENCE_LIBRARY.filter((item) => item.topic === topic);

  if (tokens.length === 0) return filteredByTopic;

  const scored = filteredByTopic
    .map((item) => {
      const haystack = normalizeText(
        `${item.reference} ${item.title} ${item.summary} ${item.practicalTip} ${item.tags.join(" ")}`,
      );
      let score = 0;
      for (const token of tokens) {
        if (item.tags.some((tag) => normalizeText(tag).includes(token))) {
          score += 3;
        }
        if (normalizeText(item.title).includes(token)) {
          score += 2;
        }
        if (haystack.includes(token)) {
          score += 1;
        }
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((entry) => entry.item);
}
