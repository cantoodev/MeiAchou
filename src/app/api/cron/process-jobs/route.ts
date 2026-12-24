import { NextResponse } from "next/server";
import { assertCronAuthorized, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { processPendingJobs } from "@/modules/ingestao-pncp/service";

export async function GET(request: Request) {
  try {
    assertCronAuthorized(request);

    const result = await processPendingJobs(5);
    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
