import {
  classifyOpportunityNature,
  containsWholeTerm,
  extractDynamicTermsFromCnaeDescriptions,
  normalizeForMatch,
  resolveRulesForCompanyCnaes,
} from "./cnae-rules";
import { calculateBrazilDistanceKm } from "@/modules/geo/brazil-municipalities";
import type {
  CnaeTermRule,
  CompanyMatchProfile,
  MatchEvaluation,
  OpportunityCandidate,
  Semaforo,
} from "./types";

const MEI_ANNUAL_CAP_BRL = 81_000;

function isCredenciamentoOpportunity(normalizedObjeto: string): boolean {
  return (
    containsWholeTerm(normalizedObjeto, "credenciamento") ||
    containsWholeTerm(normalizedObjeto, "chamamento publico")
  );
}

function isMeiTargetedOpportunity(normalizedObjeto: string): boolean {
  return (
    containsWholeTerm(normalizedObjeto, "microempreendedores individuais") ||
    containsWholeTerm(normalizedObjeto, "microempreendedor individual") ||
    containsWholeTerm(normalizedObjeto, "exclusivo para mei") ||
    containsWholeTerm(normalizedObjeto, "exclusivo mei")
  );
}

/**
 * Motor explicável de matching e semáforo (zero caixa-preta) — cobertura nacional (27 UFs).
 * Avalia 6 pilares auditáveis:
 * 1) Natureza da compra (`material` vs. `servico`) compatível com os CNAEs da empresa
 * 2) Termos positivos (regras CNAE curadas + descrição dos CNAEs da Receita + palavras-chave do cliente) e negativos
 * 3) Geografia (mesma UF e distância real em km nos 5.570 municípios do Brasil x raio declarado)
 * 4) Valor + porte (teto MEI, credenciamento com teto global e chamamentos direcionados a MEI)
 * 5) Prazo restante (calibrado para dispensas e pregões curtos; trata prazo ausente sem inventar)
 * 6) Prontidão documental declarada
 */
