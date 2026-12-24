import "server-only";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getAuth } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/env";
import { getDb, schema } from "@/db";
import { assertCompanyOwnership, SecurityHttpError } from "@/lib/security/auth-guard";
import { logSecurityEvent } from "@/lib/security/audit";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  if (!isDatabaseConfigured()) return null;

  const auth = getAuth();
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}

export async function requireAuthenticatedUser(): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new SecurityHttpError(
      401,
      "UNAUTHENTICATED",
      "Autenticação necessária para acessar este recurso.",
    );
  }
  return user;
}

/**
 * Autorização estrita de administrador no servidor.
 * Verifica o papel na tabela `user_profiles` no Neon (nunca confia em dados do cliente).
 */
export async function requireAdminUser(): Promise<AuthenticatedUser> {
  const user = await requireAuthenticatedUser();
  const db = getDb();

  const profile = await db.query.userProfiles.findFirst({
    where: eq(schema.userProfiles.userId, user.id),
    columns: { role: true },
  });

  if (profile?.role !== "admin") {
    logSecurityEvent({
      action: "admin.access_denied",
      outcome: "deny",
      actorId: user.id,
    });
    throw new SecurityHttpError(
      403,
      "FORBIDDEN_ADMIN",
      "Acesso restrito a administradores.",
    );
  }

  return user;
}

/**
 * Isolamento multi-tenant no servidor:
 * Carrega os vínculos do usuário autenticado e valida acesso à empresa solicitada.
 */
export async function requireCompanyMember(
  userId: string,
  companyId: string,
): Promise<void> {
  const db = getDb();
  const memberships = await db.query.companyMemberships.findMany({
    where: eq(schema.companyMemberships.userId, userId),
    columns: { companyId: true },
  });

  const ownedIds = memberships.map((m) => m.companyId);
  try {
    assertCompanyOwnership(userId, companyId, ownedIds);
  } catch (error) {
    logSecurityEvent({
      action: "tenant.company_access_denied",
      outcome: "deny",
      actorId: userId,
      companyId,
    });
    throw error;
  }
}
