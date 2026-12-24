import "server-only";
import crypto from "node:crypto";
import { getServerEnv } from "@/lib/env";

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|cookie|authorization|apikey|api_key|card|cvv|cpf/i;

export function redactForLog(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || value === undefined) return value;
  if (typeof value !== "object") return value;

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactForLog(item, depth + 1));
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = "[REDACTED]";
    } else {
      out[key] = redactForLog(val, depth + 1);
    }
  }
  return out;
}

export function hashIdentifier(raw: string): string {
  const pepper =
    getServerEnv().RATE_LIMIT_PEPPER ?? "meiachou-dev-only-pepper-change-in-production";
  return crypto.createHmac("sha256", pepper).update(raw).digest("hex").slice(0, 32);
}

export interface SecurityAuditPayload {
  action: string;
  outcome: "allow" | "deny" | "error";
  actorId?: string | null;
  companyId?: string | null;
  ipHash?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Logger estruturado de auditoria e segurança sem vazamento de dados sensíveis.
 */
export function logSecurityEvent(event: SecurityAuditPayload): void {
  const entry = {
    ts: new Date().toISOString(),
    level: event.outcome === "error" ? "error" : event.outcome === "deny" ? "warn" : "info",
    scope: "security.audit",
    action: event.action,
    outcome: event.outcome,
    actorId: event.actorId ?? null,
    companyId: event.companyId ?? null,
    ipHash: event.ipHash ?? null,
    metadata: event.metadata ? redactForLog(event.metadata) : undefined,
  };

  if (event.outcome === "error") {
    console.error(JSON.stringify(entry));
  } else if (event.outcome === "deny") {
    console.warn(JSON.stringify(entry));
  } else {
    console.info(JSON.stringify(entry));
  }
}
