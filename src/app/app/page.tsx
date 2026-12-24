import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, gte, isNull, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getAuthenticatedUser } from "@/lib/security/session";
import { isValidCnpj, stripCnpj } from "@/lib/security/cnpj";
import { listCompanyDocuments } from "@/modules/documentos/service";
import {
  resolveActiveCompany,
  type OwnedCompanySummary,
} from "@/modules/matching/kanban";
import { getUserPlanState } from "@/modules/planos/service";
import { BrandWordmark } from "@/components/navbar";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccountMenu } from "@/components/account-menu";
import { FadeUp } from "@/components/motion-provider";
import {
  ClientPortalWorkbench,
  type ClientMatchItem,
} from "@/components/client-portal-workbench";
import { OnboardingCompanyForm } from "@/components/onboarding-company-form";
import { OnboardingAssessoriaForm } from "@/components/onboarding-assessoria-form";
import { AssessoriaEmptyPortal } from "@/components/assessoria-empty-portal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Painel do Cliente",
  description: "Área logada do Mei Achou: Radar de licitações, mapa, certidões e propostas.",
  robots: {
    index: false,
    follow: false,
  },
};

interface ClientAppPageProps {
  searchParams: Promise<{ empresa?: string; cnpj?: string; tipo?: string }>;
}

