import "server-only";
import { getServerEnv } from "@/lib/env";
import { assertAllowedExternalUrl } from "@/lib/security/ssrf";
import type { EmailMessage, EmailSender, EmailSendResult } from "./types";

export class ResendEmailSender implements EmailSender {
  async send(message: EmailMessage): Promise<EmailSendResult> {
    const env = getServerEnv();
    const isProd = env.NODE_ENV === "production";
    const allowSandboxFallback =
      !isProd || process.env.ENABLE_SANDBOX_MAGIC_LINK_LOGS === "true";

    if (!env.RESEND_API_KEY) {
      return { sent: false, externalId: null, mode: "dev_noop" };
    }

    const endpoint = assertAllowedExternalUrl("https://api.resend.com/emails", [
      "api.resend.com",
    ]);

    const res = await fetch(endpoint.toString(), {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as {
        message?: string;
        name?: string;
      } | null;

      // Em dev ou homologação temporária (ENABLE_SANDBOX_MAGIC_LINK_LOGS=true),
      // faz fallback para dev_noop quando o Resend bloqueia domínio não verificado (403/422).
      if (allowSandboxFallback && (res.status === 403 || res.status === 422)) {
        console.warn(
          `[SANDBOX FALLBACK] Resend recusou o envio para ${message.to} (HTTP ${res.status}${errBody?.message ? `: ${errBody.message}` : ""}). Usando fallback nos logs.`,
        );
        return { sent: false, externalId: null, mode: "dev_noop" };
      }

      throw new Error(`Falha ao enviar e-mail transacional (HTTP ${res.status}).`);
    }

    const data = (await res.json().catch(() => null)) as { id?: string } | null;
    return {
      sent: true,
      externalId: data?.id ?? null,
      mode: "resend",
    };
  }
}
