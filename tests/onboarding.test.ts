import { describe, expect, it } from "vitest";
import { onboardingInputSchema } from "@/modules/consulta-cnpj/onboarding-schema";

describe("Onboarding: validação de CNPJ, raio, WhatsApp e aceite LGPD", () => {
  it("aceita payload válido e normaliza CNPJ e WhatsApp", () => {
    const parsed = onboardingInputSchema.parse({
      cnpj: "11.222.333/0001-81",
      radiusKm: 80,
      minValue: 1500,
      maxValue: 80000,
      whatsapp: "(31) 99999-8888",
      whatsappOptIn: true,
      emailOptIn: true,
      termsAccepted: true,
    });

    expect(parsed.cnpj).toBe("11222333000181");
    expect(parsed.whatsapp).toBe("31999998888");
  });

  it("rejeita onboarding sem aceite explícito dos termos ou com CNPJ inválido", () => {
    expect(() =>
      onboardingInputSchema.parse({
        cnpj: "11222333000181",
        radiusKm: 80,
        termsAccepted: false,
      }),
    ).toThrow();

    expect(() =>
      onboardingInputSchema.parse({
        cnpj: "00000000000000",
        radiusKm: 80,
        termsAccepted: true,
      }),
    ).toThrow();
  });
});
