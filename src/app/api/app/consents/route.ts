import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { recordUserConsent } from "@/modules/notificacoes/service";

const consentSchema = z.object({
  channel: z.enum(["whatsapp", "email", "terms"]),
  granted: z.boolean(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();

    const body = await request.json().catch(() => null);
    const parsed = consentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados de consentimento inválidos.", code: "INVALID_CONSENT" },
        { status: 400 },
      );
    }

    await recordUserConsent({
      userId: user.id,
      channel: parsed.data.channel,
      granted: parsed.data.granted,
      origin: "client_portal",
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
