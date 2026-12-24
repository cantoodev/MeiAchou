import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireCompanyMember } from "@/lib/security/session";
import { SecurityHttpError } from "@/lib/security/auth-guard";
import { sanitizePlainText } from "@/lib/security/sanitize";
import {
  calculateProposalPricing,
  proposalPricingInputSchema,
} from "./calculator";

export const saveProposalKitSchema = z.object({
  companyId: z.string().uuid(),
  matchId: z.string().uuid(),
  checklist: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        label: z.string().min(1).max(200),
        done: z.boolean(),
      }),
    )
    .max(20),
  pricingInputs: proposalPricingInputSchema,
  draftText: z.string().max(8000).optional(),
});

export async function getProposalKitForMatch(
  userId: string,
  companyId: string,
  matchId: string,
) {
  await requireCompanyMember(userId, companyId);

  const db = getDb();
  const match = await db.query.matches.findFirst({
    where: and(
      eq(schema.matches.id, matchId),
      eq(schema.matches.companyId, companyId),
    ),
    columns: { id: true, opportunityId: true },
  });

  if (!match) {
    throw new SecurityHttpError(
      404,
      "MATCH_NOT_FOUND",
      "Oportunidade não encontrada para esta empresa.",
    );
  }

  const [savedKit, pncpItems] = await Promise.all([
    db.query.proposalKits.findFirst({
      where: and(
        eq(schema.proposalKits.matchId, matchId),
        eq(schema.proposalKits.companyId, companyId),
      ),
    }),
    db
      .select({
        id: schema.opportunityItems.id,
        itemNumber: schema.opportunityItems.itemNumber,
        description: schema.opportunityItems.description,
        quantity: schema.opportunityItems.quantity,
        unit: schema.opportunityItems.unit,
        unitValue: schema.opportunityItems.unitValue,
      })
      .from(schema.opportunityItems)
      .where(eq(schema.opportunityItems.opportunityId, match.opportunityId))
      .orderBy(asc(schema.opportunityItems.itemNumber))
      .limit(30),
  ]);

  return {
    kit: savedKit
      ? {
          id: savedKit.id,
          checklist: savedKit.checklist,
          pricingInputs: savedKit.pricingInputs,
          pricingResult: savedKit.pricingResult,
          draftText: savedKit.draftText,
          updatedAt: savedKit.updatedAt.toISOString(),
        }
      : null,
    pncpItems: pncpItems.map((it) => ({
      id: it.id,
      itemNumber: it.itemNumber,
      description: it.description,
      quantity: it.quantity !== null ? Number(it.quantity) : 1,
      unit: it.unit ?? "UN",
      unitValue: it.unitValue !== null ? Number(it.unitValue) : null,
    })),
  };
}

export async function saveProposalKitForCompany(
  userId: string,
  rawInput: unknown,
) {
  const parsed = saveProposalKitSchema.parse(rawInput);
  await requireCompanyMember(userId, parsed.companyId);

  const db = getDb();
  const match = await db.query.matches.findFirst({
    where: and(
      eq(schema.matches.id, parsed.matchId),
      eq(schema.matches.companyId, parsed.companyId),
    ),
    columns: { id: true },
  });

  if (!match) {
    throw new SecurityHttpError(
      404,
      "MATCH_NOT_FOUND",
      "Oportunidade não encontrada para esta empresa.",
    );
  }

  const pricingResult = calculateProposalPricing(parsed.pricingInputs);
  const safeDraft = parsed.draftText
    ? sanitizePlainText(parsed.draftText, 8000)
    : null;

  const [saved] = await db
    .insert(schema.proposalKits)
    .values({
      matchId: parsed.matchId,
      companyId: parsed.companyId,
      checklist: parsed.checklist,
      pricingInputs: parsed.pricingInputs,
      pricingResult,
      draftText: safeDraft,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.proposalKits.matchId,
      set: {
        checklist: parsed.checklist,
        pricingInputs: parsed.pricingInputs,
        pricingResult,
        draftText: safeDraft,
        updatedAt: new Date(),
      },
    })
    .returning();

  return { kit: saved, pricingResult };
}
