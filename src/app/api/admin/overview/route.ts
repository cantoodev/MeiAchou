import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/security/session";
import { toSafeErrorResponse } from "@/lib/security/auth-guard";
import { getAdminOverview } from "@/modules/admin/service";

export async function GET(request: Request) {
  try {
    await requireAdminUser();

    const url = new URL(request.url);
    const semaforo = url.searchParams.get("semaforo") ?? undefined;
    const overview = await getAdminOverview(semaforo);

    return NextResponse.json(overview, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
