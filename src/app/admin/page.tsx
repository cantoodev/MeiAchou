import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminUser } from "@/lib/security/session";
import {
  getAdminDashboardData,
  getAdminOverview,
  listAdminCnaeRules,
} from "@/modules/admin/service";
import { BrandWordmark, Navbar } from "@/components/navbar";
import { BrandLogoLink } from "@/components/brand-logo-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { AccountMenu } from "@/components/account-menu";
import { AdminWorkbench } from "@/components/admin-workbench";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Administração",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  let adminUser: Awaited<ReturnType<typeof requireAdminUser>>;
  try {
    adminUser = await requireAdminUser();
  } catch {
    return (
      <div className="min-h-screen">
        <Navbar variant="minimal" />
        <main className="mx-auto max-w-md px-5 py-24 text-center">
          <div className="surface-card p-8">
            <h1 className="font-display text-[22px] text-[var(--ink)]">Acesso restrito</h1>
            <p className="mt-2 text-[14px] text-[var(--ink-secondary)]">
              Esta área exige uma sessão autenticada com permissão administrativa.
            </p>
            <Link href="/entrar" className="btn-primary mt-5 inline-flex h-10 px-5 text-[13.5px]">
              Voltar para o login
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const [overview, rules, dashboard] = await Promise.all([
    getAdminOverview(),
    listAdminCnaeRules(),
    getAdminDashboardData(),
  ]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-4 z-40 mx-auto w-full max-w-[1220px] px-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogoLink href="/admin" ariaLabel="Mei Achou Admin — Voltar ao topo">
              <BrandWordmark />
            </BrandLogoLink>
            <span className="hidden rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand)] sm:inline-flex">
              Admin
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link
              href="/"
              className="hidden rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-[12.5px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink)] sm:inline-flex"
            >
              Site público
            </Link>
            <ThemeToggle />
            <AccountMenu userEmail={adminUser.email} isAdmin />
          </div>
        </div>
      </header>

      <AdminWorkbench
        initialOverview={overview}
        initialRules={rules}
        initialDashboard={dashboard}
      />
    </div>
  );
}
