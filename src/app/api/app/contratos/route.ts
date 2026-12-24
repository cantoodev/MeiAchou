import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAuthenticatedUser, requireCompanyMember } from "@/lib/security/session";
import { assertSameOrigin, toSafeErrorResponse } from "@/lib/security/auth-guard";
import { sanitizePlainText } from "@/lib/security/sanitize";
import type { ContractStatus, ContractView } from "@/modules/contratos/types";

const CONTRACT_STATUSES = ["ativo", "encerrado", "suspenso", "renovado"] as const;

const createContractSchema = z.object({
  companyId: z.string().uuid(),
  matchId: z.string().uuid().nullable().optional(),
  numeroContrato: z.string().trim().min(2).max(80),
  orgaoNome: z.string().trim().min(2).max(200),
  objeto: z.string().trim().min(4).max(1000),
  valorTotal: z.number().min(0).max(500_000_000),
  valorExecutado: z.number().min(0).max(500_000_000).default(0),
  aditivosCount: z.number().int().min(0).max(50).default(0),
  dataInicio: z.string().min(8),
  dataFim: z.string().min(8),
  status: z.enum(CONTRACT_STATUSES).default("ativo"),
  observacoes: z.string().max(1000).nullable().optional(),
});

const updateContractSchema = z.object({
  companyId: z.string().uuid(),
  contractId: z.string().uuid(),
  valorExecutado: z.number().min(0).max(500_000_000).optional(),
  valorTotal: z.number().min(0).max(500_000_000).optional(),
  aditivosCount: z.number().int().min(0).max(50).optional(),
  dataFim: z.string().min(8).optional(),
  status: z.enum(CONTRACT_STATUSES).optional(),
  observacoes: z.string().max(1000).nullable().optional(),
});

const deleteContractSchema = z.object({
  companyId: z.string().uuid(),
  contractId: z.string().uuid(),
});

function toContractStatus(raw: string): ContractStatus {
  if (
    raw === "ativo" ||
    raw === "encerrado" ||
    raw === "suspenso" ||
    raw === "renovado"
  ) {
    return raw;
  }
  return "ativo";
}

function serializeContract(row: typeof schema.contracts.$inferSelect): ContractView {
  return {
    id: row.id,
    companyId: row.companyId,
    matchId: row.matchId,
    numeroContrato: row.numeroContrato,
    orgaoNome: row.orgaoNome,
    objeto: row.objeto,
    valorTotal: Number(row.valorTotal),
    valorExecutado: Number(row.valorExecutado),
    aditivosCount: row.aditivosCount,
    dataInicio: row.dataInicio.toISOString(),
    dataFim: row.dataFim.toISOString(),
    status: toContractStatus(row.status),
    observacoes: row.observacoes,
  };
}

function parseDateInput(value: string): Date | null {
  const iso = value.length === 10 ? `${value}T12:00:00Z` : value;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function GET(request: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId");
    const validId = z.string().uuid().safeParse(companyId);

    if (!validId.success) {
      return NextResponse.json(
        { error: "Empresa inválida.", code: "INVALID_COMPANY_ID" },
        { status: 400 },
      );
    }

    await requireCompanyMember(user.id, validId.data);
    const db = getDb();

    const rows = await db
      .select()
      .from(schema.contracts)
      .where(eq(schema.contracts.companyId, validId.data))
      .orderBy(asc(schema.contracts.dataFim));

    return NextResponse.json(
      { contracts: rows.map(serializeContract) },
      { status: 200 },
    );
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = createContractSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados do contrato inválidos.", code: "INVALID_CONTRACT" },
        { status: 400 },
      );
    }

    const input = parsed.data;
    await requireCompanyMember(user.id, input.companyId);

    const dataInicio = parseDateInput(input.dataInicio);
    const dataFim = parseDateInput(input.dataFim);
    if (!dataInicio || !dataFim || dataFim.getTime() < dataInicio.getTime()) {
      return NextResponse.json(
        {
          error: "Datas de vigência inválidas. A data final deve ser posterior à inicial.",
          code: "INVALID_DATES",
        },
        { status: 400 },
      );
    }

    const db = getDb();

    if (input.matchId) {
      const matchRow = await db.query.matches.findFirst({
        where: and(
          eq(schema.matches.id, input.matchId),
          eq(schema.matches.companyId, input.companyId),
        ),
        columns: { id: true },
      });
      if (!matchRow) {
        return NextResponse.json(
          { error: "Oportunidade vinculada não pertence a esta empresa.", code: "FORBIDDEN" },
          { status: 403 },
        );
      }
    }

    const [created] = await db
      .insert(schema.contracts)
      .values({
        companyId: input.companyId,
        matchId: input.matchId ?? null,
        numeroContrato: sanitizePlainText(input.numeroContrato, 80),
        orgaoNome: sanitizePlainText(input.orgaoNome, 200),
        objeto: sanitizePlainText(input.objeto, 1000),
        valorTotal: input.valorTotal.toFixed(2),
        valorExecutado: input.valorExecutado.toFixed(2),
        aditivosCount: input.aditivosCount,
        dataInicio,
        dataFim,
        status: input.status,
        observacoes: input.observacoes ? sanitizePlainText(input.observacoes, 1000) : null,
      })
      .returning();

    if (!created) {
      return NextResponse.json(
        { error: "Não foi possível salvar o contrato.", code: "CREATE_FAILED" },
        { status: 500 },
      );
    }

    return NextResponse.json({ contract: serializeContract(created) }, { status: 201 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = updateContractSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados de atualização inválidos.", code: "INVALID_CONTRACT_UPDATE" },
        { status: 400 },
      );
    }

    const input = parsed.data;
    await requireCompanyMember(user.id, input.companyId);

    const db = getDb();
    const updates: Partial<typeof schema.contracts.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (input.valorExecutado !== undefined) {
      updates.valorExecutado = input.valorExecutado.toFixed(2);
    }
    if (input.valorTotal !== undefined) {
      updates.valorTotal = input.valorTotal.toFixed(2);
    }
    if (input.aditivosCount !== undefined) {
      updates.aditivosCount = input.aditivosCount;
    }
    if (input.status !== undefined) {
      updates.status = input.status;
    }
    if (input.observacoes !== undefined) {
      updates.observacoes = input.observacoes
        ? sanitizePlainText(input.observacoes, 1000)
        : null;
    }
    if (input.dataFim !== undefined) {
      const parsedEnd = parseDateInput(input.dataFim);
      if (!parsedEnd) {
        return NextResponse.json(
          { error: "Data de término inválida.", code: "INVALID_DATE" },
          { status: 400 },
        );
      }
      updates.dataFim = parsedEnd;
    }

    const [updated] = await db
      .update(schema.contracts)
      .set(updates)
      .where(
        and(
          eq(schema.contracts.id, input.contractId),
          eq(schema.contracts.companyId, input.companyId),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Contrato não encontrado para esta empresa.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    return NextResponse.json({ contract: serializeContract(updated) }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireAuthenticatedUser();
    const body = await request.json().catch(() => null);
    const parsed = deleteContractSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parâmetros inválidos.", code: "INVALID_DELETE" },
        { status: 400 },
      );
    }

    const { companyId, contractId } = parsed.data;
    await requireCompanyMember(user.id, companyId);

    const db = getDb();
    const [deleted] = await db
      .delete(schema.contracts)
      .where(
        and(
          eq(schema.contracts.id, contractId),
          eq(schema.contracts.companyId, companyId),
        ),
      )
      .returning({ id: schema.contracts.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Contrato não encontrado.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    return NextResponse.json({ deletedId: deleted.id }, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
