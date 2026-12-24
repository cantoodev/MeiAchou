import { NextResponse } from "next/server";
import { and, asc, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { toSafeErrorResponse } from "@/lib/security/auth-guard";
import { normalizeUf } from "@/modules/geo/brazil-ufs";

const searchSchema = z.object({
  q: z.string().max(120).optional(),
  uf: z.string().max(10).optional(),
  municipio: z.string().max(80).optional(),
  onlyMeEpp: z.enum(["true", "false"]).optional(),
  deadlineWindow: z.enum(["all", "open", "today", "3d", "7d"]).default("open"),
  minValue: z.coerce.number().min(0).optional(),
  maxValue: z.coerce.number().min(0).optional(),
});

export async function GET(request: Request) {
  try {
    await requireAuthenticatedUser();

    const { searchParams } = new URL(request.url);
    const parsed = searchSchema.safeParse({
      q: searchParams.get("q") || undefined,
      uf: searchParams.get("uf") || undefined,
      municipio: searchParams.get("municipio") || undefined,
      onlyMeEpp: searchParams.get("onlyMeEpp") || undefined,
      deadlineWindow: searchParams.get("deadlineWindow") || "open",
      minValue: searchParams.get("minValue") || undefined,
      maxValue: searchParams.get("maxValue") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Filtros de busca inválidos.", code: "INVALID_SEARCH" },
        { status: 400 },
      );
    }

    const { q, uf, municipio, onlyMeEpp, deadlineWindow, minValue, maxValue } = parsed.data;
    const conditions: SQL[] = [];

    if (uf && uf.toUpperCase() !== "ALL") {
      const normalizedUf = normalizeUf(uf);
      if (normalizedUf) {
        conditions.push(eq(schema.opportunities.uf, normalizedUf));
      }
    }

    if (q && q.trim().length >= 2) {
      const pattern = `%${q.trim()}%`;
      const textCond = or(
        ilike(schema.opportunities.objeto, pattern),
        ilike(schema.opportunities.orgaoNome, pattern),
        ilike(schema.opportunities.numeroControlePncp, pattern),
      );
      if (textCond) conditions.push(textCond);
    }

    if (municipio && municipio.trim().length >= 2) {
      conditions.push(ilike(schema.opportunities.municipio, `%${municipio.trim()}%`));
    }

    if (onlyMeEpp === "true") {
      conditions.push(eq(schema.opportunities.exclusivoMeEpp, true));
    }

    const now = new Date();
    if (deadlineWindow !== "all") {
      conditions.push(gte(schema.opportunities.dataEncerramento, now));
      if (deadlineWindow === "today") {
        const endToday = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        conditions.push(lte(schema.opportunities.dataEncerramento, endToday));
      } else if (deadlineWindow === "3d") {
        const end3d = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
        conditions.push(lte(schema.opportunities.dataEncerramento, end3d));
      } else if (deadlineWindow === "7d") {
        const end7d = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        conditions.push(lte(schema.opportunities.dataEncerramento, end7d));
      }
    }

    if (minValue !== undefined && minValue > 0) {
      conditions.push(gte(schema.opportunities.valorEstimado, String(minValue)));
    }
    if (maxValue !== undefined && maxValue > 0) {
      conditions.push(lte(schema.opportunities.valorEstimado, String(maxValue)));
    }

    const db = getDb();
    const rows = await db
      .select({
        id: schema.opportunities.id,
        numeroControlePncp: schema.opportunities.numeroControlePncp,
        orgaoNome: schema.opportunities.orgaoNome,
        municipio: schema.opportunities.municipio,
        uf: schema.opportunities.uf,
        objeto: schema.opportunities.objeto,
        modalidade: schema.opportunities.modalidade,
        exclusivoMeEpp: schema.opportunities.exclusivoMeEpp,
        valorEstimado: schema.opportunities.valorEstimado,
        dataEncerramento: schema.opportunities.dataEncerramento,
        linkSistemaOrigem: schema.opportunities.linkSistemaOrigem,
      })
      .from(schema.opportunities)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(
        deadlineWindow === "all"
          ? desc(schema.opportunities.createdAt)
          : asc(schema.opportunities.dataEncerramento),
      )
      .limit(50);

    return NextResponse.json(
      {
        items: rows.map((row) => ({
          id: row.id,
          numeroControlePncp: row.numeroControlePncp,
          orgaoNome: row.orgaoNome,
          municipio: row.municipio,
          uf: row.uf,
          objeto: row.objeto,
          modalidade: row.modalidade,
          exclusivoMeEpp: row.exclusivoMeEpp,
          valorEstimado: row.valorEstimado !== null ? Number(row.valorEstimado) : null,
          dataEncerramento: row.dataEncerramento ? row.dataEncerramento.toISOString() : null,
          linkSistemaOrigem: row.linkSistemaOrigem,
        })),
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
