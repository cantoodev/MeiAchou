import { NextResponse } from "next/server";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { toSafeErrorResponse } from "@/lib/security/auth-guard";
import { listCompanyDocuments } from "@/modules/documentos/service";

export type NotificationScope = "vale_only" | "vale_and_avalie";

export interface PanelNotificationItem {
  id: string;
  kind: "vale_edital" | "certidao";
  semaforo?: "vale" | "avalie";
  urgent: boolean;
  title: string;
  subtitle: string;
  badge: string;
  timestamp: string;
  matchId?: string;
}

/**
 * Retorna os alertas de alto sinal para o sininho do painel (/app):
 * - Novos editais VALE (ou VALE + AVALIE conforme preferência do usuário)
 * - Certidões vencidas ou próximas do vencimento
 * - Horário do último sync concluído do PNCP
 */
export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const url = new URL(request.url);
    const companyId = url.searchParams.get("companyId")?.trim();

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId é obrigatório.", code: "MISSING_COMPANY" },
        { status: 400 },
      );
    }

    await requireCompanyMember(user.id, companyId);
    const db = getDb();
    const now = Date.now();
    const urgentLimitMs = now + 5 * 24 * 60 * 60 * 1000;

    const profile = await db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, user.id),
      columns: { preferences: true },
    });

    const notificationScope: NotificationScope =
      profile?.preferences?.notificationScope === "vale_and_avalie"
        ? "vale_and_avalie"
        : "vale_only";

    const allowedSemaforos =
      notificationScope === "vale_and_avalie" ? ["vale", "avalie"] : ["vale"];

    const [matchRows, docs, lastRun] = await Promise.all([
      db
        .select({
          matchId: schema.matches.id,
          score: schema.matches.score,
          semaforo: schema.matches.semaforo,
          updatedAt: schema.matches.updatedAt,
          objeto: schema.opportunities.objeto,
          orgaoNome: schema.opportunities.orgaoNome,
          municipio: schema.opportunities.municipio,
          uf: schema.opportunities.uf,
          dataEncerramento: schema.opportunities.dataEncerramento,
        })
        .from(schema.matches)
        .innerJoin(
          schema.opportunities,
          eq(schema.matches.opportunityId, schema.opportunities.id),
        )
        .where(
          and(
            eq(schema.matches.companyId, companyId),
            inArray(schema.matches.semaforo, allowedSemaforos),
            ne(schema.matches.status, "ignored"),
          ),
        )
        .orderBy(desc(schema.matches.updatedAt), desc(schema.matches.score))
        .limit(10),
      listCompanyDocuments(user.id, companyId),
      db.query.ingestionRuns.findFirst({
        orderBy: [desc(schema.ingestionRuns.startedAt)],
        columns: { finishedAt: true, startedAt: true },
      }),
    ]);

    const items: PanelNotificationItem[] = [];

    // 1. Alertas de certidões vencidas ou vencendo
    for (const doc of docs) {
      if (doc.status === "expired" || doc.status === "expiring") {
        const isExpired = doc.status === "expired";
        items.push({
          id: `doc-${doc.docType}-${doc.status}`,
          kind: "certidao",
          urgent: true,
          title: isExpired
            ? `Certidão vencida: ${doc.label}`
            : `Certidão vencendo: ${doc.label}`,
          subtitle: doc.expiresAt
            ? `Vencimento em ${new Date(doc.expiresAt).toLocaleDateString("pt-BR")}`
            : "Atualize a data na aba Empresa → Certidões",
          badge: isExpired ? "Vencida" : "Vencendo",
          timestamp: new Date().toISOString(),
        });
      }
    }

    // 2. Novos editais com prazo aberto conforme escopo configurado (VALE ou VALE + AVALIE)
    for (const row of matchRows) {
      const deadlineMs = row.dataEncerramento?.getTime() ?? null;
      if (deadlineMs !== null && deadlineMs <= now) {
        continue;
      }

      const isUrgent = deadlineMs !== null && deadlineMs <= urgentLimitMs;
      const daysLeft =
        deadlineMs !== null
          ? Math.max(1, Math.ceil((deadlineMs - now) / (24 * 60 * 60 * 1000)))
          : null;

      const rowSemaforo = row.semaforo === "avalie" ? "avalie" : "vale";
      const timeBadge = daysLeft !== null ? `Fecha em ${daysLeft}d` : `${row.score} pts`;
      const badge =
        notificationScope === "vale_and_avalie"
          ? `${rowSemaforo === "vale" ? "Vale" : "Avalie"} · ${timeBadge}`
          : timeBadge;

      items.push({
        id: `match-${row.matchId}`,
        kind: "vale_edital",
        semaforo: rowSemaforo,
        urgent: isUrgent,
        title: row.objeto,
        subtitle: `${row.municipio}/${row.uf} · ${row.orgaoNome}`,
        badge,
        timestamp: row.updatedAt.toISOString(),
        matchId: row.matchId,
      });
    }

    const lastSyncAt =
      lastRun?.finishedAt?.toISOString() ?? lastRun?.startedAt?.toISOString() ?? null;

    return NextResponse.json(
      {
        items: items.slice(0, 10),
        lastSyncAt,
        notificationScope,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
