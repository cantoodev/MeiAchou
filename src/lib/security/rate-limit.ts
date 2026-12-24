import "server-only";
import { sql } from "drizzle-orm";
import { getOptionalDb, schema } from "@/db";
import { hashIdentifier } from "@/lib/security/audit";

export interface RateLimitInput {
  namespace: string;
  identifier: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

const memoryStore = new Map<string, { count: number; resetAtMs: number }>();

function checkInMemoryRateLimit(
  keyHash: string,
  limit: number,
  windowSeconds: number,
): RateLimitResult {
  const now = Date.now();
  const existing = memoryStore.get(keyHash);

  if (!existing || existing.resetAtMs <= now) {
    const resetAtMs = now + windowSeconds * 1000;
    memoryStore.set(keyHash, { count: 1, resetAtMs });
    if (memoryStore.size > 5000) {
      for (const [k, v] of memoryStore.entries()) {
        if (v.resetAtMs <= now) memoryStore.delete(k);
      }
    }
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      resetAt: new Date(resetAtMs),
    };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: new Date(existing.resetAtMs),
  };
}

/**
 * Rate limiter serverless-safe:
 * - Quando Neon está configurado, usa upsert atômico na tabela `rate_limits` com chave HMAC-SHA256.
 * - Sem banco configurado (dev/test), usa fallback em memória com limpeza automática.
 */
export async function checkRateLimit(
  input: RateLimitInput,
): Promise<RateLimitResult> {
  const keyHash = hashIdentifier(`${input.namespace}:${input.identifier}`);
  const db = getOptionalDb();

  if (!db) {
    return checkInMemoryRateLimit(keyHash, input.limit, input.windowSeconds);
  }

  const now = new Date();
  const nextReset = new Date(now.getTime() + input.windowSeconds * 1000);

  const rows = await db
    .insert(schema.rateLimits)
    .values({
      keyHash,
      count: 1,
      windowResetAt: nextReset,
    })
    .onConflictDoUpdate({
      target: schema.rateLimits.keyHash,
      set: {
        count: sql`CASE WHEN ${schema.rateLimits.windowResetAt} <= NOW() THEN 1 ELSE ${schema.rateLimits.count} + 1 END`,
        windowResetAt: sql`CASE WHEN ${schema.rateLimits.windowResetAt} <= NOW() THEN ${nextReset} ELSE ${schema.rateLimits.windowResetAt} END`,
      },
    })
    .returning({
      count: schema.rateLimits.count,
      windowResetAt: schema.rateLimits.windowResetAt,
    });

  const row = rows[0];
  if (!row) {
    return { allowed: true, remaining: input.limit - 1, resetAt: nextReset };
  }

  return {
    allowed: row.count <= input.limit,
    remaining: Math.max(0, input.limit - row.count),
    resetAt: row.windowResetAt,
  };
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}
