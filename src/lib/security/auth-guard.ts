import "server-only";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";

export class SecurityHttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "SecurityHttpError";
  }
}

/**
 * Proteção CSRF / Same-Origin para rotas mutáveis (POST, PUT, PATCH, DELETE).
 */
export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const appUrl = getServerEnv().NEXT_PUBLIC_APP_URL;

  const allowedOrigins = new Set<string>();
  try {
    allowedOrigins.add(new URL(appUrl).origin);
  } catch {
    // fallback tratado abaixo
  }
  if (host) {
    allowedOrigins.add(`https://${host}`);
    if (process.env.NODE_ENV !== "production") {
      allowedOrigins.add(`http://${host}`);
    }
  }

  if (origin) {
    if (!allowedOrigins.has(origin)) {
      throw new SecurityHttpError(
        403,
        "ORIGIN_NOT_ALLOWED",
        "Origem da requisição não autorizada.",
      );
    }
    return;
  }

  // Se Origin não veio, exige Sec-Fetch-Site same-origin ou same-site em navegadores modernos
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    throw new SecurityHttpError(
      403,
      "CROSS_SITE_BLOCKED",
      "Requisição cross-site bloqueada.",
    );
  }
}

/**
 * Valida chamadas do Vercel Cron com comparação em tempo constante (anti-timing attack).
 */
export function assertCronAuthorized(request: Request): void {
  const expectedSecret = getServerEnv().CRON_SECRET;
  if (!expectedSecret) {
    throw new SecurityHttpError(
      503,
      "CRON_NOT_CONFIGURED",
      "Serviço agendado não configurado.",
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const expectedHeader = `Bearer ${expectedSecret}`;

  const providedBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expectedHeader, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new SecurityHttpError(401, "UNAUTHORIZED_CRON", "Não autorizado.");
  }
}

/**
 * Garantia explícita contra IDOR/BOLA:
 * Verifica que o usuário autenticado possui vínculo com a empresa solicitada.
 */
export function assertCompanyOwnership(
  userId: string,
  requestedCompanyId: string,
  ownedCompanyIds: readonly string[],
): void {
  if (!userId || !requestedCompanyId || !ownedCompanyIds.includes(requestedCompanyId)) {
    throw new SecurityHttpError(
      403,
      "FORBIDDEN_COMPANY_ACCESS",
      "Você não tem permissão para acessar os dados desta empresa.",
    );
  }
}

export function toSafeErrorResponse(error: unknown): NextResponse {
  if (error instanceof SecurityHttpError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }

  // Nunca vaza stack trace, SQL ou detalhes de infraestrutura
  return NextResponse.json(
    {
      error: "Não foi possível concluir a solicitação agora. Tente novamente em instantes.",
      code: "INTERNAL_ERROR",
    },
    { status: 500 },
  );
}
