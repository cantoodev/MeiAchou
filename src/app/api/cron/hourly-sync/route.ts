import { NextResponse } from "next/server";
import { assertCronAuthorized, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { normalizeUf } from "@/modules/geo/brazil-ufs";
import {
  ingestPncpForActiveUfs,
  ingestPncpOpportunitiesForUf,
  processPendingJobs,
} from "@/modules/ingestao-pncp/service";
import { recomputeMatchesForActiveCompanies } from "@/modules/matching/service";
import { isBusinessDay } from "@/modules/notificacoes/webhook-security";
import { dispatchSelectiveInstantAlerts } from "@/modules/notificacoes/instant-alerts";

/**
 * Sync horário nacional (quase tempo real):
 * 1. Ingere as páginas mais recentes do PNCP para todas as UFs com empresas ativas (ou ?uf=XX).
 * 2. Processa jobs pendentes.
 * 3. Recalcula matches de todas as empresas ativas nas UFs sincronizadas.
 * 4. Dispara alertas seletivos imediatos para novos editais VALE / prazo curto.
 */
export async function GET(request: Request) {
  try {
    assertCronAuthorized(request);

    const url = new URL(request.url);
    const forceAlerts = url.searchParams.get("force") === "true";
    const requestedUf = normalizeUf(url.searchParams.get("uf"));

    const ingest = requestedUf
      ? await ingestPncpOpportunitiesForUf({
          uf: requestedUf,
          startPage: 1,
          maxPages: 2,
        })
      : await ingestPncpForActiveUfs({
          maxUfsPerRun: 6,
          maxPagesPerUf: 2,
        });

    const jobs = await processPendingJobs(12);

    const syncedUfs = requestedUf
      ? [requestedUf]
      : "processedUfs" in ingest
        ? ingest.processedUfs
        : [];

    const matching = await recomputeMatchesForActiveCompanies({
      ufs: syncedUfs,
      maxCompanies: 30,
      limitOpportunitiesPerCompany: 300,
    });

    const alerts =
      forceAlerts || isBusinessDay()
        ? await dispatchSelectiveInstantAlerts()
        : { skipped: true, reason: "Fora de dia útil (seg–sex)." };

    return NextResponse.json(
      {
        ok: true,
        syncedAt: new Date().toISOString(),
        ingest,
        jobs,
        matching,
        alerts,
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
