import "server-only";
import { z } from "zod";

const isProd = process.env.NODE_ENV === "production";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().url().optional(),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET deve ter pelo menos 32 caracteres")
    .optional(),
  BETTER_AUTH_URL: z.string().url().optional(),
  RATE_LIMIT_PEPPER: z
    .string()
    .min(32, "RATE_LIMIT_PEPPER deve ter pelo menos 32 caracteres")
    .optional(),
  CRON_SECRET: z.string().min(16).optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Mei Achou <acesso@meiachou.com.br>"),
  META_WHATSAPP_TOKEN: z.string().optional(),
  META_WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  META_WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    DATABASE_URL: process.env.DATABASE_URL || undefined,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET || undefined,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || undefined,
    RATE_LIMIT_PEPPER: process.env.RATE_LIMIT_PEPPER || undefined,
    CRON_SECRET: process.env.CRON_SECRET || undefined,
    RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
    EMAIL_FROM: process.env.EMAIL_FROM || undefined,
    META_WHATSAPP_TOKEN: process.env.META_WHATSAPP_TOKEN || undefined,
    META_WHATSAPP_PHONE_NUMBER_ID:
      process.env.META_WHATSAPP_PHONE_NUMBER_ID || undefined,
    META_WHATSAPP_WEBHOOK_VERIFY_TOKEN:
      process.env.META_WHATSAPP_WEBHOOK_VERIFY_TOKEN || undefined,
    META_APP_SECRET: process.env.META_APP_SECRET || undefined,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Configuração de ambiente inválida: ${issues}`);
  }

  if (isProd) {
    if (!parsed.data.DATABASE_URL) {
      throw new Error("DATABASE_URL é obrigatória em produção.");
    }
    if (!parsed.data.BETTER_AUTH_SECRET) {
      throw new Error("BETTER_AUTH_SECRET é obrigatória em produção.");
    }
    if (!parsed.data.RATE_LIMIT_PEPPER) {
      throw new Error("RATE_LIMIT_PEPPER é obrigatória em produção.");
    }
    if (!parsed.data.CRON_SECRET) {
      throw new Error("CRON_SECRET é obrigatória em produção.");
    }
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}
