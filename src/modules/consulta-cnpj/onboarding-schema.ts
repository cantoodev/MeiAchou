import { z } from "zod";
import { isValidCnpj, stripCnpj } from "@/lib/security/cnpj";

export const onboardingInputSchema = z.object({
  cnpj: z
    .string()
    .transform((v) => stripCnpj(v))
    .refine((v) => isValidCnpj(v), "Informe um CNPJ válido com 14 dígitos."),
  radiusKm: z.number().int().min(10).max(500).default(80),
  minValue: z.number().min(0).max(1_000_000).nullable().optional(),
  maxValue: z.number().min(0).max(10_000_000).nullable().optional(),
  whatsapp: z
    .string()
    .optional()
    .transform((v) => (v ? v.replace(/\D/g, "") : ""))
    .refine(
      (v) => v.length === 0 || (v.length >= 10 && v.length <= 13),
      "Informe um WhatsApp válido com DDD.",
    ),
  whatsappOptIn: z.boolean().default(false),
  emailOptIn: z.boolean().default(true),
  termsAccepted: z.literal(true, {
    message: "É necessário aceitar os Termos de Uso e a Política de Privacidade.",
  }),
});

export type OnboardingInput = z.infer<typeof onboardingInputSchema>;
