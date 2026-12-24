import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { computeAndPersistMatchesForCompany } from "@/modules/matching/service";
import { recordUserConsent } from "@/modules/notificacoes/service";

const preferencesUpdateSchema = z.object({
  companyId: z.string().uuid(),
  radiusKm: z.number().int().min(10).max(1000),
  minValue: z.number().min(0).max(100_000_000).nullable().optional(),
  maxValue: z.number().min(0).max(100_000_000).nullable().optional(),
  includedTerms: z
    .array(z.string().min(2).max(60))
    .max(40)
    .default([]),
  excludedTerms: z
    .array(z.string().min(2).max(60))
    .max(40)
    .default([]),
  notificationScope: z.enum(["vale_only", "vale_and_avalie"]).default("vale_only"),
  // Campos mantidos opcionais em standby para reativação futura de canais externos
  whatsapp: z.string().max(24).nullable().optional(),
  emailOptIn: z.boolean().optional(),
  whatsappOptIn: z.boolean().optional(),
  recalculateMatches: z.boolean().default(true),
});

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const db = getDb();

    const [profile, recentConsents] = await Promise.all([
      db.query.userProfiles.findFirst({
        where: eq(schema.userProfiles.userId, user.id),
      }),
      db
        .select()
        .from(schema.consents)
        .where(eq(schema.consents.userId, user.id))
        .orderBy(desc(schema.consents.recordedAt))
        .limit(20),
    ]);

    const latestByChannel = new Map<string, boolean>();
    for (const c of recentConsents) {
      if (!latestByChannel.has(c.channel)) {
        latestByChannel.set(c.channel, c.granted);
      }
    }

    return NextResponse.json(
      {
        radiusKm: profile?.preferences?.radiusKm ?? 80,
        minValue: profile?.preferences?.minValue ?? null,
        maxValue: profile?.preferences?.maxValue ?? null,
        includedTerms: profile?.preferences?.includedTerms ?? [],
        excludedTerms: profile?.preferences?.excludedTerms ?? [],
        notificationScope:
          profile?.preferences?.notificationScope === "vale_and_avalie"
            ? "vale_and_avalie"
            : "vale_only",
        whatsapp: profile?.whatsapp ?? "",
        emailOptIn: latestByChannel.get("email") ?? false,
        whatsappOptIn: latestByChannel.get("whatsapp") ?? false,
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = preferencesUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Preferências inválidas.", code: "INVALID_PREFERENCES" },
        { status: 400 },
      );
    }

    const input = parsed.data;
    await requireCompanyMember(user.id, input.companyId);

    const sanitizedIncludedTerms = Array.from(
      new Set(
        input.includedTerms
          .map((t) => sanitizePlainText(t, 60).toLowerCase())
          .filter((t) => t.length >= 2),
      ),
    );

    const sanitizedExcludedTerms = Array.from(
      new Set(
        input.excludedTerms
          .map((t) => sanitizePlainText(t, 60).toLowerCase())
          .filter((t) => t.length >= 2),
      ),
    );

    const db = getDb();
    const existingProfile = await db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, user.id),
      columns: { preferences: true, whatsapp: true },
    });

    const cleanWhatsapp =
      input.whatsapp !== undefined
        ? input.whatsapp
          ? input.whatsapp.replace(/\D/g, "").slice(0, 15) || null
          : null
        : (existingProfile?.whatsapp ?? null);

    const mergedPreferences = {
      ...(existingProfile?.preferences ?? {}),
      radiusKm: input.radiusKm,
      minValue: input.minValue ?? undefined,
      maxValue: input.maxValue ?? undefined,
      includedTerms: sanitizedIncludedTerms,
      excludedTerms: sanitizedExcludedTerms,
      notificationScope: input.notificationScope,
    };

    await db
      .insert(schema.userProfiles)
      .values({
        userId: user.id,
        role: "customer",
        whatsapp: cleanWhatsapp,
        preferences: mergedPreferences,
      })
      .onConflictDoUpdate({
        target: schema.userProfiles.userId,
        set: {
          whatsapp: cleanWhatsapp,
          preferences: mergedPreferences,
          updatedAt: new Date(),
        },
      });

    // Canais externos (e-mail/WhatsApp) só gravam consentimento quando enviados explicitamente
    const consentTasks: Array<Promise<unknown>> = [];
    if (typeof input.emailOptIn === "boolean") {
      consentTasks.push(
        recordUserConsent({
          userId: user.id,
          channel: "email",
          granted: input.emailOptIn,
          origin: "alerts_panel",
        }),
      );
    }
    if (typeof input.whatsappOptIn === "boolean") {
      consentTasks.push(
        recordUserConsent({
          userId: user.id,
          channel: "whatsapp",
          granted: Boolean(cleanWhatsapp && input.whatsappOptIn),
          origin: "alerts_panel",
        }),
      );
    }
    if (consentTasks.length > 0) {
      await Promise.all(consentTasks);
    }

    const matchSummary = input.recalculateMatches
      ? await computeAndPersistMatchesForCompany(input.companyId)
      : null;

    return NextResponse.json(
      {
        ok: true,
        radiusKm: input.radiusKm,
        notificationScope: input.notificationScope,
        includedTerms: sanitizedIncludedTerms,
        excludedTerms: sanitizedExcludedTerms,
        matchSummary,
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
