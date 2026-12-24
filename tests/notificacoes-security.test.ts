import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  isBusinessDay,
  isOptOutMessage,
  verifyMetaChallengeToken,
  verifyMetaWebhookSignature,
} from "@/modules/notificacoes/webhook-security";

describe("Segurança de webhooks Meta WhatsApp, opt-out e dia útil", () => {
  const secret = "meta-app-secret-teste-seguro-32chars";
  const rawPayload = JSON.stringify({ object: "whatsapp_business_account", entry: [] });

  it("aceita assinatura HMAC-SHA256 válida sobre o corpo bruto e rejeita payload adulterado", () => {
    const validSig =
      "sha256=" +
      crypto.createHmac("sha256", secret).update(rawPayload, "utf8").digest("hex");

    expect(verifyMetaWebhookSignature(rawPayload, validSig, secret)).toBe(true);
    expect(verifyMetaWebhookSignature(`${rawPayload} `, validSig, secret)).toBe(false);
    expect(verifyMetaWebhookSignature(rawPayload, "sha256=invalido", secret)).toBe(false);
    expect(verifyMetaWebhookSignature(rawPayload, null, secret)).toBe(false);
  });

  it("valida token de challenge da Meta em tempo constante", () => {
    expect(verifyMetaChallengeToken("tok-123", "tok-123")).toBe(true);
    expect(verifyMetaChallengeToken("tok-124", "tok-123")).toBe(false);
    expect(verifyMetaChallengeToken(null, "tok-123")).toBe(false);
  });

  it("identifica palavras de opt-out imediato e respeita regra de dias úteis", () => {
    expect(isOptOutMessage("PARAR")).toBe(true);
    expect(isOptOutMessage("  sair ")).toBe(true);
    expect(isOptOutMessage("Tenho interesse")).toBe(false);

    // 2026-12-21 é segunda-feira; 2026-12-20 é domingo
    expect(isBusinessDay(new Date("2026-12-21T12:00:00Z"))).toBe(true);
    expect(isBusinessDay(new Date("2026-12-20T12:00:00Z"))).toBe(false);
  });
});
