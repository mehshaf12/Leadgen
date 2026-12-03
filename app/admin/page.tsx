import type { ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  Ban,
  BarChart3,
  CheckCircle2,
  Clock3,
  ContactRound,
  Database,
  Fingerprint,
  Search,
  ShieldAlert,
  Star,
  Users,
  UsersRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { requireAdminPage } from "@/lib/admin";
import { getAdminOverview } from "@/lib/admin-stats";

// Always load fresh numbers.
export const dynamic = "force-dynamic";

const fmt = (value: number) => value.toLocaleString("en-US");

type Tone = "violet" | "cyan" | "amber" | "neutral";

const toneClasses: Record<Tone, { icon: string; glow: string; accent: string }> = {
  violet: {
    icon: "border-violet-400/20 bg-violet-400/10 text-violet-300",
    glow: "from-violet-400/[0.10]",
    accent: "bg-violet-300",
  },
  cyan: {
    icon: "border-cyan-300/20 bg-cyan-300/10 text-cyan-200",
    glow: "from-cyan-300/[0.09]",
    accent: "bg-cyan-200",
  },
  amber: {
    icon: "border-amber-300/20 bg-amber-300/10 text-amber-200",
    glow: "from-amber-300/[0.08]",
    accent: "bg-amber-200",
  },
  neutral: {
    icon: "border-white/10 bg-white/[0.045] text-muted-foreground",
    glow: "from-white/[0.025]",
    accent: "bg-white/40",
  },
};

function SectionCard({
  title,
  subtitle,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 overflow-hidden rounded-2xl border border-border/80 bg-card/70 shadow-[0_12px_40px_-28px_rgba(0,0,0,0.7)] ${className}`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-border/70 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
          {subtitle && <p className="mt-1 text-xs leading-5 text-muted-foreground">{subtitle}</p>}
        </div>
        {Icon && (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-white/[0.025] text-muted-foreground">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="p-3 sm:p-6">{children}</div>
    </section>
  );
}

function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  const styles = toneClasses[tone];

  return (
    <article className="group relative isolate min-w-0 overflow-hidden rounded-2xl border border-border/80 bg-card/70 p-4 transition-colors duration-200 hover:border-white/15 hover:bg-card sm:p-5">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br ${styles.glow} via-transparent to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-100`}
      />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground sm:text-xs">
          {label}
        </p>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${styles.icon}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 break-words font-display text-2xl sm:mt-5 sm:text-3xl font-semibold leading-none tracking-[-0.045em] tabular-nums text-foreground sm:text-[2.1rem]">
        {value}
      </p>
      {hint && <p className="mt-2 text-xs leading-5 text-muted-foreground">{hint}</p>}
      <div aria-hidden="true" className={`mt-5 h-px w-full ${styles.accent} opacity-20`} />
    </article>
  );
}

