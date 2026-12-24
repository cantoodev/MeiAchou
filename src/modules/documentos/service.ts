import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireCompanyMember } from "@/lib/security/session";
import { logSecurityEvent } from "@/lib/security/audit";
import {
  computeDocumentExpiration,
  getDocumentCatalogForUf,
  upsertDocumentInputSchema,
  type DocumentStatus,
  type DocumentType,
} from "./catalog";

export interface CompanyDocumentView {
  docType: DocumentType;
  label: string;
  description: string;
  officialIssueUrl: string;
  status: DocumentStatus;
  expiresAt: string | null;
  daysRemaining: number | null;
}

export async function listCompanyDocuments(
  userId: string,
  companyId: string,
): Promise<CompanyDocumentView[]> {
  await requireCompanyMember(userId, companyId);

  const db = getDb();
  const [company, savedRows] = await Promise.all([
    db.query.companies.findFirst({
      where: eq(schema.companies.id, companyId),
      columns: { uf: true },
    }),
    db.query.documents.findMany({
      where: eq(schema.documents.companyId, companyId),
    }),
  ]);

  const catalog = getDocumentCatalogForUf(company?.uf);
  const byType = new Map(savedRows.map((r) => [r.docType, r]));

  return catalog.map((item) => {
    const saved = byType.get(item.docType);
    const declared =
      saved?.status === "valid" || saved?.status === "expiring"
        ? "valid"
        : saved?.status === "expired"
          ? "expired"
          : "pending";

    const computed = computeDocumentExpiration(declared, saved?.expiresAt ?? null);
    return {
      docType: item.docType,
      label: item.label,
      description: item.description,
      officialIssueUrl: item.officialIssueUrl,
      status: computed.status,
      expiresAt: saved?.expiresAt ? saved.expiresAt.toISOString() : null,
      daysRemaining: computed.daysRemaining,
    };
  });
}

export async function upsertCompanyDocument(userId: string, rawInput: unknown) {
  const parsed = upsertDocumentInputSchema.parse(rawInput);
  await requireCompanyMember(userId, parsed.companyId);

  const db = getDb();
  const company = await db.query.companies.findFirst({
    where: eq(schema.companies.id, parsed.companyId),
    columns: { uf: true },
  });

  const expiresDate = parsed.expiresAt ? new Date(parsed.expiresAt) : null;
  const computed = computeDocumentExpiration(parsed.declaredStatus, expiresDate);
  const catalogEntry = getDocumentCatalogForUf(company?.uf).find(
    (c) => c.docType === parsed.docType,
  );

  const [saved] = await db
    .insert(schema.documents)
    .values({
      companyId: parsed.companyId,
      docType: parsed.docType,
      status: computed.status,
      expiresAt: expiresDate,
      officialIssueUrl: catalogEntry?.officialIssueUrl ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [schema.documents.companyId, schema.documents.docType],
      set: {
        status: computed.status,
        expiresAt: expiresDate,
        officialIssueUrl: catalogEntry?.officialIssueUrl ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();

  logSecurityEvent({
    action: "documents.updated",
    outcome: "allow",
    actorId: userId,
    companyId: parsed.companyId,
    metadata: { docType: parsed.docType, status: computed.status, uf: company?.uf ?? "MG" },
  });

  return { document: saved, computed };
}
