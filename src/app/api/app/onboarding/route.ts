import { NextResponse } from "next/server";
import { and, eq, gte, isNull, or } from "drizzle-orm";
import { ZodError } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { logSecurityEvent } from "@/lib/security/audit";
import { lookupCompanyByCnpj } from "@/modules/consulta-cnpj/service";
import { onboardingInputSchema } from "@/modules/consulta-cnpj/onboarding-schema";
import { ingestPncpOpportunitiesForUf } from "@/modules/ingestao-pncp/service";
import { computeAndPersistMatchesForCompany } from "@/modules/matching/service";
import { recordUserConsent } from "@/modules/notificacoes/service";
import { canAddAnotherCompany } from "@/modules/planos/entitlements";
import { getUserPlanState } from "@/modules/planos/service";

/**
 * Vincula uma empresa real (CNPJ) de qualquer uma das 27 UFs ao usuário autenticado,
 * valida o limite multi-empresa por plano (Assessoria ou Trial de 7 dias), preserva
 * preferências existentes, registra consentimentos LGPD, dispara ingestão PNCP sob
 * demanda caso a UF da empresa ainda não tenha editais abertos no Neon e gera os
 * matches iniciais.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();

    const body = await request.json().catch(() => null);
    const parsed = onboardingInputSchema.parse(body);

    const db = getDb();
    const [existingMemberships, userProfile] = await Promise.all([
      db
        .select({
          companyId: schema.companyMemberships.companyId,
          cnpj: schema.companies.cnpj,
        })
        .from(schema.companyMemberships)
        .innerJoin(
          schema.companies,
          eq(schema.companyMemberships.companyId, schema.companies.id),
        )
        .where(eq(schema.companyMemberships.userId, user.id)),
      db.query.userProfiles.findFirst({
        where: eq(schema.userProfiles.userId, user.id),
        columns: { role: true, whatsapp: true, preferences: true },
      }),
    ]);

    const isAdmin = userProfile?.role === "admin";
    const alreadyLinked = existingMemberships.some((item) => item.cnpj === parsed.cnpj);

    if (!alreadyLinked && existingMemberships.length >= 1) {
      const planState = await getUserPlanState({ userId: user.id, isAdmin });
      const check = canAddAnotherCompany(planState, existingMemberships.length);
      if (!check.allowed) {
        logSecurityEvent({
          action: "onboarding.multi_company_blocked",
          outcome: "deny",
          actorId: user.id,
          metadata: {
            plan: planState.planId,
            isTrial: planState.isTrial,
            trialExpired: planState.trialExpired,
            currentCompanies: existingMemberships.length,
          },
        });
        return NextResponse.json(
          {
            error:
              check.reason ??
              "Gerenciar múltiplos CNPJs é exclusivo do plano Assessoria.",
            code: "PLAN_UPGRADE_REQUIRED",
            requiredPlan: check.requiredPlan ?? "assessoria",
          },
          { status: 403 },
        );
      }
    }

    const lookup = await lookupCompanyByCnpj(parsed.cnpj);
    if (!lookup) {
      return NextResponse.json(
        {
          error: "Não encontramos dados públicos para este CNPJ. Confira o número e tente novamente.",
          code: "CNPJ_NOT_FOUND",
        },
        { status: 404 },
      );
    }

    const companyRow = await db.query.companies.findFirst({
      where: eq(schema.companies.cnpj, lookup.cnpj),
    });

    if (!companyRow) {
      return NextResponse.json(
        { error: "Não foi possível salvar os dados da empresa agora.", code: "COMPANY_SAVE_ERROR" },
        { status: 500 },
      );
    }

    // 1. Vínculo multi-tenant (usuário <-> empresa)
    await db
      .insert(schema.companyMemberships)
      .values({
        userId: user.id,
        companyId: companyRow.id,
        role: "owner",
      })
      .onConflictDoNothing();

    // 2. Perfil e preferências de matching (preserva role admin, whatsapp prévio e dados de Assessoria/trial)
    const existingPrefs = userProfile?.preferences ?? {};
    const mergedPreferences = {
      ...existingPrefs,
      radiusKm: parsed.radiusKm,
      minValue: parsed.minValue ?? existingPrefs.minValue,
      maxValue: parsed.maxValue ?? existingPrefs.maxValue,
    };
    const resolvedWhatsapp = parsed.whatsapp || userProfile?.whatsapp || null;

    await db
      .insert(schema.userProfiles)
      .values({
        userId: user.id,
        role: isAdmin ? "admin" : "customer",
        whatsapp: resolvedWhatsapp,
        preferences: mergedPreferences,
      })
      .onConflictDoUpdate({
        target: schema.userProfiles.userId,
        set: {
          whatsapp: resolvedWhatsapp,
          preferences: mergedPreferences,
          updatedAt: new Date(),
        },
      });

    // 3. Assinatura inicial no Teste Grátis (AbacatePay será plugado na Onda 5)
    const existingSub = await db.query.subscriptions.findFirst({
      where: eq(schema.subscriptions.companyId, companyRow.id),
      columns: { id: true },
    });

    if (!existingSub) {
      await db.insert(schema.subscriptions).values({
        userId: user.id,
        companyId: companyRow.id,
        provider: "manual_dev",
        plan: "free",
        status: "active",
      });
    }

    // 4. Consentimentos LGPD (Termos, E-mail e WhatsApp)
    await Promise.all([
      recordUserConsent({
        userId: user.id,
        channel: "terms",
        granted: true,
        origin: "onboarding_web",
      }),
      recordUserConsent({
        userId: user.id,
        channel: "email",
        granted: parsed.emailOptIn,
        origin: "onboarding_web",
      }),
      recordUserConsent({
        userId: user.id,
        channel: "whatsapp",
        granted: Boolean(resolvedWhatsapp && parsed.whatsappOptIn),
        origin: "onboarding_web",
      }),
    ]);

    // 5. Ingestão sob demanda: se a UF da empresa ainda não tem editais abertos no Neon,
    // puxa as 2 primeiras páginas do PNCP daquela UF antes de calcular os matches.
    const existingOpenForUf = await db.query.opportunities.findFirst({
      where: and(
        eq(schema.opportunities.uf, companyRow.uf.toUpperCase()),
        or(
          isNull(schema.opportunities.dataEncerramento),
          gte(schema.opportunities.dataEncerramento, new Date()),
        ),
      ),
      columns: { id: true },
    });

    if (!existingOpenForUf) {
      await ingestPncpOpportunitiesForUf({
        uf: companyRow.uf,
        startPage: 1,
        maxPages: 2,
      }).catch(() => null);
    }

    // 6. Gera e persiste matches reais contra a base PNCP da UF no Neon
    const matchSummary = await computeAndPersistMatchesForCompany(companyRow.id);

    logSecurityEvent({
      action: "onboarding.company_linked",
      outcome: "allow",
      actorId: user.id,
      companyId: companyRow.id,
      metadata: {
        uf: companyRow.uf,
        onDemandIngestTriggered: !existingOpenForUf,
        evaluated: matchSummary.evaluatedCount,
        vale: matchSummary.valeCount,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        companyId: companyRow.id,
        matchSummary,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: error.issues[0]?.message ?? "Verifique os dados preenchidos.",
          code: "INVALID_ONBOARDING",
        },
        { status: 400 },
      );
    }
    return toSafeErrorResponse(error);
  }
}
