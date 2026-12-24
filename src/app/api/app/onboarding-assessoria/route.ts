import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z, ZodError } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { logSecurityEvent } from "@/lib/security/audit";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { recordUserConsent } from "@/modules/notificacoes/service";
import { computeAssessoriaTrialWindow } from "@/modules/planos/entitlements";

const assessoriaOnboardingSchema = z.object({
  assessoriaName: z
    .string()
    .trim()
    .min(2, "Informe o nome da sua assessoria ou consultoria.")
    .max(100, "Nome muito longo."),
  whatsapp: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((val) => (val ? val.replace(/\D/g, "").slice(0, 15) : "")),
  whatsappOptIn: z.boolean().default(false),
  emailOptIn: z.boolean().default(true),
  termsAccepted: z.literal(true, {
    error: "É necessário aceitar os Termos de Uso e a Política de Privacidade.",
  }),
});

/**
 * Conclui o cadastro da conta no modo Assessoria sem exigir CNPJ nesta etapa.
 * Ativa uma janela imutável de 7 dias de teste grátis (máx. 3 CNPJs clientes no trial).
 * Se a conta já utilizou o trial antes, as datas originais são preservadas sem reinício.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();

    const body = await request.json().catch(() => null);
    const parsed = assessoriaOnboardingSchema.parse(body);
    const cleanName = sanitizePlainText(parsed.assessoriaName, 100);

    const db = getDb();
    const existingProfile = await db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, user.id),
      columns: { role: true, preferences: true },
    });

    const existingPrefs = existingProfile?.preferences ?? {};
    const trialWindow = computeAssessoriaTrialWindow({
      existingStartedAt: existingPrefs.assessoriaTrialStartedAt,
      existingEndsAt: existingPrefs.assessoriaTrialEndsAt,
    });

    const nextPreferences = {
      ...existingPrefs,
      accountType: "assessoria" as const,
      assessoriaName: cleanName,
      assessoriaTrialStartedAt: trialWindow.startedAt,
      assessoriaTrialEndsAt: trialWindow.endsAt,
    };

    await db
      .insert(schema.userProfiles)
      .values({
        userId: user.id,
        role: existingProfile?.role === "admin" ? "admin" : "customer",
        whatsapp: parsed.whatsapp || null,
        preferences: nextPreferences,
      })
      .onConflictDoUpdate({
        target: schema.userProfiles.userId,
        set: {
          whatsapp: parsed.whatsapp || null,
          preferences: nextPreferences,
          updatedAt: new Date(),
        },
      });

    await Promise.all([
      recordUserConsent({
        userId: user.id,
        channel: "terms",
        granted: true,
        origin: "onboarding_assessoria_web",
      }),
      recordUserConsent({
        userId: user.id,
        channel: "email",
        granted: parsed.emailOptIn,
        origin: "onboarding_assessoria_web",
      }),
      recordUserConsent({
        userId: user.id,
        channel: "whatsapp",
        granted: Boolean(parsed.whatsapp && parsed.whatsappOptIn),
        origin: "onboarding_assessoria_web",
      }),
    ]);

    logSecurityEvent({
      action: "onboarding.assessoria_created",
      outcome: "allow",
      actorId: user.id,
      metadata: {
        trialAlreadyUsed: trialWindow.alreadyUsed,
        trialEndsAt: trialWindow.endsAt,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        assessoriaName: cleanName,
        trialEndsAt: trialWindow.endsAt,
        trialAlreadyUsed: trialWindow.alreadyUsed,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: error.issues[0]?.message ?? "Verifique os dados preenchidos.",
          code: "INVALID_ASSESSORIA_ONBOARDING",
        },
        { status: 400 },
      );
    }
    return toSafeErrorResponse(error);
  }
}
