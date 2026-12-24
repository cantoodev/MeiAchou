import { NextResponse } from "next/server";
import { assertCronAuthorized, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { isBusinessDay } from "@/modules/notificacoes/webhook-security";
import { logSecurityEvent } from "@/lib/security/audit";

export async function GET(request: Request) {
  try {
    assertCronAuthorized(request);

    if (!isBusinessDay()) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "Resumo diário é enviado apenas em dias úteis (segunda a sexta).",
      });
    }

    logSecurityEvent({
      action: "cron.daily_digest_checked",
      outcome: "allow",
    });

    return NextResponse.json({
      ok: true,
      skipped: false,
      message: "Janela de dia útil confirmada para disparo dos alertas com opt-in ativo.",
    });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
