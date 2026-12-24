export interface PerformanceMatchLike {
  semaforo: "vale" | "avalie" | "ignore";
  status: string;
  valorEstimado: number | null;
}

export interface CompanyPerformanceSummary {
  totalMatches: number;
  valeCount: number;
  avalieCount: number;
  ignoreCount: number;
  interestedCount: number;
  submittedCount: number;
  wonCount: number;
  lostCount: number;
  ignoredCount: number;
  interestRatePercent: number;
  winRatePercent: number | null;
  totalDisputedValue: number;
  totalWonValue: number;
  averageDisputedTicket: number | null;
}

export function computeCompanyPerformance(
  matches: PerformanceMatchLike[],
): CompanyPerformanceSummary {
  let valeCount = 0;
  let avalieCount = 0;
  let ignoreCount = 0;
  let interestedCount = 0;
  let submittedCount = 0;
  let wonCount = 0;
  let lostCount = 0;
  let ignoredCount = 0;
  let totalDisputedValue = 0;
  let disputedWithValueCount = 0;
  let totalWonValue = 0;

  for (const m of matches) {
    if (m.semaforo === "vale") valeCount += 1;
    else if (m.semaforo === "avalie") avalieCount += 1;
    else ignoreCount += 1;

    if (m.status === "ignored") {
      ignoredCount += 1;
    } else if (m.status === "interested") {
      interestedCount += 1;
    } else if (m.status === "submitted") {
      interestedCount += 1;
      submittedCount += 1;
      if (m.valorEstimado !== null && m.valorEstimado > 0) {
        totalDisputedValue += m.valorEstimado;
        disputedWithValueCount += 1;
      }
    } else if (m.status === "won") {
      interestedCount += 1;
      submittedCount += 1;
      wonCount += 1;
      if (m.valorEstimado !== null && m.valorEstimado > 0) {
        totalDisputedValue += m.valorEstimado;
        disputedWithValueCount += 1;
        totalWonValue += m.valorEstimado;
      }
    } else if (m.status === "lost") {
      interestedCount += 1;
      submittedCount += 1;
      lostCount += 1;
      if (m.valorEstimado !== null && m.valorEstimado > 0) {
        totalDisputedValue += m.valorEstimado;
        disputedWithValueCount += 1;
      }
    }
  }

  const totalMatches = matches.length;
  const interestRatePercent =
    totalMatches > 0 ? Math.round((interestedCount / totalMatches) * 100) : 0;
  const closedCount = wonCount + lostCount;
  const winRatePercent =
    closedCount > 0 ? Math.round((wonCount / closedCount) * 100) : null;
  const averageDisputedTicket =
    disputedWithValueCount > 0
      ? Math.round((totalDisputedValue / disputedWithValueCount) * 100) / 100
      : null;

  return {
    totalMatches,
    valeCount,
    avalieCount,
    ignoreCount,
    interestedCount,
    submittedCount,
    wonCount,
    lostCount,
    ignoredCount,
    interestRatePercent,
    winRatePercent,
    totalDisputedValue: Math.round(totalDisputedValue * 100) / 100,
    totalWonValue: Math.round(totalWonValue * 100) / 100,
    averageDisputedTicket,
  };
}
