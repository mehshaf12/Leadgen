import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, BarChart3, LayoutDashboard, Mail, Star } from "lucide-react";

import { auth } from "@/auth";
import { SignOutButton } from "./sign-out-button";
import { UsageBar } from "@/components/ui/usage-bar";
import { getLeadUsage } from "@/lib/usage";

export const metadata: Metadata = {
  title: "My account | LeadGen",
};

const SHORTCUTS = [
  {
    icon: LayoutDashboard,
    title: "Dashboard",
    body: "Search for businesses and manage your leads.",
    href: "/dashboard",
  },
  {
    icon: Star,
    title: "Favorites",
    body: "The leads you saved. Select and export them.",
    href: "/dashboard/favorites",
  },
  {
    icon: BarChart3,
    title: "Insights",
    body: "Charts and trends across your leads.",
    href: "/dashboard/insights",
  },
];

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { name, email, organizationId } = session.user;
  const usage = organizationId ? await getLeadUsage(organizationId) : null;
  const displayName = name || email || "Your account";
  const initial = displayName.trim().charAt(0).toUpperCase();

  const details: [string, string][] = [
    ["Name", name || "Not set"],
    ["Email", email || "Not set"],
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-3 py-4 sm:gap-6 sm:px-8 sm:py-10">
        <header>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">My account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your profile details and quick links.
          </p>
        </header>

        {/* Profile */}
        <section className="rounded-2xl border border-border bg-card/80 p-3.5 sm:p-6">
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="flex size-12 shrink-0 items-center justify-center rounded-full text-xl sm:size-16 sm:text-2xl font-semibold text-white"
              style={{ background: "var(--gradient-signature)" }}
            >
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold tracking-tight">{displayName}</p>
              {email && <p className="truncate text-sm text-muted-foreground">{email}</p>}
            </div>
          </div>

          <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 truncate text-sm">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Lead usage */}
        {usage && (
          <section className="rounded-2xl border border-border bg-card/80 p-3.5 sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">Lead usage</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Each account can generate up to {usage.limit} leads in total. LeadGen is a
                  student portfolio project, so the limit keeps API costs down. Deleting leads
                  doesn&apos;t give them back.
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-accent-violet/30 bg-accent-violet/10 px-2.5 py-1 text-[11px] text-accent-violet">
                Free plan
              </span>
            </div>
            <UsageBar used={usage.used} limit={usage.limit} />
            <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-muted-foreground">
                Need a higher allowance? Send a request to the developer for review.
              </p>
              <Link
                href="/about?request=more-leads#contact"
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-accent-violet/30 bg-accent-violet/10 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-accent-violet/60 hover:bg-accent-violet/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-violet"
              >
                <Mail aria-hidden="true" className="size-4 shrink-0 text-accent-violet" />
                Request more leads from developer
                <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />
              </Link>
            </div>
          </section>
        )}

        {/* Shortcuts */}
        <section className="grid gap-3 sm:grid-cols-3">
          {SHORTCUTS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="glow-ring group flex flex-col gap-2 rounded-2xl border border-border bg-card/80 p-3.5 sm:gap-3 sm:p-5 transition-colors"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-accent-violet/15 text-accent-violet">
                <item.icon className="size-4" />
              </span>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  {item.title}
                  <ArrowUpRight className="size-3.5 opacity-0 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-70" />
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.body}</p>
              </div>
            </Link>
          ))}
        </section>

        {/* Session */}
        <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card/80 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold">Sign out</p>
            <p className="mt-1 text-xs text-muted-foreground">
              End your session on this device. You can sign back in any time.
            </p>
          </div>
          <SignOutButton />
        </section>
      </div>
    </div>
  );
}