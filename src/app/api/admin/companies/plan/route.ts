import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAdminUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { adminUpdateCompanyPlan, getAdminDashboardData } from "@/modules/admin/service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminUser();
    const body = await request.json().catch(() => null);

    await adminUpdateCompanyPlan(admin.id, body);
    const dashboard = await getAdminDashboardData();

    return NextResponse.json(
      { ok: true, dashboard },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Dados inválidos para atualizar o plano." },
        { status: 400 },
      );
    }
    return toSafeErrorResponse(error);
  }
}
