import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuth } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/env";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { hashIdentifier, logSecurityEvent } from "@/lib/security/audit";

const magicLinkSchema = z.object({
  email: z.string().trim().email().max(254),
  accountType: z.enum(["empresa", "assessoria"]).optional(),
  cnpj: z
    .string()
    .regex(/^\d{14}$/)
    .optional(),
});

/**
 * Solicitação de magic link com rate limiting e resposta genérica (sem enumeração de contas).
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request.headers);
    const ipLimit = await checkRateLimit({
      namespace: "magic_link_ip",
      identifier: ip,
      limit: 5,
      windowSeconds: 900,
    });

    if (!ipLimit.allowed) {
      return NextResponse.json(
        {
          error: "Muitas tentativas de acesso. Aguarde alguns minutos antes de pedir outro link.",
          code: "RATE_LIMITED",
        },
        { status: 429 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = magicLinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Informe um endereço de e-mail válido.", code: "INVALID_EMAIL" },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const callbackURL =
      parsed.data.accountType === "assessoria"
        ? "/app?tipo=assessoria"
        : parsed.data.cnpj
          ? `/app?cnpj=${parsed.data.cnpj}`
          : "/app";

    const emailLimit = await checkRateLimit({
      namespace: "magic_link_email",
      identifier: email,
      limit: 3,
      windowSeconds: 900,
    });

    if (emailLimit.allowed && isDatabaseConfigured()) {
      const auth = getAuth();
      await auth.api
        .signInMagicLink({
          body: { email, callbackURL },
          headers: request.headers,
        })
        .catch(() => {
          logSecurityEvent({
            action: "auth.magic_link_dispatch_error",
            outcome: "error",
            ipHash: hashIdentifier(ip),
          });
        });
    }

    // Sempre retorna a mesma mensagem genérica para evitar enumeração de e-mails
    return NextResponse.json(
      {
        ok: true,
        message:
          "Se este e-mail estiver habilitado, enviamos um link único de acesso com validade de 10 minutos.",
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
