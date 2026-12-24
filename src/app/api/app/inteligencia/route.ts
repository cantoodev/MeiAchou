import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { toSafeErrorResponse } from "@/lib/security/auth-guard";
import { buildHistoricalIntelligence } from "@/modules/inteligencia/historical";

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(request.url);
    const validId = z.string().uuid().safeParse(searchParams.get("companyId"));

    if (!validId.success) {
      return NextResponse.json(
        { error: "Empresa inválida.", code: "INVALID_COMPANY_ID" },
        { status: 400 },
      );
    }

    const companyId = validId.data;
    await requireCompanyMember(user.id, companyId);

    const db = getDb();
    const [oppRows, companyMatchRows] = await Promise.all([
      db
        .select({
          orgaoCnpj: schema.opportunities.orgaoCnpj,
          orgaoNome: schema.opportunities.orgaoNome,
          municipio: schema.opportunities.municipio,
          objeto: schema.opportunities.objeto,
          valorEstimado: schema.opportunities.valorEstimado,
          dataPublicacao: schema.opportunities.dataPublicacao,
          dataEncerramento: schema.opportunities.dataEncerramento,
          exclusivoMeEpp: schema.opportunities.exclusivoMeEpp,
          linkSistemaOrigem: schema.opportunities.linkSistemaOrigem,
        })
        .from(schema.opportunities)
        .where(eq(schema.opportunities.uf, "MG"))
        .orderBy(desc(schema.opportunities.createdAt))
        .limit(1000),
      db
        .select({
          valorEstimado: schema.opportunities.valorEstimado,
        })
        .from(schema.matches)
        .innerJoin(
          schema.opportunities,
          eq(schema.matches.opportunityId, schema.opportunities.id),
        )
        .where(eq(schema.matches.companyId, companyId))
        .limit(200),
    ]);

    const report = buildHistoricalIntelligence(
      oppRows.map((row) => ({
        orgaoCnpj: row.orgaoCnpj,
        orgaoNome: row.orgaoNome,
        municipio: row.municipio,
        objeto: row.objeto,
        valorEstimado: row.valorEstimado !== null ? Number(row.valorEstimado) : null,
        dataPublicacao: row.dataPublicacao ? row.dataPublicacao.toISOString() : null,
        dataEncerramento: row.dataEncerramento
          ? row.dataEncerramento.toISOString()
          : null,
        exclusivoMeEpp: row.exclusivoMeEpp,
        linkSistemaOrigem: row.linkSistemaOrigem,
      })),
      companyMatchRows.map((row) =>
        row.valorEstimado !== null ? Number(row.valorEstimado) : null,
      ),
    );

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
