import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { computeAndPersistMatchesForCompany } from "@/modules/matching/service";

const reprocessSchema = z.object({
  companyId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdminUser();

    const body = await request.json().catch(() => null);
    const parsed = reprocessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Informe um identificador de empresa válido.", code: "INVALID_INPUT" },
        { status: 400 },
      );
    }

    const summary = await computeAndPersistMatchesForCompany(parsed.data.companyId);
    return NextResponse.json({ ok: true, summary }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
