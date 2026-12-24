import "server-only";
import { and, eq, lte, sql } from "drizzle-orm";
import { getOptionalDb, schema } from "@/db";
import { logSecurityEvent } from "@/lib/security/audit";
import { normalizeUf } from "@/modules/geo/brazil-ufs";
import { OfficialPncpClient } from "./client";
import type { IngestionRunSummary, PncpClient } from "./types";

const DEFAULT_LOOKAHEAD_DAYS = 30;

export function formatYyyymmdd(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

export function getDefaultDataFinalYyyymmdd(
  now: Date = new Date(),
  lookaheadDays = DEFAULT_LOOKAHEAD_DAYS,
): string {
  const target = new Date(now.getTime() + lookaheadDays * 24 * 60 * 60 * 1000);
  return formatYyyymmdd(target);
}

export interface IngestPncpOptions {
  uf?: string;
  startPage?: number;
  maxPages?: number;
  dataFinalYyyymmdd?: string;
  client?: PncpClient;
}

export interface IngestActiveUfsOptions {
  maxUfsPerRun?: number;
  maxPagesPerUf?: number;
  dataFinalYyyymmdd?: string;
  client?: PncpClient;
}

export interface IngestActiveUfsResult {
  activeUfs: string[];
  processedUfs: string[];
  queuedUfs: string[];
  summaries: IngestionRunSummary[];
  errors: Array<{ uf: string; message: string }>;
}

/**
 * Retorna todas as UFs com empresas cadastradas no Neon (sempre incluindo MG).
 */
export async function getActiveUfsForIngestion(): Promise<string[]> {
  const db = getOptionalDb();
  const ufSet = new Set<string>(["MG"]);

  if (db) {
    const rows = await db
      .selectDistinct({ uf: schema.companies.uf })
      .from(schema.companies);

    for (const row of rows) {
      const normalized = normalizeUf(row.uf);
      if (normalized) {
        ufSet.add(normalized);
      }
    }
  }

  return Array.from(ufSet);
}

/**
 * Ingestão paginada e idempotente do PNCP para qualquer uma das 27 UFs.
 * - Usa janela padrão de hoje + 30 dias em `dataFinal` para coletar todas as
 *   propostas abertas do próximo mês (não apenas as que encerram hoje).
 * - Deduplica por `numeroControlePNCP` e só atualiza se `contentHash` mudou.
 * - Encadeia páginas restantes na tabela `jobs` para evitar timeout em serverless.
 */
export async function ingestPncpOpportunitiesForUf(
  options: IngestPncpOptions = {},
): Promise<IngestionRunSummary> {
  const uf = normalizeUf(options.uf) ?? "MG";
  const startPage = Math.max(1, options.startPage ?? 1);
  const maxPages = Math.min(Math.max(1, options.maxPages ?? 3), 10);
  const dataFinalYyyymmdd =
    options.dataFinalYyyymmdd ?? getDefaultDataFinalYyyymmdd();
  const client = options.client ?? new OfficialPncpClient();

  const db = getOptionalDb();
  let runId: string | null = null;

  if (db) {
    const [run] = await db
      .insert(schema.ingestionRuns)
      .values({
        source: `pncp_${uf.toLowerCase()}`,
        status: "running",
      })
      .returning({ id: schema.ingestionRuns.id });
    runId = run?.id ?? null;
  }

  let pagesProcessed = 0;
  let fetchedCount = 0;
  let insertedCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  let queuedNextPage: number | null = null;

  try {
    let currentPage = startPage;
    let totalPaginas = startPage;

    while (pagesProcessed < maxPages && currentPage <= totalPaginas) {
      const pageResult = await client.fetchOpenProposalsPage({
        uf,
        dataFinalYyyymmdd,
        pagina: currentPage,
        tamanhoPagina: 50,
      });

      totalPaginas = Math.max(pageResult.totalPaginas, currentPage);
      pagesProcessed += 1;
      fetchedCount += pageResult.items.length;

      if (db) {
        for (const item of pageResult.items) {
          const existing = await db.query.opportunities.findFirst({
            where: eq(schema.opportunities.numeroControlePncp, item.numeroControlePncp),
            columns: { id: true, contentHash: true },
          });

          if (!existing) {
            await db.insert(schema.opportunities).values({
              numeroControlePncp: item.numeroControlePncp,
              orgaoNome: item.orgaoNome,
              orgaoCnpj: item.orgaoCnpj,
              municipio: item.municipio,
              uf: item.uf,
              objeto: item.objeto,
              valorEstimado:
                item.valorEstimado !== null ? item.valorEstimado.toFixed(2) : null,
              dataPublicacao: item.dataPublicacao,
              dataEncerramento: item.dataEncerramento,
              modalidade: item.modalidade,
              exclusivoMeEpp: item.exclusivoMeEpp,
              linkSistemaOrigem: item.linkSistemaOrigem,
              contentHash: item.contentHash,
              rawEssential: item.rawEssential,
            });
            insertedCount += 1;
          } else if (existing.contentHash !== item.contentHash) {
            await db
              .update(schema.opportunities)
              .set({
                orgaoNome: item.orgaoNome,
                municipio: item.municipio,
                objeto: item.objeto,
                valorEstimado:
                  item.valorEstimado !== null ? item.valorEstimado.toFixed(2) : null,
                dataEncerramento: item.dataEncerramento,
                modalidade: item.modalidade,
                exclusivoMeEpp: item.exclusivoMeEpp,
                linkSistemaOrigem: item.linkSistemaOrigem,
                contentHash: item.contentHash,
                rawEssential: item.rawEssential,
                updatedAt: new Date(),
              })
              .where(eq(schema.opportunities.id, existing.id));
            updatedCount += 1;
          } else {
            unchangedCount += 1;
          }
        }
      }

      if (pageResult.items.length === 0) break;
      currentPage += 1;
    }

    if (db && currentPage <= totalPaginas) {
      queuedNextPage = currentPage;
      const idempotencyKey = `pncp_ingest:${uf}:${dataFinalYyyymmdd}:page:${currentPage}`;
      await db
        .insert(schema.jobs)
        .values({
          type: "pncp_ingest_page",
          idempotencyKey,
          payload: {
            uf,
            startPage: currentPage,
            maxPages,
            dataFinalYyyymmdd,
          },
          status: "pending",
          nextRunAt: new Date(),
        })
        .onConflictDoNothing();
    }

    if (db && runId) {
      await db
        .update(schema.ingestionRuns)
        .set({
          status: "completed",
          fetchedCount,
          insertedCount,
          updatedCount,
          finishedAt: new Date(),
        })
        .where(eq(schema.ingestionRuns.id, runId));
    }

    logSecurityEvent({
      action: "pncp.ingestion_completed",
      outcome: "allow",
      metadata: {
        uf,
        dataFinalYyyymmdd,
        pagesProcessed,
        fetchedCount,
        insertedCount,
        updatedCount,
        queuedNextPage,
      },
    });

    return {
      runId,
      uf,
      pagesProcessed,
      fetchedCount,
      insertedCount,
      updatedCount,
      unchangedCount,
      queuedNextPage,
      persistedToDb: Boolean(db),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "Erro desconhecido";
    if (db && runId) {
      await db
        .update(schema.ingestionRuns)
        .set({
          status: "failed",
          fetchedCount,
          insertedCount,
          updatedCount,
          errorSummary: message,
          finishedAt: new Date(),
        })
        .where(eq(schema.ingestionRuns.id, runId));
    }

    logSecurityEvent({
      action: "pncp.ingestion_failed",
      outcome: "error",
      metadata: { uf, pagesProcessed },
    });
    throw error;
  }
}

/**
 * Ingestão nacional inteligente sob demanda por UFs ativas:
 * - Lê todas as UFs com empresas cadastradas no Neon (sempre incluindo MG).
 * - Processa até `maxUfsPerRun` imediatamente e enfileira eventuais UFs excedentes
 *   na tabela `jobs` para respeitar os limites de timeout serverless.
 */
export async function ingestPncpForActiveUfs(
  options: IngestActiveUfsOptions = {},
): Promise<IngestActiveUfsResult> {
  const activeUfs = await getActiveUfsForIngestion();
  const maxUfsPerRun = Math.min(Math.max(1, options.maxUfsPerRun ?? 6), 27);
  const maxPagesPerUf = Math.min(Math.max(1, options.maxPagesPerUf ?? 2), 5);
  const dataFinalYyyymmdd =
    options.dataFinalYyyymmdd ?? getDefaultDataFinalYyyymmdd();

  const immediateUfs = activeUfs.slice(0, maxUfsPerRun);
  const overflowUfs = activeUfs.slice(maxUfsPerRun);

  const summaries: IngestionRunSummary[] = [];
  const processedUfs: string[] = [];
  const errors: Array<{ uf: string; message: string }> = [];

  for (const uf of immediateUfs) {
    try {
      const summary = await ingestPncpOpportunitiesForUf({
        uf,
        startPage: 1,
        maxPages: maxPagesPerUf,
        dataFinalYyyymmdd,
        client: options.client,
      });
      summaries.push(summary);
      processedUfs.push(uf);
    } catch (error) {
      errors.push({
        uf,
        message: error instanceof Error ? error.message.slice(0, 200) : "Erro na ingestão",
      });
    }
  }

  const db = getOptionalDb();
  const queuedUfs: string[] = [];
  if (db && overflowUfs.length > 0) {
    for (const uf of overflowUfs) {
      const idempotencyKey = `pncp_ingest:${uf}:${dataFinalYyyymmdd}:page:1`;
      await db
        .insert(schema.jobs)
        .values({
          type: "pncp_ingest_page",
          idempotencyKey,
          payload: {
            uf,
            startPage: 1,
            maxPages: maxPagesPerUf,
            dataFinalYyyymmdd,
          },
          status: "pending",
          nextRunAt: new Date(),
        })
        .onConflictDoNothing();
      queuedUfs.push(uf);
    }
  }

  return {
    activeUfs,
    processedUfs,
    queuedUfs,
    summaries,
    errors,
  };
}

export async function processPendingJobs(limit = 5): Promise<{
  processed: number;
  failed: number;
}> {
  const db = getOptionalDb();
  if (!db) return { processed: 0, failed: 0 };

  const pending = await db
    .select()
    .from(schema.jobs)
    .where(
      and(
        eq(schema.jobs.status, "pending"),
        lte(schema.jobs.nextRunAt, new Date()),
      ),
    )
    .limit(Math.min(Math.max(limit, 1), 15));

  let processed = 0;
  let failed = 0;

  for (const job of pending) {
    await db
      .update(schema.jobs)
      .set({
        status: "running",
        attempts: sql`${schema.jobs.attempts} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(schema.jobs.id, job.id));

    try {
      if (job.type === "pncp_ingest_page") {
        const payload = job.payload as {
          uf?: string;
          startPage?: number;
          maxPages?: number;
          dataFinalYyyymmdd?: string;
        };
        await ingestPncpOpportunitiesForUf({
          uf: payload.uf ?? "MG",
          startPage: payload.startPage ?? 1,
          maxPages: payload.maxPages ?? 3,
          dataFinalYyyymmdd: payload.dataFinalYyyymmdd,
        });
      }

      await db
        .update(schema.jobs)
        .set({ status: "completed", lastError: null, updatedAt: new Date() })
        .where(eq(schema.jobs.id, job.id));
      processed += 1;
    } catch (error) {
      const nextAttempt = job.attempts + 1;
      const exhausted = nextAttempt >= 5;
      const backoffMinutes = Math.min(60, 2 ** nextAttempt);
      const nextRunAt = new Date(Date.now() + backoffMinutes * 60_000);
      const errMsg = error instanceof Error ? error.message.slice(0, 300) : "Erro de execução";

      await db
        .update(schema.jobs)
        .set({
          status: exhausted ? "failed" : "pending",
          nextRunAt,
          lastError: errMsg,
          updatedAt: new Date(),
        })
        .where(eq(schema.jobs.id, job.id));
      failed += 1;
    }
  }

  return { processed, failed };
}
