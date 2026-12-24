import { NextResponse } from "next/server";
import { and, desc, eq, gte, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { ingestPncpOpportunitiesForUf } from "@/modules/ingestao-pncp/service";
import { computeAndPersistMatchesForCompany } from "@/modules/matching/service";

const refreshSchema = z.object({
  companyId: z.string().uuid(),
});

/**
 * Atualização sob demanda do Radar:
 * 1. Puxa páginas mais recentes do PNCP na UF da empresa (tolerante a timeout do portal).
 * 2. Recalcula matches contra até 500 oportunidades abertas da UF.
 * 3. Retorna a lista atualizada de matches abertos para atualizar a tela na hora.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = refreshSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Empresa inválida para atualizar o Radar.", code: "INVALID_INPUT" },
        { status: 400 },
      );
    }

    const { companyId } = parsed.data;
    await requireCompanyMember(user.id, companyId);

    const db = getDb();
    const company = await db.query.companies.findFirst({
      where: eq(schema.companies.id, companyId),
      columns: { id: true, uf: true },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada.", code: "COMPANY_NOT_FOUND" },
        { status: 404 },
      );
    }

    let pncpInserted = 0;
    let pncpFetched = 0;
    let pncpSyncWarning: string | null = null;

    try {
      const ingest = await ingestPncpOpportunitiesForUf({
        uf: company.uf,
        startPage: 1,
        maxPages: 2,
      });
      pncpInserted = ingest.insertedCount;
      pncpFetched = ingest.fetchedCount;
    } catch {
      pncpSyncWarning =
        "O portal do PNCP demorou para responder agora; recalculamos o Radar com os editais já coletados.";
    }

    const matchSummary = await computeAndPersistMatchesForCompany(companyId, 500);
    const now = new Date();

    const matchRows = await db
      .select({
        matchId: schema.matches.id,
        score: schema.matches.score,
        semaforo: schema.matches.semaforo,
        status: schema.matches.status,
        reasons: schema.matches.reasons,
        numeroControlePncp: schema.opportunities.numeroControlePncp,
        orgaoNome: schema.opportunities.orgaoNome,
        municipio: schema.opportunities.municipio,
        uf: schema.opportunities.uf,
        objeto: schema.opportunities.objeto,
        valorEstimado: schema.opportunities.valorEstimado,
        dataEncerramento: schema.opportunities.dataEncerramento,
        linkSistemaOrigem: schema.opportunities.linkSistemaOrigem,
        createdAt: schema.opportunities.createdAt,
      })
      .from(schema.matches)
      .innerJoin(
        schema.opportunities,
        eq(schema.matches.opportunityId, schema.opportunities.id),
      )
      .where(
        and(
          eq(schema.matches.companyId, companyId),
          or(
            isNull(schema.opportunities.dataEncerramento),
            gte(schema.opportunities.dataEncerramento, now),
          ),
        ),
      )
      .orderBy(desc(schema.matches.score), desc(schema.opportunities.createdAt))
      .limit(120);

    const matches = matchRows.map((row) => ({
      matchId: row.matchId,
      score: row.score,
      semaforo:
        row.semaforo === "vale" || row.semaforo === "avalie" ? row.semaforo : "ignore",
      status: row.status,
      reasons: row.reasons,
      numeroControlePncp: row.numeroControlePncp,
      orgaoNome: row.orgaoNome,
      municipio: row.municipio,
      uf: row.uf,
      objeto: row.objeto,
      valorEstimado: row.valorEstimado !== null ? Number(row.valorEstimado) : null,
      dataEncerramento: row.dataEncerramento ? row.dataEncerramento.toISOString() : null,
      linkSistemaOrigem: row.linkSistemaOrigem,
      createdAt: row.createdAt ? row.createdAt.toISOString() : null,
    }));

    return NextResponse.json(
      {
        ok: true,
        refreshedAt: now.toISOString(),
        pncpFetched,
        pncpInserted,
        pncpSyncWarning,
        matchSummary,
        matches,
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
