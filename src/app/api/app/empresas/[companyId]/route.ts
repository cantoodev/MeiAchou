import { NextResponse } from "next/server";
import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { logSecurityEvent } from "@/lib/security/audit";

const paramsSchema = z.object({
  companyId: z.string().uuid(),
});

/**
 * Remove o vínculo de uma empresa cadastrada da conta do usuário autenticado.
 * - Preserva a assinatura ativa transferindo-a para outra empresa restante (ex.: Assessoria).
 * - Se nenhum outro usuário estiver vinculado àquele CNPJ, remove também o registro da empresa
 *   e seus dados dependentes via cascade (matches, certidões, contratos, kits).
 * - Se outro tenant também usa o mesmo CNPJ, remove apenas o vínculo deste usuário.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ companyId: string }> },
) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();

    const rawParams = await context.params;
    const parsed = paramsSchema.safeParse(rawParams);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Identificador de empresa inválido.", code: "INVALID_COMPANY_ID" },
        { status: 400 },
      );
    }

    const { companyId } = parsed.data;
    const db = getDb();

    // Verifica isolamento multi-tenant: o usuário precisa ser dono/membro desta empresa
    const membership = await db.query.companyMemberships.findFirst({
      where: and(
        eq(schema.companyMemberships.userId, user.id),
        eq(schema.companyMemberships.companyId, companyId),
      ),
      columns: { id: true },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "Empresa não encontrada na sua conta.", code: "COMPANY_NOT_FOUND" },
        { status: 404 },
      );
    }

    // Busca as demais empresas vinculadas a este usuário (para redirecionamento e preservação de assinatura)
    const remainingMemberships = await db
      .select({ companyId: schema.companyMemberships.companyId })
      .from(schema.companyMemberships)
      .where(
        and(
          eq(schema.companyMemberships.userId, user.id),
          ne(schema.companyMemberships.companyId, companyId),
        ),
      )
      .orderBy(asc(schema.companyMemberships.createdAt));

    const nextCompanyId = remainingMemberships[0]?.companyId ?? null;

    // Se houver outra empresa restante e existir assinatura vinculada à empresa removida,
    // transfere a assinatura para a próxima empresa restante antes da exclusão.
    if (nextCompanyId) {
      await db
        .update(schema.subscriptions)
        .set({
          companyId: nextCompanyId,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.subscriptions.userId, user.id),
            eq(schema.subscriptions.companyId, companyId),
          ),
        );
    } else {
      await db
        .delete(schema.subscriptions)
        .where(
          and(
            eq(schema.subscriptions.userId, user.id),
            eq(schema.subscriptions.companyId, companyId),
          ),
        );
    }

    // Remove o vínculo do usuário com esta empresa
    await db
      .delete(schema.companyMemberships)
      .where(
        and(
          eq(schema.companyMemberships.userId, user.id),
          eq(schema.companyMemberships.companyId, companyId),
        ),
      );

    // Se nenhum outro usuário estiver vinculado a este CNPJ, apaga a empresa (cascade limpa matches/docs/contratos)
    const otherOwner = await db.query.companyMemberships.findFirst({
      where: eq(schema.companyMemberships.companyId, companyId),
      columns: { id: true },
    });

    let purgedCompanyRecord = false;
    if (!otherOwner) {
      await db.delete(schema.companies).where(eq(schema.companies.id, companyId));
      purgedCompanyRecord = true;
    }

    logSecurityEvent({
      action: "company.removed",
      outcome: "allow",
      actorId: user.id,
      companyId,
      metadata: {
        purgedCompanyRecord,
        remainingCount: remainingMemberships.length,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        removedCompanyId: companyId,
        nextCompanyId,
      },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