export function evaluateOpportunityMatch(
  company: CompanyMatchProfile,
  opportunity: OpportunityCandidate,
  customRules: readonly CnaeTermRule[] = [],
  now: Date = new Date(),
): MatchEvaluation {
  const reasons: string[] = [];
  const matchedTerms = new Set<string>();
  const matchedUserTerms = new Set<string>();
  const matchedDynamicTerms = new Set<string>();
  const blockedTerms = new Set<string>();

  const normalizedObjeto = normalizeForMatch(opportunity.objeto);
  const opportunityNature =
    opportunity.nature ?? classifyOpportunityNature(opportunity.objeto);
  const rules = resolveRulesForCompanyCnaes(company.cnaeCodes, customRules);

  const companyUf = company.uf.trim().toUpperCase();
  const oppUf = opportunity.uf.trim().toUpperCase();
  const sameUf = oppUf === companyUf;
  const sameCity =
    sameUf &&
    normalizeForMatch(company.municipio) !== "" &&
    normalizeForMatch(company.municipio) === normalizeForMatch(opportunity.municipio);

  const distanceKm = sameCity
    ? 0
    : calculateBrazilDistanceKm(companyUf, company.municipio, oppUf, opportunity.municipio);

  const isCredenciamento = isCredenciamentoOpportunity(normalizedObjeto);
  const isMeiTargeted = isMeiTargetedOpportunity(normalizedObjeto);

  // 1. Prazo encerrado desqualifica imediatamente (somente quando data existe no PNCP)
  let hoursRemaining: number | null = null;
  if (opportunity.dataEncerramento) {
    hoursRemaining =
      (opportunity.dataEncerramento.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (hoursRemaining <= 0) {
      return {
        score: 0,
        semaforo: "ignore",
        opportunityNature,
        reasons: ["Prazo de envio de propostas já encerrado."],
        matchedTerms: [],
        blockedTerms: [],
        distanceKm,
      };
    }
  }

  // 2. Termos negativos (da regra CNAE + feedback do cliente) com fronteira de palavra
  const negativeCandidates = new Set<string>();
  for (const rule of rules) {
    for (const term of rule.negativeTerms) negativeCandidates.add(term);
  }
  for (const userTerm of company.excludedTerms ?? []) {
    if (userTerm.trim()) negativeCandidates.add(userTerm);
  }

  for (const term of negativeCandidates) {
    if (containsWholeTerm(normalizedObjeto, term)) {
      blockedTerms.add(normalizeForMatch(term));
    }
  }

  // 3. Termos positivos customizados do usuário (sempre avaliados)
  for (const userTerm of company.includedTerms ?? []) {
    const clean = normalizeForMatch(userTerm);
    if (clean.length >= 2 && containsWholeTerm(normalizedObjeto, clean)) {
      matchedUserTerms.add(clean);
      matchedTerms.add(clean);
    }
  }

  // 4. Compatibilidade de natureza (Material vs. Serviço) — não bloqueia se bateu palavra-chave explícita do usuário
  const companyNatures = new Set(rules.map((r) => r.nature));
  const companyDoesMaterial =
    companyNatures.has("material") || companyNatures.has("misto");
  const companyDoesService =
    companyNatures.has("servico") || companyNatures.has("misto");

  let earnedPoints = 0;
  let maxPossiblePoints = 0;
  let hardIgnore = false;
  let forceCaution = false;

  if (
    matchedUserTerms.size === 0 &&
    opportunityNature === "material" &&
    rules.length > 0 &&
    !companyDoesMaterial
  ) {
    hardIgnore = true;
    reasons.push(
      "Compra de material/fornecimento — seu perfil mapeado é exclusivo de prestação de serviço.",
    );
  } else if (
    matchedUserTerms.size === 0 &&
    opportunityNature === "servico" &&
    rules.length > 0 &&
    !companyDoesService
  ) {
    hardIgnore = true;
    reasons.push(
      "Contratação de serviço — seu perfil mapeado é exclusivo de fornecimento de material.",
    );
  } else if (opportunityNature === "misto") {
    forceCaution = true;
    reasons.push(
      "Objeto mistura serviço e fornecimento de material — confira os itens no edital.",
    );
  }

  // 5. Termos positivos dos CNAEs curados compatíveis com a natureza
  for (const rule of rules) {
    const natureCompatible =
      opportunityNature === "indefinido" ||
      opportunityNature === "misto" ||
      rule.nature === "misto" ||
      rule.nature === opportunityNature;

    if (!natureCompatible) continue;

    for (const term of rule.positiveTerms) {
      if (containsWholeTerm(normalizedObjeto, term)) {
        matchedTerms.add(normalizeForMatch(term));
      }
    }
  }

  // 6. Fallback inteligente: extrai termos das descrições oficiais dos CNAEs da empresa
  //    quando o CNPJ tem CNAEs fora da tabela curada (ou não bateu nas regras fixas).
  if (
    matchedTerms.size === 0 &&
    !hardIgnore &&
    (company.cnaeDescriptions?.length ?? 0) > 0
  ) {
    const dynamicTerms = extractDynamicTermsFromCnaeDescriptions(
      company.cnaeDescriptions ?? [],
    );
    for (const term of dynamicTerms) {
      if (containsWholeTerm(normalizedObjeto, term)) {
        matchedDynamicTerms.add(term);
        matchedTerms.add(term);
      }
    }
  }

  maxPossiblePoints += 45;
  if (blockedTerms.size > 0) {
    hardIgnore = true;
    reasons.push(
      `Contém termo excluído para o seu perfil (${Array.from(blockedTerms).slice(0, 2).join(", ")}).`,
    );
  } else if (matchedUserTerms.size > 0) {
    earnedPoints += matchedTerms.size >= 2 ? 45 : 40;
    reasons.push(
      `Combina com suas palavras-chave (${Array.from(matchedUserTerms).slice(0, 3).join(", ")}).`,
    );
  } else if (matchedDynamicTerms.size > 0) {
    // Match por descrição oficial do CNAE (um pouco mais conservador se só 1 termo)
    earnedPoints += matchedDynamicTerms.size >= 2 ? 42 : 34;
    if (matchedDynamicTerms.size === 1) {
      forceCaution = true;
    }
    reasons.push(
      `Compatível com a descrição do seu CNAE (${Array.from(matchedDynamicTerms).slice(0, 3).join(", ")}).`,
    );
  } else if (matchedTerms.size > 0) {
    earnedPoints += matchedTerms.size >= 2 ? 45 : 38;
    reasons.push(
      `Combina com seu CNAE (${Array.from(matchedTerms).slice(0, 3).join(", ")}).`,
    );
  } else if (!hardIgnore) {
    hardIgnore = true;
    reasons.push("Objeto sem correspondência direta com os seus CNAEs mapeados.");
  }

  // 7. Geografia (distância real nos 5.570 municípios das 27 UFs)
  maxPossiblePoints += 20;
  if (!sameUf) {
    hardIgnore = true;
    reasons.push(`Compra fora do seu estado (${oppUf}).`);
  } else if (sameCity || distanceKm === 0) {
    earnedPoints += 20;
    reasons.push(`Na sua cidade (${opportunity.municipio}/${oppUf}).`);
  } else if (distanceKm !== null) {
    if (distanceKm <= company.radiusKm) {
      earnedPoints += 18;
      reasons.push(`Dentro do seu raio de atendimento (a ~${distanceKm} km).`);
    } else if (distanceKm <= company.radiusKm * 1.4) {
      earnedPoints += 7;
      forceCaution = true;
      reasons.push(
        `Um pouco além do seu raio (~${distanceKm} km vs. limite de ${company.radiusKm} km).`,
      );
    } else {
      hardIgnore = true;
      reasons.push(
        `Entrega distante: ~${distanceKm} km (seu limite configurado é ${company.radiusKm} km).`,
      );
    }
  } else {
    earnedPoints += 14;
    reasons.push(
      `No seu estado (${opportunity.municipio}/${oppUf}) — confira a distância de entrega.`,
    );
  }

  // 8. Elegibilidade de porte em chamamento direcionado a MEI
  if (isMeiTargeted) {
    if (company.porte === "MEI") {
      reasons.push("Chamamento direcionado para MEI (compatível com o seu porte).");
    } else {
      forceCaution = true;
      reasons.push(
        `Edital direcionado a MEI — como sua empresa é ${company.porte}, confirme no edital se há permissão para participar.`,
      );
    }
  }

  // 9. Valor estimado (opcional no PNCP; credenciamento trata valor como teto global)
  if (opportunity.valorEstimado !== null) {
    maxPossiblePoints += 20;
    if (isCredenciamento) {
      earnedPoints += 16;
      reasons.push(
        "Credenciamento/chamamento: o valor exibido é o teto global do órgão (dividido entre os credenciados).",
      );
    } else if (company.porte === "MEI" && opportunity.valorEstimado > MEI_ANNUAL_CAP_BRL) {
      hardIgnore = true;
      reasons.push(
        `Valor estimado (R$ ${opportunity.valorEstimado.toLocaleString("pt-BR")}) ultrapassa o teto anual do MEI (R$ 81.000).`,
      );
    } else if (
      company.maxValue != null &&
      opportunity.valorEstimado > company.maxValue
    ) {
      hardIgnore = true;
      reasons.push(
        `Valor acima da sua faixa máxima (R$ ${opportunity.valorEstimado.toLocaleString("pt-BR")}).`,
      );
    } else if (
      company.minValue != null &&
      opportunity.valorEstimado < company.minValue
    ) {
      earnedPoints += 6;
      forceCaution = true;
      reasons.push(
        `Valor abaixo da sua faixa mínima (R$ ${opportunity.valorEstimado.toLocaleString("pt-BR")}).`,
      );
    } else {
      earnedPoints += opportunity.exclusivoMeEpp && company.porte !== "OUTRO" ? 20 : 16;
      if (opportunity.exclusivoMeEpp && company.porte !== "OUTRO") {
        reasons.push("Valor compatível com sua faixa e elegível a exclusividade ME/EPP.");
      } else {
        reasons.push("Valor compatível com a sua faixa de atendimento.");
      }
    }
  } else {
    reasons.push("Valor estimado não informado no PNCP — conferir no edital.");
  }

  // 10. Prazo restante (opcional no PNCP — calibrado para dispensas e pregões curtos)
  if (hoursRemaining !== null) {
    maxPossiblePoints += 15;
    const daysRemaining = Math.ceil(hoursRemaining / 24);
    if (hoursRemaining < 24) {
      forceCaution = true;
      earnedPoints += 4;
      reasons.push("Prazo muito apertado: fecha em menos de 24 horas.");
    } else if (daysRemaining <= 2) {
      earnedPoints += 12;
      reasons.push(`Prazo curto (comum em dispensa): fecha em ${daysRemaining} dia(s).`);
    } else {
      earnedPoints += 15;
      reasons.push(`Prazo confortável: fecha em ${daysRemaining} dias.`);
    }
  } else {
    forceCaution = true;
    reasons.push("Prazo de encerramento não informado no PNCP — conferir no edital oficial.");
  }

  if (opportunity.linkSistemaOrigem === null) {
    reasons.push(
      "Link direto do portal de origem ausente no PNCP — consultar pelo número de controle.",
    );
  }

  let normalizedScore =
    maxPossiblePoints > 0 ? Math.round((earnedPoints / maxPossiblePoints) * 100) : 0;

  if (isMeiTargeted && company.porte !== "MEI") {
    normalizedScore = Math.max(0, normalizedScore - 15);
  }

  // 11. Prontidão documental
  const expiredDocs = company.expiredDocsCount ?? 0;
  if (expiredDocs > 0) {
    forceCaution = true;
    normalizedScore = Math.max(0, normalizedScore - 15);
    reasons.push(
      `Você tem ${expiredDocs} certidão(ões) vencida(s) ou pendente(s) — regularize antes de enviar proposta.`,
    );
  }

  const finalScore = Math.max(0, Math.min(100, normalizedScore));

  let semaforo: Semaforo;
  if (hardIgnore || finalScore < 45) {
    semaforo = "ignore";
  } else if (forceCaution || finalScore < 72) {
    semaforo = "avalie";
  } else {
    semaforo = "vale";
  }

  return {
    score: finalScore,
    semaforo,
    opportunityNature,
    reasons,
    matchedTerms: Array.from(matchedTerms),
    blockedTerms: Array.from(blockedTerms),
    distanceKm,
  };
}
