import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { listCompanyDocuments } from "@/modules/documentos/service";
import { analyzeOpportunityWatchdog } from "@/modules/ia/watchdog";
import { callStructuredGeminiJson } from "@/modules/ia/provider";
import {
  aiCopilotOutputSchema,
  buildCopilotAiPrompts,
  buildFallbackCopilotReply,
  COPILOT_DISCLAIMER,
  type CopilotContextInput,
  type CopilotReplyResult,
} from "@/modules/ia/copilot";

const requestSchema = z.object({
  companyId: z.string().uuid(),
  matchId: z.string().uuid(),
  question: z.string().trim().min(3).max(500),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Informe uma pergunta válida para o Copiloto.", code: "INVALID_INPUT" },
        { status: 400 },
      );
    }

    const { companyId, matchId, question } = parsed.data;
    await requireCompanyMember(user.id, companyId);

    const db = getDb();
    const [matchRow] = await db
      .select({
        matchId: schema.matches.id,
        score: schema.matches.score,
        semaforo: schema.matches.semaforo,
        reasons: schema.matches.reasons,
        numeroControlePncp: schema.opportunities.numeroControlePncp,
        orgaoNome: schema.opportunities.orgaoNome,
        municipio: schema.opportunities.municipio,
        uf: schema.opportunities.uf,
        objeto: schema.opportunities.objeto,
        valorEstimado: schema.opportunities.valorEstimado,
        dataEncerramento: schema.opportunities.dataEncerramento,
        exclusivoMeEpp: schema.opportunities.exclusivoMeEpp,
        linkSistemaOrigem: schema.opportunities.linkSistemaOrigem,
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

    const [company, docs] = await Promise.all([
      db.query.companies.findFirst({
        where: eq(schema.companies.id, companyId),
      }),
      listCompanyDocuments(user.id, companyId),
    ]);

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    const valorEstimado =
      matchRow.valorEstimado !== null ? Number(matchRow.valorEstimado) : null;
    const dataEncerramento = matchRow.dataEncerramento
      ? matchRow.dataEncerramento.toISOString()
      : null;

    const watchdog = analyzeOpportunityWatchdog({
      objeto: matchRow.objeto,
      valorEstimado,
      dataEncerramento,
      exclusivoMeEpp: matchRow.exclusivoMeEpp,
      linkSistemaOrigem: matchRow.linkSistemaOrigem,
      companyPorte: company.porte,
    });

    const ctx: CopilotContextInput = {
      question: sanitizePlainText(question, 500),
      company: {
        razaoSocial: company.razaoSocial,
        porte: company.porte,
        municipio: company.municipio,
        uf: company.uf,
        validDocsCount: docs.filter((d) => d.status === "valid").length,
        totalDocsCount: docs.length,
      },
      opportunity: {
        numeroControlePncp: matchRow.numeroControlePncp,
        orgaoNome: matchRow.orgaoNome,
        municipio: matchRow.municipio,
        uf: matchRow.uf,
        objeto: matchRow.objeto,
        valorEstimado,
        dataEncerramento,
        semaforo: matchRow.semaforo,
        score: matchRow.score,
        reasons: matchRow.reasons,
      },
      watchdog,
    };

    const prompts = buildCopilotAiPrompts(ctx);
    const aiResult = await callStructuredGeminiJson({
      systemInstruction: prompts.systemInstruction,
      userPrompt: prompts.userPrompt,
      schema: aiCopilotOutputSchema,
    });

    const reply: CopilotReplyResult = aiResult
      ? {
          ...aiResult,
          mode: "gemini",
          disclaimer: COPILOT_DISCLAIMER,
        }
      : buildFallbackCopilotReply(ctx);

    return NextResponse.json({ reply, watchdog }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
