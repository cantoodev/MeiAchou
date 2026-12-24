import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getAuth } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { isDatabaseConfigured } from "@/lib/env";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { logSecurityEvent } from "@/lib/security/audit";

const KNOWN_AUTH_COOKIES = [
  "better-auth.session_token",
  "better-auth.session_data",
  "better-auth.dont_remember",
  "__Secure-better-auth.session_token",
  "__Secure-better-auth.session_data",
  "__Secure-better-auth.dont_remember",
];

function collectAuthCookieNames(cookieHeader: string | null): string[] {
  const names = new Set<string>(KNOWN_AUTH_COOKIES);
  if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const rawName = part.split("=")[0]?.trim();
      if (rawName && rawName.includes("better-auth")) {
        names.add(rawName);
      }
    }
  }
  return Array.from(names);
}

/**
 * Encerra a sessão ativa no servidor:
 * 1. Revoga a sessão diretamente na tabela `session` do Neon.
 * 2. Aciona o signOut do Better Auth.
 * 3. Expira explicitamente todos os cookies de sessão e cache (localhost, LAN e HTTPS).
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    let revokedUserId: string | undefined;

    if (isDatabaseConfigured()) {
      const auth = getAuth();
      const currentSession = await auth.api
        .getSession({ headers: request.headers })
        .catch(() => null);

      if (currentSession?.session?.id) {
        revokedUserId = currentSession.user?.id;
        const db = getDb();
        await db
          .delete(schema.session)
          .where(eq(schema.session.id, currentSession.session.id))
          .catch(() => null);
      }

      await auth.api
        .signOut({ headers: request.headers })
        .catch(() => null);
    }

    logSecurityEvent({
      action: "auth.sign_out",
      outcome: "allow",
      actorId: revokedUserId,
    });

    const response = NextResponse.json(
      { ok: true },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );

    const isHttps =
      request.url.startsWith("https://") ||
      request.headers.get("x-forwarded-proto") === "https";

    for (const name of collectAuthCookieNames(request.headers.get("cookie"))) {
      response.cookies.set({
        name,
        value: "",
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: name.startsWith("__Secure-") ? true : isHttps,
        maxAge: 0,
        expires: new Date(0),
      });
    }

    return response;
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
