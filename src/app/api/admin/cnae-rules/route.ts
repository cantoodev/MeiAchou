import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAdminUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { listAdminCnaeRules, upsertAdminCnaeRule } from "@/modules/admin/service";

export async function GET() {
  try {
    await requireAdminUser();
    const rules = await listAdminCnaeRules();
    return NextResponse.json({ rules }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminUser();

    const body = await request.json().catch(() => null);
    const saved = await upsertAdminCnaeRule(admin.id, body);
    return NextResponse.json({ rule: saved }, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Dados da regra CNAE inválidos.", code: "INVALID_RULE" },
        { status: 400 },
      );
    }
    return toSafeErrorResponse(error);
  }
}
