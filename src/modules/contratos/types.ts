export type ContractStatus = "ativo" | "encerrado" | "suspenso" | "renovado";

export type ContractAlertLevel =
  | "vencido"
  | "critico_15d"
  | "atencao_30d"
  | "aviso_60d"
  | "ok"
  | "encerrado";

export interface ContractView {
  id: string;
  companyId: string;
  matchId: string | null;
  numeroContrato: string;
  orgaoNome: string;
  objeto: string;
  valorTotal: number;
  valorExecutado: number;
  aditivosCount: number;
  dataInicio: string;
  dataFim: string;
  status: ContractStatus;
  observacoes: string | null;
}

export interface ContractComputedMetrics {
  daysRemaining: number;
  alertLevel: ContractAlertLevel;
  saldoRestante: number;
  percentualExecutado: number;
}

export interface ContractsPortfolioSummary {
  totalContracts: number;
  activeCount: number;
  expiringSoonCount: number;
  expiredActiveCount: number;
  totalContractedValue: number;
  totalExecutedValue: number;
  totalRemainingBalance: number;
}

const MS_PER_DAY = 86_400_000;

export function computeContractMetrics(
  contract: Pick<ContractView, "valorTotal" | "valorExecutado" | "dataFim" | "status">,
  now: Date = new Date(),
): ContractComputedMetrics {
  const endDate = new Date(contract.dataFim);
  const diffMs = endDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

  const valorTotal = Math.max(0, contract.valorTotal);
  const valorExecutado = Math.max(0, contract.valorExecutado);
  const saldoRestante = Number(Math.max(0, valorTotal - valorExecutado).toFixed(2));
  const percentualExecutado =
    valorTotal > 0 ? Math.min(100, Math.round((valorExecutado / valorTotal) * 100)) : 0;

  let alertLevel: ContractAlertLevel;
  if (contract.status === "encerrado") {
    alertLevel = "encerrado";
  } else if (daysRemaining < 0) {
    alertLevel = "vencido";
  } else if (daysRemaining <= 15) {
    alertLevel = "critico_15d";
  } else if (daysRemaining <= 30) {
    alertLevel = "atencao_30d";
  } else if (daysRemaining <= 60) {
    alertLevel = "aviso_60d";
  } else {
    alertLevel = "ok";
  }

  return {
    daysRemaining,
    alertLevel,
    saldoRestante,
    percentualExecutado,
  };
}

export function summarizeContractsPortfolio(
  contracts: ContractView[],
  now: Date = new Date(),
): ContractsPortfolioSummary {
  let activeCount = 0;
  let expiringSoonCount = 0;
  let expiredActiveCount = 0;
  let totalContractedValue = 0;
  let totalExecutedValue = 0;
  let totalRemainingBalance = 0;

  for (const item of contracts) {
    const metrics = computeContractMetrics(item, now);
    const isActive = item.status === "ativo" || item.status === "renovado";

    if (isActive) {
      activeCount += 1;
      totalContractedValue += Math.max(0, item.valorTotal);
      totalExecutedValue += Math.max(0, item.valorExecutado);
      totalRemainingBalance += metrics.saldoRestante;

      if (metrics.alertLevel === "vencido") {
        expiredActiveCount += 1;
      } else if (
        metrics.alertLevel === "critico_15d" ||
        metrics.alertLevel === "atencao_30d"
      ) {
        expiringSoonCount += 1;
      }
    }
  }

  return {
    totalContracts: contracts.length,
    activeCount,
    expiringSoonCount,
    expiredActiveCount,
    totalContractedValue: Number(totalContractedValue.toFixed(2)),
    totalExecutedValue: Number(totalExecutedValue.toFixed(2)),
    totalRemainingBalance: Number(totalRemainingBalance.toFixed(2)),
  };
}
