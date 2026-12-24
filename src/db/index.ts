import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { getServerEnv, isDatabaseConfigured } from "@/lib/env";
import * as schema from "./schema";

let dbInstance: NeonHttpDatabase<typeof schema> | null = null;

/**
 * Conexão serverless ao Neon Postgres exclusivamente pelo servidor.
 * Sempre utilize a URL com pooling (-pooler) em produção.
 */
export function getDb(): NeonHttpDatabase<typeof schema> {
  if (dbInstance) return dbInstance;

  const { DATABASE_URL } = getServerEnv();
  if (!DATABASE_URL) {
    throw new Error(
      "DATABASE_URL não configurada. Defina a connection string do Neon no .env.local.",
    );
  }

  const sql = neon(DATABASE_URL);
  dbInstance = drizzle(sql, { schema });
  return dbInstance;
}

export function getOptionalDb(): NeonHttpDatabase<typeof schema> | null {
  if (!isDatabaseConfigured()) return null;
  return getDb();
}

export type Database = NeonHttpDatabase<typeof schema>;
export { schema };
