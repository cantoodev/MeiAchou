import { NextResponse } from "next/server";
import { and, desc, eq, gte, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { toSafeErrorResponse } from "@/lib/security/auth-guard";
import { normalizeUf } from "@/modules/geo/brazil-ufs";
import { buildNationalHeatmapSummary } from "@/modules/geo/national-heatmap";

const querySchema = z.object({
  companyId: z.string().uuid(),
  uf: z.string().trim().max(5).optional(),
  onlyExclusive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(request.url);

    const parsed = querySchema.safeParse({
      companyId: searchParams.get("companyId"),
      uf: searchParams.get("uf") ?? undefined,
      onlyExclusive: searchParams.get("onlyExclusive") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parâmetros inválidos para o mapa geográfico.", code: "INVALID_QUERY" },
        { status: 400 },
      );
    }

    const { companyId, onlyExclusive } = parsed.data;
    await requireCompanyMember(user.id, companyId);

    const db = getDb();
    const now = new Date();

    const [company, profile] = await Promise.all([
      db.query.companies.findFirst({
        where: eq(schema.companies.id, companyId),
        columns: { municipio: true, uf: true },
      }),
      db.query.userProfiles.findFirst({
        where: eq(schema.userProfiles.userId, user.id),
        columns: { preferences: true },
      }),
    ]);

    const companyUf = normalizeUf(company?.uf) ?? "MG";
    const companyMunicipio = company?.municipio ?? "Belo Horizonte";
    const rawRadius = profile?.preferences?.radiusKm;
    const radiusKm =
      typeof rawRadius === "number" && Number.isFinite(rawRadius)
        ? Math.min(Math.max(Math.round(rawRadius), 10), 1000)
        : 80;

    const requestedRaw = parsed.data.uf?.toUpperCase();
    const selectedUf =
      requestedRaw === "ALL"
        ? "ALL"
        : (normalizeUf(requestedRaw) ?? companyUf);

    const openCondition = and(
      or(
        isNull(schema.opportunities.dataEncerramento),
        gte(schema.opportunities.dataEncerramento, now),
      ),
      ...(onlyExclusive ? [eq(schema.opportunities.exclusivoMeEpp, true)] : []),
    );

    const [ufCountRows, oppRows] = await Promise.all([
      db
        .select({
          uf: schema.opportunities.uf,
          count: sql<number>`count(*)::int`,
        })
        .from(schema.opportunities)
        .where(openCondition)
        .groupBy(schema.opportunities.uf),
      db
        .select({
          id: schema.opportunities.id,
          numeroControlePncp: schema.opportunities.numeroControlePncp,
          orgaoNome: schema.opportunities.orgaoNome,
          municipio: schema.opportunities.municipio,
          uf: schema.opportunities.uf,
          objeto: schema.opportunities.objeto,
          valorEstimado: schema.opportunities.valorEstimado,
          dataEncerramento: schema.opportunities.dataEncerramento,
          linkSistemaOrigem: schema.opportunities.linkSistemaOrigem,
          exclusivoMeEpp: schema.opportunities.exclusivoMeEpp,
        })
        .from(schema.opportunities)
        .where(
          selectedUf === "ALL"
            ? openCondition
            : and(eq(schema.opportunities.uf, selectedUf), openCondition),
        )
        .orderBy(desc(schema.opportunities.createdAt))
        .limit(selectedUf === "ALL" ? 2000 : 1200),
    ]);

    const stateCountsMap = new Map<string, number>();
    for (const row of ufCountRows) {
      const code = normalizeUf(row.uf);
      if (code) stateCountsMap.set(code, Number(row.count) || 0);
    }

    const summary = buildNationalHeatmapSummary({
      opportunities: oppRows.map((row) => ({
        id: row.id,
        numeroControlePncp: row.numeroControlePncp,
        orgaoNome: row.orgaoNome,
        municipio: row.municipio,
        uf: row.uf,
        objeto: row.objeto,
        valorEstimado: row.valorEstimado !== null ? Number(row.valorEstimado) : null,
        dataEncerramento: row.dataEncerramento ? row.dataEncerramento.toISOString() : null,
        linkSistemaOrigem: row.linkSistemaOrigem,
        exclusivoMeEpp: row.exclusivoMeEpp,
      })),
      selectedUf,
      companyUf,
      companyMunicipio,
      radiusKm,
      stateCountsMap,
    });

    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
