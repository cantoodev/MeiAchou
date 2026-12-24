import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getOptionalDb, schema } from "@/db";
import { getServerEnv } from "@/lib/env";
import { logSecurityEvent } from "@/lib/security/audit";
import {
  isOptOutMessage,
  verifyMetaChallengeToken,
  verifyMetaWebhookSignature,
} from "@/modules/notificacoes/webhook-security";
import { recordUserConsent } from "@/modules/notificacoes/service";

/**
 * Verificação de desafio (challenge) do webhook oficial da Meta WhatsApp Cloud API.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const expectedToken = getServerEnv().META_WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (mode === "subscribe" && verifyMetaChallengeToken(token, expectedToken) && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

interface MetaWebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        statuses?: Array<{ id?: string; status?: string }>;
        messages?: Array<{ from?: string; text?: { body?: string } }>;
      };
    }>;
  }>;
}

/**
 * Recebimento autenticado (HMAC-SHA256 sobre corpo bruto) de status e opt-out do WhatsApp.
 */
export async function POST(request: Request) {
  const appSecret = getServerEnv().META_APP_SECRET;
  if (!appSecret) {
    return NextResponse.json({ error: "Webhook não configurado." }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");

  if (!verifyMetaWebhookSignature(rawBody, signature, appSecret)) {
    logSecurityEvent({
      action: "webhook.whatsapp_invalid_signature",
      outcome: "deny",
    });
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }

  let payload: MetaWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as MetaWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
  }

  const db = getOptionalDb();
  if (db) {
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        // 1. Atualiza status de entrega de forma idempotente pelo externalMessageId
        for (const st of change.value?.statuses ?? []) {
          if (!st.id || !st.status) continue;
          await db
            .update(schema.notifications)
            .set({ deliveryStatus: st.status.slice(0, 40) })
            .where(eq(schema.notifications.externalMessageId, st.id));
        }

        // 2. Processa opt-out imediato por palavra-chave (PARAR / SAIR / CANCELAR)
        for (const msg of change.value?.messages ?? []) {
          const fromPhone = msg.from?.replace(/\D/g, "");
          const body = msg.text?.body ?? "";
          if (!fromPhone || !isOptOutMessage(body)) continue;

          const profile = await db.query.userProfiles.findFirst({
            where: eq(schema.userProfiles.whatsapp, fromPhone),
            columns: { userId: true },
          });

          if (profile) {
            await recordUserConsent({
              userId: profile.userId,
              channel: "whatsapp",
              granted: false,
              origin: "whatsapp_reply_opt_out",
            });
          }
        }
      }
    }
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
