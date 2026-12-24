import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAdminUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { adminDeleteCompany, getAdminDashboardData } from "@/modules/admin/service";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminUser();
    const { id } = await context.params;

    await adminDeleteCompany(admin.id, id);
    const dashboard = await getAdminDashboardData();

    return NextResponse.json(
      { ok: true, dashboard },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "ID de empresa inválido." },
        { status: 400 },
      );
    }
    if (error instanceof Error && error.message === "Empresa não encontrada.") {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return toSafeErrorResponse(error);
  }
}
