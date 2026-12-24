import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { recordMatchOutcome } from "@/modules/matching/service";

const outcomeSchema = z.object({
  companyId: z.string().uuid(),
  matchId: z.string().uuid(),
  outcome: z.enum(["submitted", "won", "lost"]),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = outcomeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Desfecho inválido.", code: "INVALID_OUTCOME" },
        { status: 400 },
      );
    }

    await recordMatchOutcome({
      userId: user.id,
      companyId: parsed.data.companyId,
      matchId: parsed.data.matchId,
      outcome: parsed.data.outcome,
    });

    return NextResponse.json({ ok: true, status: parsed.data.outcome }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
