export type CompanyPorte = "MEI" | "ME" | "EPP" | "OUTRO";

export interface CompanyCnae {
  code: string;
  description: string;
  isPrimary: boolean;
}

export interface CompanyLookupResult {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  municipio: string;
  uf: string;
  porte: CompanyPorte;
  situacaoCadastral: string;
  cnaes: CompanyCnae[];
  source: "brasilapi" | "minhareceita" | "cache";
  fetchedAt: string;
}

export interface CnpjProvider {
  readonly name: "brasilapi" | "minhareceita";
  lookup(cnpjDigits: string): Promise<CompanyLookupResult | null>;
}

export type ReadinessItemStatus = "ok" | "atencao" | "pendente";

export interface ReadinessItem {
  id: string;
  title: string;
  status: ReadinessItemStatus;
  impactPoints: number;
  actionLabel: string;
  officialUrl: string;
  detail: string;
}

export interface ReadinessDiagnosis {
  score: number; // 0 a 100, determinístico
  level: "pronta" | "quase_pronta" | "precisa_ajustes";
  inInitialScopeMg: boolean;
  summary: string;
  missingCount: number;
  items: ReadinessItem[];
}
