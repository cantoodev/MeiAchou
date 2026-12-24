export type SubscriptionPlan = "free" | "essencial" | "pronto_para_disputar";

export type SubscriptionStatus =
  | "inactive"
  | "trialing"
  | "active"
  | "past_due"
  | "cancelled";

export interface CheckoutRequest {
  userId: string;
  companyId: string;
  plan: Exclude<SubscriptionPlan, "free">;
  customerEmail: string;
  customerName: string;
}

export interface CheckoutResult {
  mode: "deferred_manual" | "hosted_checkout";
  checkoutUrl: string | null;
  message: string;
}

/**
 * Interface de cobrança desacoplada.
 * Permite desenvolver e testar todo o produto agora e plugar o AbacatePay ao final
 * sem alterar rotas de negócio nem controle de acesso.
 */
export interface BillingProvider {
  readonly name: "manual_dev" | "abacatepay";
  createCheckout(input: CheckoutRequest): Promise<CheckoutResult>;
  getCustomerPortalUrl(externalCustomerId: string): Promise<string | null>;
}

export function canAccessProposalKit(
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
): boolean {
  const isEntitled = status === "active" || status === "trialing";
  return isEntitled && plan === "pronto_para_disputar";
}

export function canAccessPaidRadar(
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
): boolean {
  const isEntitled = status === "active" || status === "trialing";
  return isEntitled && (plan === "essencial" || plan === "pronto_para_disputar");
}