function BarList({
  items,
  empty,
}: {
  items: { label: string; value: number }[];
  empty: string;
}) {
  if (items.length === 0) {
    return (
      <div className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-dashed border-border/80 px-4 text-center">
        <BarChart3 className="mb-2 size-5 text-muted-foreground/70" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{empty}</p>
      </div>
    );
  }

  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <ul className="flex flex-col gap-5">
      {items.map((item, index) => {
        const percentage = (item.value / max) * 100;
        return (
          <li key={item.label}>
            <div className="mb-2 flex min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="font-mono text-[10px] text-muted-foreground/60">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="truncate text-sm text-foreground/90">{item.label}</span>
              </div>
              <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                {fmt(item.value)}
              </span>
            </div>
            <div
              className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]"
              role="progressbar"
              aria-label={`${item.label}: ${fmt(item.value)}`}
              aria-valuemin={0}
              aria-valuemax={max}
              aria-valuenow={item.value}
            >
              <div
                className="h-full rounded-full transition-[width] duration-700 ease-out"
                style={{
                  width: `${percentage}%`,
                  background:
                    index === 0
                      ? "var(--gradient-signature)"
                      : "linear-gradient(90deg, color-mix(in oklch, var(--accent-violet) 65%, transparent), color-mix(in oklch, var(--accent-cyan) 75%, transparent))",
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SignupChart({ days }: { days: { date: string; label: string; count: number }[] }) {
  const max = Math.max(...days.map((day) => day.count), 1);
  const total = days.reduce((sum, day) => sum + day.count, 0);

  if (days.length === 0) {
    return (
      <div className="flex min-h-44 flex-col items-center justify-center rounded-xl border border-dashed border-border/80 text-center">
        <UsersRound className="mb-2 size-5 text-muted-foreground/70" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">No sign-up activity to display yet.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-display text-3xl font-semibold tracking-[-0.04em] tabular-nums">
            {fmt(total)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">New accounts across this period</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-white/[0.025] px-3 py-1.5 text-[11px] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-accent-cyan" />
          Daily sign-ups
        </span>
      </div>

      <div
        className="flex h-36 items-end gap-1 sm:h-44 sm:gap-1.5"
        role="img"
        aria-label={`Daily sign-ups over ${days.length} days. Total: ${fmt(total)}.`}
      >
        {days.map((day, index) => {
          const height = day.count === 0 ? 3 : Math.max(7, (day.count / max) * 100);
          return (
            <div
              key={day.date}
              title={`${day.label}: ${fmt(day.count)} sign-up${day.count === 1 ? "" : "s"}`}
              className="group relative flex h-full min-w-0 flex-1 items-end"
            >
              <div
                className={`w-full rounded-t-[3px] transition-opacity duration-200 group-hover:opacity-100 ${
                  day.count ? "opacity-75" : "opacity-45"
                }`}
                style={{
                  height: `${height}%`,
                  background: day.count
                    ? "var(--gradient-signature)"
                    : "rgba(255,255,255,0.10)",
                }}
              />
              {index % 5 === 0 && (
                <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] text-muted-foreground/70">
                  {day.label}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-9 flex items-center justify-between border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
        <span>{days[0]?.label}</span>
        <span>{days[days.length - 1]?.label}</span>
      </div>
    </div>
  );
}

function AccountInitial({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent-violet/20 bg-accent-violet/10 text-xs font-semibold text-accent-violet">
      {initial}
    </span>
  );
}

export default async function AdminOverviewPage() {
  await requireAdminPage();
  const o = await getAdminOverview();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-cyan">
            <span className="size-1.5 rounded-full bg-accent-cyan" />
            Platform overview
          </div>
          <h2 className="font-display text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">
            Overview <span className="text-muted-foreground/50">/</span>{" "}
            <span className="text-gradient">Performance</span>
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            A clear view of account growth, lead usage, and search activity across LeadGen.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
          <Activity className="size-3.5 text-accent-cyan" aria-hidden="true" />
          Live database metrics
        </div>
      </div>

      <section aria-label="Key platform metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Total accounts"
          value={fmt(o.totalAccounts)}
          hint={`+${fmt(o.new7)} this week · +${fmt(o.new30)} this month`}
          icon={Users}
          tone="violet"
        />
        <Stat
          label="Active this week"
          value={fmt(o.activeAccounts7d)}
          hint="Accounts that searched in the last 7 days"
          icon={Activity}
          tone="cyan"
        />
        <Stat
          label="Leads generated"
          value={fmt(o.leadsGenerated)}
          hint="Counted against account limits"
          icon={Database}
          tone="violet"
        />
        <Stat
          label="Searches run"
          value={fmt(o.jobs.total)}
          hint={`${fmt(o.jobs.completed)} completed · ${fmt(o.jobs.failed)} failed · ${fmt(o.jobs.running)} running`}
          icon={Search}
          tone="cyan"
        />
      </section>

      <section aria-label="Additional platform metrics">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-px w-5 bg-border" />
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Account & data details
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <Stat label="Leads saved" value={fmt(o.leadsSaved)} hint="Currently stored" icon={Database} />
          <Stat label="At lead limit" value={fmt(o.atLimit)} hint="Limit fully used" icon={ShieldAlert} tone="amber" />
          <Stat label="Disabled" value={fmt(o.disabled)} hint="Disabled accounts" icon={Ban} />
          <Stat label="Favorites" value={fmt(o.favorites)} hint="Saved by users" icon={Star} />
          <Stat label="Enriched contacts" value={fmt(o.contacts)} hint="Contact records" icon={ContactRound} />
          <Stat
            label="Sign-in methods"
            value={`${fmt(o.methods.google)} / ${fmt(o.methods.password)}`}
            hint="Google / password"
            icon={Fingerprint}
          />
        </div>
      </section>

      <SectionCard
        title="Sign-ups"
        subtitle="Daily account creation across the last 30 days."
        icon={UsersRound}
      >
        <SignupChart days={o.signupsByDay} />
      </SectionCard>

      <section aria-label="Platform breakdowns" className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Leads by source" subtitle="Where saved business records originated." icon={Database}>
          <BarList items={o.sources} empty="No leads yet." />
        </SectionCard>
        <SectionCard title="Top categories" subtitle="Most common business categories." icon={BarChart3}>
          <BarList items={o.categories} empty="No leads yet." />
        </SectionCard>
        <SectionCard title="Search outcomes" subtitle="Status of scrape jobs across the platform." icon={Activity}>
          <BarList
            items={[
              { label: "Completed", value: o.jobs.completed },
              { label: "Failed", value: o.jobs.failed },
              { label: "Running", value: o.jobs.running },
            ]}
            empty="No searches yet."
          />
          {o.jobs.failed > 0 && (
            <p className="mt-5 flex items-start gap-2 rounded-xl border border-amber-300/15 bg-amber-300/[0.05] p-3 text-xs leading-5 text-muted-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-200" aria-hidden="true" />
              Review failed jobs below to identify recurring provider or configuration issues.
            </p>
          )}
        </SectionCard>
      </section>

      <section aria-label="Account and failure details" className="grid gap-4 xl:grid-cols-2">
        <SectionCard
          title="Top accounts by lead usage"
          subtitle="Accounts with the highest recorded lead usage."
          icon={Users}
        >
          {o.topAccounts.length === 0 ? (
            <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-border/80 text-center">
              <UsersRound className="mb-2 size-5 text-muted-foreground/70" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">No accounts yet.</p>
            </div>
          ) : (
            <ul className="flex flex-col">
              {o.topAccounts.map((account) => {
                const usedPercentage = account.limit > 0 ? Math.min(100, (account.used / account.limit) * 100) : 0;
                return (
                  <li key={account.id} className="border-b border-border/60 py-3.5 last:border-0 last:pb-0 first:pt-0">
                    <div className="flex items-center gap-3">
                      <AccountInitial name={account.name || account.email} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{account.name || "Unnamed account"}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{account.email}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold tabular-nums text-foreground">{fmt(account.used)}<span className="font-normal text-muted-foreground"> / {fmt(account.limit)}</span></p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">leads used</p>
                      </div>
                    </div>
                    <div className="ml-12 mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${usedPercentage}%`,
                          background: usedPercentage >= 100 ? "#fbbf24" : "var(--gradient-signature)",
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Recent failed searches"
          subtitle="The latest scrape jobs that did not complete successfully."
          icon={AlertTriangle}
        >
          {o.failedJobs.length === 0 ? (
            <div className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-border/80 text-center">
              <CheckCircle2 className="mb-2 size-5 text-accent-cyan" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">No recent failures</p>
              <p className="mt-1 text-xs text-muted-foreground">There are no failed searches to review.</p>
            </div>
          ) : (
            <ul className="flex flex-col">
              {o.failedJobs.map((job) => (
                <li key={job.id} className="border-b border-border/60 py-3.5 last:border-0 last:pb-0 first:pt-0">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <p className="min-w-0 break-words text-sm font-medium text-foreground">{job.query}</p>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] text-muted-foreground">
                      <Clock3 className="size-3" aria-hidden="true" />
                      {job.when}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{job.account}</p>
                  <p className="mt-2 rounded-lg border border-destructive/15 bg-destructive/[0.045] px-3 py-2 text-xs leading-5 text-destructive/90">
                    {job.error}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </section>
    </div>
  );
}
