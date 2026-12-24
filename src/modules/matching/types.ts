import type { CompanyPorte } from "@/modules/consulta-cnpj/types";
import type { OpportunityNature } from "@/modules/ingestao-pncp/types";

export type Semaforo = "vale" | "avalie" | "ignore";

export type CnaeNature = "material" | "servico" | "misto";

export interface CnaeTermRule {
  cnaeCode: string;
  segment: "manutencao_reparos_pintura" | "fornecedores_recorrentes";
  nature: CnaeNature;
  positiveTerms: readonly string[];
  negativeTerms: readonly string[];
}

export interface CompanyMatchProfile {
  uf: string;
  municipio: string;
  porte: CompanyPorte;
  cnaeCodes: readonly string[];
  cnaeDescriptions?: readonly string[];
  radiusKm: number;
  minValue?: number | null;
  maxValue?: number | null;
  includedTerms?: readonly string[];
  excludedTerms?: readonly string[];
  expiredDocsCount?: number;
}

export interface OpportunityCandidate {
  numeroControlePncp: string;
  uf: string;
  municipio: string;
  objeto: string;
  nature?: OpportunityNature;
  valorEstimado: number | null;
  dataEncerramento: Date | null;
  linkSistemaOrigem?: string | null;
  exclusivoMeEpp: boolean;
}

export interface MatchEvaluation {
  score: number; // 0 a 100
  semaforo: Semaforo;
  opportunityNature: OpportunityNature;
  reasons: string[];
  matchedTerms: string[];
  blockedTerms: string[];
  distanceKm: number | null;
}
