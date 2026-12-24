import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { callStructuredGeminiJson } from "@/modules/ia/provider";
import {
  aiProposalOutputSchema,
  buildFallbackProposalDraft,
  buildProposalAiPrompts,
  PROPOSAL_AI_DISCLAIMER,
  type GeneratedProposalResult,
  type ProposalGenerationContext,
} from "@/modules/ia/proposal-generator";

const requestSchema = z.object({
  companyId: z.string().uuid(),
  matchId: z.string().uuid(),
  suggestedPrice: z.number().min(0).max(500_000_000).nullable().optional(),
  paymentTermDays: z.number().int().min(1).max(180).optional(),
  validityDays: z.number().int().min(15).max(180).optional(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parâmetros inválidos para gerar proposta.", code: "INVALID_INPUT" },
        { status: 400 },
      );
    }

    const { companyId, matchId, suggestedPrice, paymentTermDays, validityDays } = parsed.data;
    await requireCompanyMember(user.id, companyId);

    const db = getDb();
    const [matchRow] = await db
      .select({
        matchId: schema.matches.id,
        opportunityId: schema.opportunities.id,
        numeroControlePncp: schema.opportunities.numeroControlePncp,
        orgaoNome: schema.opportunities.orgaoNome,
        municipio: schema.opportunities.municipio,
        uf: schema.opportunities.uf,
        objeto: schema.opportunities.objeto,
        valorEstimado: schema.opportunities.valorEstimado,
        dataEncerramento: schema.opportunities.dataEncerramento,
      })
      .from(schema.matches)
      .innerJoin(
        schema.opportunities,
        eq(schema.matches.opportunityId, schema.opportunities.id),
      )
      .where(
        and(
          eq(schema.matches.id, matchId),
          eq(schema.matches.companyId, companyId),
        ),
      )
      .limit(1);

    if (!matchRow) {
      return NextResponse.json(
        { error: "Oportunidade não encontrada para esta empresa.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    const [company, cnaes, items] = await Promise.all([
      db.query.companies.findFirst({
        where: eq(schema.companies.id, companyId),
      }),
      db
        .select({ description: schema.companyCnaes.description })
        .from(schema.companyCnaes)
        .where(eq(schema.companyCnaes.companyId, companyId))
        .limit(8),
      db
        .select({
          itemNumber: schema.opportunityItems.itemNumber,
          description: schema.opportunityItems.description,
          quantity: schema.opportunityItems.quantity,
          unit: schema.opportunityItems.unit,
          unitValue: schema.opportunityItems.unitValue,
        })
        .from(schema.opportunityItems)
        .where(eq(schema.opportunityItems.opportunityId, matchRow.opportunityId))
        .orderBy(asc(schema.opportunityItems.itemNumber))
        .limit(20),
    ]);

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    const ctx: ProposalGenerationContext = {
      company: {
        razaoSocial: company.razaoSocial,
        cnpj: company.cnpj,
        porte: company.porte,
        municipio: company.municipio,
        uf: company.uf,
        cnaes: cnaes.map((c) => c.description),
      },
      opportunity: {
        numeroControlePncp: matchRow.numeroControlePncp,
        orgaoNome: matchRow.orgaoNome,
        municipio: matchRow.municipio,
        uf: matchRow.uf,
        objeto: matchRow.objeto,
        valorEstimado:
          matchRow.valorEstimado !== null ? Number(matchRow.valorEstimado) : null,
        dataEncerramento: matchRow.dataEncerramento
          ? matchRow.dataEncerramento.toISOString()
          : null,
      },
      items: items.map((it) => ({
        itemNumber: it.itemNumber,
        description: it.description,
        quantity: it.quantity !== null ? Number(it.quantity) : null,
        unit: it.unit,
        unitValue: it.unitValue !== null ? Number(it.unitValue) : null,
      })),
      suggestedPrice: suggestedPrice ?? null,
      paymentTermDays,
      validityDays,
    };

    const prompts = buildProposalAiPrompts(ctx);
    const aiResult = await callStructuredGeminiJson({
      systemInstruction: prompts.systemInstruction,
      userPrompt: prompts.userPrompt,
      schema: aiProposalOutputSchema,
    });

    const responsePayload: GeneratedProposalResult = aiResult
      ? {
          ...aiResult,
          mode: "gemini",
          disclaimer: PROPOSAL_AI_DISCLAIMER,
        }
      : buildFallbackProposalDraft(ctx);

    return NextResponse.json(responsePayload, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
