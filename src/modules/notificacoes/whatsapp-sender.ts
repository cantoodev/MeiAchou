import "server-only";
import { getServerEnv } from "@/lib/env";
import { assertAllowedExternalUrl } from "@/lib/security/ssrf";
import type {
  WhatsAppSender,
  WhatsAppSendResult,
  WhatsAppTemplateMessage,
} from "./types";

/**
 * Cliente oficial Meta WhatsApp Cloud API.
 * Envia exclusivamente templates de utilidade aprovados (nunca automação não oficial).
 */
export class MetaWhatsAppSender implements WhatsAppSender {
  async sendUtilityTemplate(
    message: WhatsAppTemplateMessage,
  ): Promise<WhatsAppSendResult> {
    const env = getServerEnv();
    if (!env.META_WHATSAPP_TOKEN || !env.META_WHATSAPP_PHONE_NUMBER_ID) {
      return { sent: false, externalMessageId: null, mode: "dev_noop" };
    }

    const phoneId = env.META_WHATSAPP_PHONE_NUMBER_ID.replace(/\D/g, "");
    const endpoint = assertAllowedExternalUrl(
      `https://graph.facebook.com/v21.0/${phoneId}/messages`,
      ["graph.facebook.com"],
    );

    const toDigits = message.toPhoneE164.replace(/\D/g, "");
    const res = await fetch(endpoint.toString(), {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      headers: {
        Authorization: `Bearer ${env.META_WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toDigits,
        type: "template",
        template: {
          name: message.templateName,
          language: { code: message.languageCode ?? "pt_BR" },
          components: [
            {
              type: "body",
              parameters: message.bodyParameters.map((text) => ({
                type: "text",
                text: text.slice(0, 200),
              })),
            },
          ],
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Meta WhatsApp API retornou HTTP ${res.status}.`);
    }

    const payload = (await res.json().catch(() => null)) as {
      messages?: Array<{ id?: string }>;
    } | null;

    return {
      sent: true,
      externalMessageId: payload?.messages?.[0]?.id ?? null,
      mode: "meta_cloud_api",
    };
  }
}
