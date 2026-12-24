import { NextResponse } from "next/server";
import { assertCronAuthorized, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { normalizeUf } from "@/modules/geo/brazil-ufs";
import {
  ingestPncpForActiveUfs,
  ingestPncpOpportunitiesForUf,
} from "@/modules/ingestao-pncp/service";

export async function GET(request: Request) {
  try {
    assertCronAuthorized(request);

    const url = new URL(request.url);
    const requestedUf = normalizeUf(url.searchParams.get("uf"));

    if (requestedUf) {
      const summary = await ingestPncpOpportunitiesForUf({
        uf: requestedUf,
        startPage: 1,
        maxPages: 3,
      });
      return NextResponse.json({ ok: true, mode: "single_uf", summary }, { status: 200 });
    }

    const result = await ingestPncpForActiveUfs({
      maxUfsPerRun: 6,
      maxPagesPerUf: 2,
    });

    return NextResponse.json({ ok: true, mode: "active_ufs", ...result }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
