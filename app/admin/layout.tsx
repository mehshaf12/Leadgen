import type { ReactNode } from "react";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

import { NavBar } from "@/components/marketing/nav-bar";
import { requireAdminPage } from "@/lib/admin";
import { AdminTabs } from "./admin-tabs";

export const metadata = { title: "Admin | LeadGen" };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Anyone who isn't the admin gets the normal 404 page. Every admin page and
  // every admin API route checks again on its own.
  const session = await requireAdminPage();

  return (
    <div className="dashboard-scope relative min-h-screen overflow-hidden bg-background text-foreground">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
        <div className="absolute -right-40 top-24 size-[30rem] rounded-full bg-accent-violet/[0.045] blur-3xl" />
        <div className="absolute -left-48 top-[45%] size-[28rem] rounded-full bg-accent-cyan/[0.035] blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-violet/30 to-transparent" />
      </div>

      <NavBar isAuthenticated user={session.user} />

      <main className="relative z-10 mx-auto max-w-[1440px] px-2.5 pb-8 pt-24 sm:px-6 sm:pb-16 sm:pt-32 lg:px-10">
        <header className="mb-7 overflow-hidden rounded-2xl border border-border/80 bg-card/45">
          <div className="flex flex-col gap-3 p-3.5 sm:gap-5 sm:p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-6">
            <div className="flex items-start gap-4">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-accent-violet/25 bg-accent-violet/10 text-accent-violet shadow-[0_0_28px_-14px_var(--accent-violet)]">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </div>
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-cyan">Restricted access</span>
                  <span className="size-1 rounded-full bg-border" />
                  <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Internal tools</span>
                </div>
                <h1 className="font-display text-2xl font-semibold tracking-[-0.045em] sm:text-3xl">Admin console</h1>
                <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">
                  Monitor growth, review account activity, and keep the LeadGen platform healthy.
                </p>
              </div>
            </div>
            <a
              href="/dashboard"
              className="group inline-flex w-fit items-center gap-2 rounded-xl border border-border/80 bg-white/[0.025] px-3.5 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-accent-violet/30 hover:bg-accent-violet/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70"
            >
              Return to app
              <ArrowUpRight className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
          </div>
          <div className="h-px bg-gradient-to-r from-accent-violet/40 via-accent-cyan/20 to-transparent" />
          <div className="px-4 sm:px-6">
            <AdminTabs />
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
