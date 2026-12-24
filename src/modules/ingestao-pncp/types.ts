export type OpportunityNature = "material" | "servico" | "misto" | "indefinido";

export interface PncpOpportunityNormalized {
  numeroControlePncp: string;
  orgaoNome: string;
  orgaoCnpj: string | null;
  municipio: string;
  uf: string;
  objeto: string;
  nature: OpportunityNature;
  valorEstimado: number | null;
  dataPublicacao: Date | null;
  dataEncerramento: Date | null;
  modalidade: string | null;
  exclusivoMeEpp: boolean;
  linkSistemaOrigem: string | null;
  contentHash: string;
  rawEssential: Record<string, unknown>;
}

export interface PncpFetchPageParams {
  uf: string;
  dataFinalYyyymmdd: string;
  pagina: number;
  tamanhoPagina?: number;
}

export interface PncpFetchPageResult {
  items: PncpOpportunityNormalized[];
  totalPaginas: number;
  paginaAtual: number;
  totalRegistros: number;
}

export interface PncpClient {
  fetchOpenProposalsPage(params: PncpFetchPageParams): Promise<PncpFetchPageResult>;
}

export interface IngestionRunSummary {
  runId: string | null;
  uf: string;
  pagesProcessed: number;
  fetchedCount: number;
  insertedCount: number;
  updatedCount: number;
  unchangedCount: number;
  queuedNextPage: number | null;
  persistedToDb: boolean;
}
