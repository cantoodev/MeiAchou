import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  requireAuthenticatedUser,
  requireCompanyMember,
} from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { recordMatchFeedback } from "@/modules/matching/service";

const feedbackSchema = z.object({
  companyId: z.string().uuid(),
  matchId: z.string().uuid(),
  response: z.enum([
    "interested",
    "remove_from_funnel",
    "wrong_city",
    "low_value",
    "wrong_service",
  ]),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = feedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Feedback inválido.", code: "INVALID_FEEDBACK" },
        { status: 400 },
      );
    }

    if (parsed.data.response === "remove_from_funnel") {
      await requireCompanyMember(user.id, parsed.data.companyId);
      const db = getDb();
      await db
        .update(schema.matches)
        .set({ status: "new", updatedAt: new Date() })
        .where(
          and(
            eq(schema.matches.id, parsed.data.matchId),
            eq(schema.matches.companyId, parsed.data.companyId),
          ),
        );
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    await recordMatchFeedback({
      userId: user.id,
      companyId: parsed.data.companyId,
      matchId: parsed.data.matchId,
      response: parsed.data.response,
      channel: "web",
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
