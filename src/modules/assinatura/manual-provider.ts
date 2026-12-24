import "server-only";
import type { BillingProvider, CheckoutRequest, CheckoutResult } from "./types";

/**
 * Adaptador temporário enquanto a integração com AbacatePay fica para o final do projeto.
 * Mantém a interface de cobrança estável para o restante do monólito.
 */
export class ManualDevBillingProvider implements BillingProvider {
  readonly name = "manual_dev" as const;

  async createCheckout(_input: CheckoutRequest): Promise<CheckoutResult> {
    return {
      mode: "deferred_manual",
      checkoutUrl: null,
      message:
        "Cobrança online será ativada na etapa final (integração AbacatePay). Use a ativação manual de teste no admin.",
    };
  }

  async getCustomerPortalUrl(_externalCustomerId: string): Promise<string | null> {
    return null;
  }
}

export function getBillingProvider(): BillingProvider {
  return new ManualDevBillingProvider();
}
