import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import {
  comparePlans,
  resolveEffectivePlan,
  type EffectivePlanState,
} from "./entitlements";

/**
 * Resolve o plano efetivo da conta do usuário a partir das assinaturas ativas no Neon
 * e da janela imutável de trial de 7 dias para contas do modo Assessoria.
 */
export async function getUserPlanState(params: {
  userId: string;
  activeCompanyId?: string;
  isAdmin?: boolean;
}): Promise<EffectivePlanState> {
  if (params.isAdmin) {
    return resolveEffectivePlan({ isAdmin: true });
  }

  const db = getDb();
  const [rows, profile] = await Promise.all([
    db
      .select({
        companyId: schema.subscriptions.companyId,
        plan: schema.subscriptions.plan,
        status: schema.subscriptions.status,
        trialEndsAt: schema.subscriptions.trialEndsAt,
      })
      .from(schema.subscriptions)
      .where(eq(schema.subscriptions.userId, params.userId)),
    db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, params.userId),
      columns: { preferences: true },
    }),
  ]);

  let best = resolveEffectivePlan({ plan: "free", status: "active" });

  // 1. Avalia assinaturas registradas na tabela subscriptions
  for (const row of rows) {
    const candidate = resolveEffectivePlan({
      plan: row.plan,
      status: row.status,
      trialEndsAt: row.trialEndsAt,
    });

    const beatsBest =
      comparePlans(candidate.planId, best.planId) > 0 ||
      (candidate.planId === best.planId && !candidate.isTrial && best.isTrial) ||
      (candidate.planId === best.planId &&
        candidate.isTrial === best.isTrial &&
        params.activeCompanyId &&
        row.companyId === params.activeCompanyId);

    if (beatsBest) {
      best = candidate;
    }
  }

  // 2. Avalia a janela imutável de trial de 7 dias do modo Assessoria
  const trialEndsAt = profile?.preferences?.assessoriaTrialEndsAt;
  if (trialEndsAt) {
    const trialCandidate = resolveEffectivePlan({
      plan: "assessoria",
      status: "trialing",
      trialEndsAt,
    });

    if (comparePlans(trialCandidate.planId, best.planId) > 0) {
      best = trialCandidate;
    } else if (best.planId === "free" && trialCandidate.trialExpired) {
      best = {
        ...best,
        trialExpired: true,
        trialEndsAt: trialCandidate.trialEndsAt,
      };
    }
  }

  return best;
}
