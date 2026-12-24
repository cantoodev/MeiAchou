import "server-only";
import { and, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { logSecurityEvent } from "@/lib/security/audit";
import { getUserPlanState } from "@/modules/planos/service";
import { hasActiveConsent } from "./service";
import { ResendEmailSender } from "./email-sender";
import { MetaWhatsAppSender } from "./whatsapp-sender";

const INSTANT_ALERT_TEMPLATE = "instant_vale_urgent";
const COOLDOWN_HOURS = 4;
const URGENT_DEADLINE_DAYS = 5;

export interface InstantAlertRunSummary {
  companiesScanned: number;
  eligibleCompanies: number;
  emailsSent: number;
  whatsappSent: number;
  skippedByCooldown: number;
  skippedByPlan: number;
}

async function wasAlertedWithinHours(
  companyId: string,
  channel: "email" | "whatsapp",
  withinHours: number,
): Promise<boolean> {
  const db = getDb();
  const cutoff = new Date(Date.now() - withinHours * 60 * 60 * 1000);
  const existing = await db.query.notifications.findFirst({
    where: and(
      eq(schema.notifications.companyId, companyId),
      eq(schema.notifications.channel, channel),
      eq(schema.notifications.template, INSTANT_ALERT_TEMPLATE),
      gte(schema.notifications.createdAt, cutoff),
    ),
    columns: { id: true },
  });
  return Boolean(existing);
}

/**
 * Dispara alertas imediatos seletivos (pós-sync horário) apenas para editais
 * com semáforo VALE recém-encontrados ou com prazo curto (<= 5 dias), respeitando:
 * 1. Plano elegível (Pronto para Disputar ou Assessoria / Trial Assessoria ativo)
 * 2. Opt-in LGPD explícito por canal (e-mail / WhatsApp)
 * 3. Teto anti-spam de no máximo 1 alerta imediato a cada 4 horas por empresa/canal
 */
export async function dispatchSelectiveInstantAlerts(): Promise<InstantAlertRunSummary> {
  const db = getDb();
  const now = new Date();
  const recentWindow = new Date(now.getTime() - 95 * 60 * 1000); // últimos 95 min
  const urgentDeadlineLimit = new Date(
    now.getTime() + URGENT_DEADLINE_DAYS * 24 * 60 * 60 * 1000,
  );

  // Busca matches VALE recentes (não ignorados) ainda com proposta aberta
  const candidateRows = await db
    .select({
      matchId: schema.matches.id,
      companyId: schema.matches.companyId,
      score: schema.matches.score,
      updatedAt: schema.matches.updatedAt,
      companyName: schema.companies.razaoSocial,
      objeto: schema.opportunities.objeto,
      orgaoNome: schema.opportunities.orgaoNome,
      municipio: schema.opportunities.municipio,
      uf: schema.opportunities.uf,
      dataEncerramento: schema.opportunities.dataEncerramento,
    })
    .from(schema.matches)
    .innerJoin(schema.companies, eq(schema.matches.companyId, schema.companies.id))
    .innerJoin(schema.opportunities, eq(schema.matches.opportunityId, schema.opportunities.id))
    .where(
      and(
        eq(schema.matches.semaforo, "vale"),
        ne(schema.matches.status, "ignored"),
        gte(schema.matches.updatedAt, recentWindow),
      ),
    )
    .orderBy(desc(schema.matches.score))
    .limit(120);

  const byCompany = new Map<
    string,
    {
      companyName: string;
      urgentItems: typeof candidateRows;
    }
  >();

  for (const row of candidateRows) {
    if (row.dataEncerramento && row.dataEncerramento.getTime() <= now.getTime()) {
      continue;
    }
    const isShortDeadline =
      !row.dataEncerramento || row.dataEncerramento.getTime() <= urgentDeadlineLimit.getTime();
    if (!isShortDeadline && row.score < 80) {
      continue;
    }

    const bucket = byCompany.get(row.companyId);
    if (bucket) {
      if (bucket.urgentItems.length < 3) {
        bucket.urgentItems.push(row);
      }
    } else {
      byCompany.set(row.companyId, {
        companyName: row.companyName,
        urgentItems: [row],
      });
    }
  }

  const summary: InstantAlertRunSummary = {
    companiesScanned: byCompany.size,
    eligibleCompanies: 0,
    emailsSent: 0,
    whatsappSent: 0,
    skippedByCooldown: 0,
    skippedByPlan: 0,
  };

  if (byCompany.size === 0) {
    return summary;
  }

  const companyIds = Array.from(byCompany.keys());
  const owners = await db
    .select({
      companyId: schema.companyMemberships.companyId,
      userId: schema.companyMemberships.userId,
      userEmail: schema.user.email,
      role: schema.userProfiles.role,
      whatsapp: schema.userProfiles.whatsapp,
    })
    .from(schema.companyMemberships)
    .innerJoin(schema.user, eq(schema.companyMemberships.userId, schema.user.id))
    .leftJoin(
      schema.userProfiles,
      eq(schema.companyMemberships.userId, schema.userProfiles.userId),
    )
    .where(inArray(schema.companyMemberships.companyId, companyIds));

  const emailSender = new ResendEmailSender();
  const whatsappSender = new MetaWhatsAppSender();

  for (const owner of owners) {
    const bucket = byCompany.get(owner.companyId);
    if (!bucket || bucket.urgentItems.length === 0) continue;

    const planState = await getUserPlanState({
      userId: owner.userId,
      activeCompanyId: owner.companyId,
      isAdmin: owner.role === "admin",
    });

    const planAllowsInstant =
      planState.bypassedByAdmin ||
      planState.planId === "pronto_para_disputar" ||
      planState.planId === "assessoria";

    if (!planAllowsInstant) {
      summary.skippedByPlan += 1;
      continue;
    }

    summary.eligibleCompanies += 1;
    const top = bucket.urgentItems[0]!;
    const countLabel =
      bucket.urgentItems.length === 1
        ? "1 novo edital VALE"
        : `${bucket.urgentItems.length} novos editais VALE`;

    // 1. E-mail imediato (se opt-in ativo e fora do cooldown de 4h)
    const emailOptIn = await hasActiveConsent(owner.userId, "email");
    if (emailOptIn && owner.userEmail) {
      const inCooldown = await wasAlertedWithinHours(
        owner.companyId,
        "email",
        COOLDOWN_HOURS,
      );
      if (inCooldown) {
        summary.skippedByCooldown += 1;
      } else {
        const lines = bucket.urgentItems.map(
          (item, i) =>
            `${i + 1}. [${item.municipio}/${item.uf} · ${item.score} pts] ${item.objeto.slice(0, 140)} (${item.orgaoNome})`,
        );
        const delivery = await emailSender
          .send({
            to: owner.userEmail,
            subject: `[Mei Achou] ${countLabel} para ${bucket.companyName}`,
            text: [
              `Olá! O sync do Mei Achou acabou de encontrar ${countLabel} para ${bucket.companyName}:`,
              "",
              ...lines,
              "",
              "Acesse seu painel para revisar o semáforo, o Watchdog e montar a proposta.",
            ].join("\n"),
          })
          .catch(() => ({ sent: false, externalId: null, mode: "dev_noop" as const }));

        await db.insert(schema.notifications).values({
          companyId: owner.companyId,
          channel: "email",
          template: INSTANT_ALERT_TEMPLATE,
          deliveryStatus: delivery.sent ? "sent" : "dev_noop",
          externalMessageId: delivery.externalId,
          sentAt: delivery.sent ? new Date() : null,
        });
        if (delivery.sent) summary.emailsSent += 1;
      }
    }

    // 2. WhatsApp imediato (se opt-in ativo, número salvo e fora do cooldown de 4h)
    const whatsappOptIn = await hasActiveConsent(owner.userId, "whatsapp");
    if (whatsappOptIn && owner.whatsapp) {
      const inCooldown = await wasAlertedWithinHours(
        owner.companyId,
        "whatsapp",
        COOLDOWN_HOURS,
      );
      if (inCooldown) {
        summary.skippedByCooldown += 1;
      } else {
        const delivery = await whatsappSender
          .sendUtilityTemplate({
            toPhoneE164: owner.whatsapp.startsWith("55")
              ? owner.whatsapp
              : `55${owner.whatsapp}`,
            templateName: "meiachou_alerta_vale_urgente",
            bodyParameters: [
              bucket.companyName.slice(0, 60),
              countLabel,
              `${top.municipio}/${top.uf} — ${top.objeto.slice(0, 120)}`,
            ],
          })
          .catch(() => ({ sent: false, externalMessageId: null, mode: "dev_noop" as const }));

        await db.insert(schema.notifications).values({
          companyId: owner.companyId,
          channel: "whatsapp",
          template: INSTANT_ALERT_TEMPLATE,
          deliveryStatus: delivery.sent ? "sent" : "dev_noop",
          externalMessageId: delivery.externalMessageId,
          sentAt: delivery.sent ? new Date() : null,
        });
        if (delivery.sent) summary.whatsappSent += 1;
      }
    }
  }

  logSecurityEvent({
    action: "cron.instant_alerts_dispatched",
    outcome: "allow",
    metadata: { ...summary },
  });

  return summary;
}
