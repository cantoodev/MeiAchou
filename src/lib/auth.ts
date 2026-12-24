import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins";
import { getDb, schema } from "@/db";
import { getServerEnv } from "@/lib/env";
import { logSecurityEvent } from "@/lib/security/audit";
import { ResendEmailSender } from "@/modules/notificacoes/email-sender";

let authInstance: ReturnType<typeof createAuth> | null = null;

function createAuth() {
  const env = getServerEnv();
  const isProd = env.NODE_ENV === "production";
  const allowSandboxLogs =
    !isProd || process.env.ENABLE_SANDBOX_MAGIC_LINK_LOGS === "true";
  const emailSender = new ResendEmailSender();

  return betterAuth({
    secret:
      env.BETTER_AUTH_SECRET ??
      "meiachou-dev-only-auth-secret-replace-before-production-32chars",
    baseURL: env.BETTER_AUTH_URL ?? env.NEXT_PUBLIC_APP_URL,
    trustedOrigins: (request?: Request) => {
      const origins = [env.NEXT_PUBLIC_APP_URL];
      if (!isProd && request) {
        const origin = request.headers.get("origin");
        if (
          origin &&
          /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(
            origin,
          )
        ) {
          origins.push(origin);
        }
      }
      return origins;
    },
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    }),
    session: {
      expiresIn: 60 * 60 * 24 * 14, // 14 dias
      updateAge: 60 * 60 * 24, // renovação diária
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
      },
    },
    advanced: {
      useSecureCookies: isProd,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        path: "/",
      },
    },
    plugins: [
      magicLink({
        expiresIn: 60 * 10, // uso único, validade curta de 10 minutos
        sendMagicLink: async ({ email, url }) => {
          const delivery = await emailSender.send({
            to: email,
            subject: "Seu link de acesso ao Mei Achou",
            text: [
              "Olá!",
              "",
              "Use o link abaixo para entrar na sua área do cliente no Mei Achou (válido por 10 minutos e de uso único):",
              url,
              "",
              "Se você não solicitou este acesso, ignore este e-mail.",
            ].join("\n"),
          });

          logSecurityEvent({
            action: "auth.magic_link_requested",
            outcome: "allow",
            metadata: {
              emailDomain: email.split("@")[1] ?? "unknown",
              deliveryMode: delivery.mode,
            },
          });

          if (allowSandboxLogs) {
            const statusLabel =
              delivery.mode === "resend"
                ? "enviado via Resend"
                : "fallback sandbox — copie o link abaixo";
            console.info(
              [
                "",
                "============================================================",
                `[MAGIC LINK] (${statusLabel})`,
                `E-mail: ${email}`,
                `Link:   ${url}`,
                "============================================================",
                "",
              ].join("\n"),
            );
          }
        },
      }),
    ],
  });
}

export function getAuth() {
  if (!authInstance) {
    authInstance = createAuth();
  }
  return authInstance;
}
