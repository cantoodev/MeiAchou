import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { logSecurityEvent } from "@/lib/security/audit";
import type { NotificationChannel } from "./types";

export async function recordUserConsent(input: {
  userId: string;
  channel: NotificationChannel | "terms";
  granted: boolean;
  origin: string;
}): Promise<void> {
  const db = getDb();
  await db.insert(schema.consents).values({
    userId: input.userId,
    channel: input.channel,
    granted: input.granted,
    origin: input.origin,
    recordedAt: new Date(),
  });

  logSecurityEvent({
    action: "lgpd.consent_recorded",
    outcome: "allow",
    actorId: input.userId,
    metadata: {
      channel: input.channel,
      granted: input.granted,
      origin: input.origin,
    },
  });
}

export async function hasActiveConsent(
  userId: string,
  channel: NotificationChannel,
): Promise<boolean> {
  const db = getDb();
  const latest = await db.query.consents.findFirst({
    where: and(
      eq(schema.consents.userId, userId),
      eq(schema.consents.channel, channel),
    ),
    orderBy: [desc(schema.consents.recordedAt)],
  });
  return latest?.granted === true;
}

/**
 * Garante teto rígido de no máximo 1 resumo por dia útil por empresa e canal.
 */
export async function wasNotifiedToday(
  companyId: string,
  channel: NotificationChannel,
  template: string,
): Promise<boolean> {
  const db = getDb();
  const startOfUtcDay = new Date();
  startOfUtcDay.setUTCHours(0, 0, 0, 0);

  const existing = await db.query.notifications.findFirst({
    where: and(
      eq(schema.notifications.companyId, companyId),
      eq(schema.notifications.channel, channel),
      eq(schema.notifications.template, template),
      gte(schema.notifications.createdAt, startOfUtcDay),
    ),
    columns: { id: true },
  });

  return Boolean(existing);
}