export default async function ClientAppPage({ searchParams }: ClientAppPageProps) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/entrar");
  }

  const params = await searchParams;
  const db = getDb();

  const [ownedRows, profile] = await Promise.all([
    db
      .select({
        id: schema.companies.id,
        cnpj: schema.companies.cnpj,
        razaoSocial: schema.companies.razaoSocial,
        municipio: schema.companies.municipio,
        uf: schema.companies.uf,
        porte: schema.companies.porte,
      })
      .from(schema.companyMemberships)
      .innerJoin(
        schema.companies,
        eq(schema.companyMemberships.companyId, schema.companies.id),
      )
      .where(eq(schema.companyMemberships.userId, user.id))
      .orderBy(asc(schema.companyMemberships.createdAt)),
    db.query.userProfiles.findFirst({
      where: eq(schema.userProfiles.userId, user.id),
      columns: { role: true, preferences: true },
    }),
  ]);

  const isAdmin = profile?.role === "admin";
  const accountType = profile?.preferences?.accountType;
  const assessoriaName = profile?.preferences?.assessoriaName?.trim() || "Sua Assessoria";
  const ownedCompanies: OwnedCompanySummary[] = ownedRows;
  const company = resolveActiveCompany(ownedCompanies, params.empresa);

  if (!company) {
    // Administradores sem CNPJ vinculado entram direto na Central Administrativa
    if (isAdmin) {
      redirect("/admin");
    }

    // 1. Assessoria já cadastrada, porém sem CNPJs clientes na carteira ainda
    if (accountType === "assessoria") {
      const planState = await getUserPlanState({
        userId: user.id,
        isAdmin,
      });

      return (
        <AssessoriaEmptyPortal
          userEmail={user.email}
          isAdmin={isAdmin}
          assessoriaName={assessoriaName}
          planState={planState}
        />
      );
    }

    // 2. Novo cadastro entrando pelo fluxo de Assessoria (sem pedir CNPJ)
    if (params.tipo === "assessoria") {
      return (
        <div className="min-h-screen">
          <header className="sticky top-4 z-40 mx-auto w-full max-w-[1180px] px-5">
            <div className="flex items-center justify-between">
              <Link href="/" aria-label="Mei Achou">
                <BrandWordmark />
              </Link>
              <div className="flex items-center gap-2.5">
                <ThemeToggle />
                <AccountMenu userEmail={user.email} isAdmin={isAdmin} />
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-xl px-5 py-14">
            <FadeUp>
              <h1 className="font-display text-[30px] text-[var(--ink)]">
                Configure sua Assessoria
              </h1>
              <p className="mt-2 text-[14.5px] text-[var(--ink-secondary)]">
                Ative sua conta multi-empresa com 7 dias grátis para testar. Você cadastra os
                CNPJs dos seus clientes depois, já dentro do painel.
              </p>
              <OnboardingAssessoriaForm />
              <p className="mt-5 text-center text-[13px] text-[var(--ink-muted)]">
                É uma empresa individual (MEI, ME ou EPP)?{" "}
                <Link href="/app" className="font-semibold text-[var(--brand)] hover:underline">
                  Vincular meu CNPJ agora
                </Link>
              </p>
            </FadeUp>
          </main>
        </div>
      );
    }

    // 3. Fluxo padrão de Empresa individual (MEI/ME/EPP)
    const rawCnpj = params.cnpj ? stripCnpj(params.cnpj) : "";
    const initialCnpj = rawCnpj && isValidCnpj(rawCnpj) ? rawCnpj : undefined;

    return (
      <div className="min-h-screen">
        <header className="sticky top-4 z-40 mx-auto w-full max-w-[1180px] px-5">
          <div className="flex items-center justify-between">
            <Link href="/" aria-label="Mei Achou">
              <BrandWordmark />
            </Link>
            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <AccountMenu userEmail={user.email} isAdmin={isAdmin} />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-xl px-5 py-14">
          <FadeUp>
            <h1 className="font-display text-[30px] text-[var(--ink)]">
              Vincule sua empresa para começar
            </h1>
            <p className="mt-2 text-[14.5px] text-[var(--ink-secondary)]">
              Informe seu CNPJ e defina suas preferências de atendimento no seu estado. Na
              sequência já cruzamos sua empresa com as compras públicas abertas no PNCP.
            </p>
            <OnboardingCompanyForm initialCnpj={initialCnpj} />
            <p className="mt-5 text-center text-[13px] text-[var(--ink-muted)]">
              É uma assessoria de licitações?{" "}
              <Link
                href="/app?tipo=assessoria"
                className="font-semibold text-[var(--brand)] hover:underline"
              >
                Criar conta Assessoria (7 dias grátis)
              </Link>
            </p>
          </FadeUp>
        </main>
      </div>
    );
  }

  const now = new Date();
  const [matchRows, docs, planState] = await Promise.all([
    db
      .select({
        matchId: schema.matches.id,
        score: schema.matches.score,
        semaforo: schema.matches.semaforo,
        status: schema.matches.status,
        reasons: schema.matches.reasons,
        numeroControlePncp: schema.opportunities.numeroControlePncp,
        orgaoNome: schema.opportunities.orgaoNome,
        municipio: schema.opportunities.municipio,
        uf: schema.opportunities.uf,
        objeto: schema.opportunities.objeto,
        valorEstimado: schema.opportunities.valorEstimado,
        dataEncerramento: schema.opportunities.dataEncerramento,
        linkSistemaOrigem: schema.opportunities.linkSistemaOrigem,
        createdAt: schema.opportunities.createdAt,
      })
      .from(schema.matches)
      .innerJoin(
        schema.opportunities,
        eq(schema.matches.opportunityId, schema.opportunities.id),
      )
      .where(
        and(
          eq(schema.matches.companyId, company.id),
          or(
            isNull(schema.opportunities.dataEncerramento),
            gte(schema.opportunities.dataEncerramento, now),
          ),
        ),
      )
      .orderBy(desc(schema.matches.score), desc(schema.opportunities.createdAt))
      .limit(120),
    listCompanyDocuments(user.id, company.id),
    getUserPlanState({
      userId: user.id,
      activeCompanyId: company.id,
      isAdmin,
    }),
  ]);

  const initialMatches: ClientMatchItem[] = matchRows.map((row) => ({
    matchId: row.matchId,
    score: row.score,
    semaforo:
      row.semaforo === "vale" || row.semaforo === "avalie" ? row.semaforo : "ignore",
    status: row.status,
    reasons: row.reasons,
    numeroControlePncp: row.numeroControlePncp,
    orgaoNome: row.orgaoNome,
    municipio: row.municipio,
    uf: row.uf,
    objeto: row.objeto,
    valorEstimado: row.valorEstimado !== null ? Number(row.valorEstimado) : null,
    dataEncerramento: row.dataEncerramento ? row.dataEncerramento.toISOString() : null,
    linkSistemaOrigem: row.linkSistemaOrigem,
    createdAt: row.createdAt ? row.createdAt.toISOString() : null,
  }));

  return (
    <div className="min-h-screen">
      <ClientPortalWorkbench
        key={company.id}
        userEmail={user.email}
        isAdmin={isAdmin}
        planState={planState}
        company={company}
        companies={ownedCompanies}
        initialMatches={initialMatches}
        initialDocuments={docs}
      />
    </div>
  );
}
