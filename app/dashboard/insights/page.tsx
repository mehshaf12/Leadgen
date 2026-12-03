"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { motion, MotionConfig } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Database,
  Layers3,
  RefreshCw,
  Tag,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Skeleton } from "@/components/ui/skeleton";

interface InsightsData {
  leadsOverTime: { date: string; count: number }[];
  categoryBreakdown: { category: string; count: number }[];
}

const CHART_VIOLET = "#a78bfa";
const CHART_CYAN = "#67e8f9";

const EASE = [0.16, 1, 0.3, 1] as const;

function formatDate(value: string, withYear = false) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(date);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(value);
}

function ChartTooltip({
  active,
  payload,
  label,
  kind,
}: {
  active?: boolean;
  payload?: Array<{ value?: number | string; name?: string }>;
  label?: string;
  kind: "date" | "category";
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="min-w-[150px] rounded-xl border border-white/10 bg-[#0b0b14]/95 px-3.5 py-3 shadow-2xl shadow-black/30 backdrop-blur-xl">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
        {kind === "date" && label ? formatDate(label, true) : label}
      </p>
      <div className="flex items-center gap-2.5">
        <span
          className="size-2 rounded-full"
          style={{ background: kind === "date" ? CHART_VIOLET : CHART_CYAN }}
        />
        <span className="text-sm text-white/65">
          {kind === "date" ? "Leads discovered" : "Businesses"}
        </span>
        <span className="ml-auto font-mono text-sm font-semibold tabular-nums text-white">
          {formatNumber(Number(payload[0]?.value ?? 0))}
        </span>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  accent,
  loading,
  wideValue = false,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Activity;
  accent: "violet" | "cyan";
  loading: boolean;
  wideValue?: boolean;
}) {
  const isViolet = accent === "violet";

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-card/75 p-5 shadow-[0_12px_36px_-28px_rgba(0,0,0,0.8)] sm:p-6"
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-12 size-36 rounded-full opacity-[0.10] blur-3xl transition-opacity duration-500 group-hover:opacity-[0.18] ${
          isViolet ? "bg-accent-violet" : "bg-accent-cyan"
        }`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
            {label}
          </p>
          {loading ? (
            <Skeleton className="mt-4 h-9 w-28" />
          ) : (
            <p
              className={`mt-3 truncate font-display font-semibold tracking-[-0.045em] text-foreground ${
                wideValue ? "text-xl sm:text-2xl" : "text-3xl sm:text-[2.1rem]"
              }`}
              title={value}
            >
              {value}
            </p>
          )}
          {loading ? (
            <Skeleton className="mt-3 h-3 w-32" />
          ) : (
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{detail}</p>
          )}
        </div>
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${
            isViolet
              ? "border-accent-violet/20 bg-accent-violet/10 text-accent-violet"
              : "border-accent-cyan/20 bg-accent-cyan/10 text-accent-cyan"
          }`}
        >
          <Icon className="size-[18px]" strokeWidth={1.8} />
        </span>
      </div>
    </motion.div>
  );
}

function ChartCard({
  title,
  subtitle,
  icon: Icon,
  accent,
  children,
  className = "",
}: {
  title: string;
  subtitle: string;
  icon: typeof Activity;
  accent: "violet" | "cyan";
  children: ReactNode;
  className?: string;
}) {
  const isViolet = accent === "violet";

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE }}
      className={`relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-card/75 shadow-[0_18px_54px_-36px_rgba(0,0,0,0.9)] ${className}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${
          isViolet ? "via-accent-violet/55" : "via-accent-cyan/55"
        } to-transparent`}
      />
      <div className="flex flex-wrap items-start justify-between gap-3 px-3 pb-3 pt-3 sm:gap-4 sm:px-6 sm:pb-4 sm:pt-5 sm:pt-6">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border ${
              isViolet
                ? "border-accent-violet/20 bg-accent-violet/10 text-accent-violet"
                : "border-accent-cyan/20 bg-accent-cyan/10 text-accent-cyan"
            }`}
          >
            <Icon className="size-4" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold tracking-tight text-foreground sm:text-[17px]">
              {title}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{subtitle}</p>
          </div>
        </div>
      </div>
      <div className="min-h-[220px] flex-1 px-2 pb-3 sm:min-h-[280px] sm:px-5 sm:pb-5 sm:pb-5">{children}</div>
    </motion.section>
  );
}

function ChartLoading() {
  return (
    <div className="flex h-[280px] flex-col justify-end gap-3 px-3 pb-5 pt-4" aria-label="Loading chart">
      <div className="flex h-full items-end gap-3">
        {[35, 55, 42, 70, 48, 82, 61, 93, 68, 76, 58, 88].map((height, index) => (
          <Skeleton key={index} className="flex-1 rounded-t-md rounded-b-sm" style={{ height: `${height}%` }} />
        ))}
      </div>
      <Skeleton className="h-px w-full" />
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center px-5 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.035] text-muted-foreground">
        <Database className="size-5" strokeWidth={1.6} />
      </span>
      <p className="mt-4 text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1.5 max-w-xs text-xs leading-5 text-muted-foreground">{description}</p>
    </div>
  );
}

export default function InsightsPage() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const loadInsights = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/insights", { cache: "no-store", signal });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const json: InsightsData = await res.json();
      setData(json);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      console.error("[InsightsPage] failed to load insights:", err);
      setError("We couldn't load your insights. Check your connection and try again.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadInsights(controller.signal);
    return () => controller.abort();
  }, [loadInsights, reloadKey]);

  const totalLeads = useMemo(
    () => (data?.leadsOverTime ?? []).reduce((total, item) => total + item.count, 0),
    [data],
  );
  const topCategory = data?.categoryBreakdown?.[0];
  const categoriesShown = data?.categoryBreakdown?.length ?? 0;

  const retry = () => setReloadKey((key) => key + 1);

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative min-h-full flex-1 overflow-y-auto bg-background">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[360px] opacity-70"
          style={{
            background:
              "radial-gradient(55% 70% at 0% 0%, color-mix(in oklch, var(--accent-violet) 12%, transparent), transparent 72%), radial-gradient(45% 65% at 100% 0%, color-mix(in oklch, var(--accent-cyan) 8%, transparent), transparent 70%)",
          }}
        />

        <div className="relative mx-auto w-full max-w-[1440px] px-3 pb-5 pt-4 sm:px-6 sm:pb-10 sm:pt-9 lg:px-9 lg:pt-10">
          <motion.header
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="mb-7 flex flex-col justify-between gap-5 border-b border-white/[0.08] pb-6 sm:mb-8 sm:flex-row sm:items-end sm:pb-7"
          >
            <div className="max-w-2xl">
              <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                <span className="size-1.5 rounded-full bg-accent-cyan shadow-[0_0_10px_var(--accent-cyan)]" />
                Workspace <span className="text-white/20">/</span> Analytics
              </div>
              <h1 className="font-display text-3xl font-semibold tracking-[-0.055em] text-foreground sm:text-4xl lg:text-[2.75rem]">
                Insights<span className="text-gradient">.</span>
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-6 text-muted-foreground sm:text-[15px]">
                Understand what you&apos;re discovering, spot your strongest markets, and track lead activity over time.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 text-xs text-muted-foreground">
                <CalendarDays className="size-3.5 text-accent-cyan" />
                Last 30 days
              </span>
              <button
                type="button"
                onClick={retry}
                disabled={loading}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.035] px-3.5 text-xs font-medium text-foreground transition-colors hover:border-accent-violet/30 hover:bg-accent-violet/[0.08] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70"
              >
                <RefreshCw className={`size-3.5 text-accent-violet ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </motion.header>

          {error && !data && (
            <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-destructive/25 bg-destructive/[0.05] p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-destructive">{error}</p>
              <button
                type="button"
                onClick={retry}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-destructive/25 px-3 text-xs font-medium text-foreground transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet/70"
              >
                <RefreshCw className="size-3.5" /> Try again
              </button>
            </div>
          )}

          <section aria-label="Lead overview" className="mb-4 grid grid-cols-2 gap-2 sm:mb-6 sm:gap-3 xl:grid-cols-3 xl:gap-4">
            <StatCard
              label="Leads discovered"
              value={formatNumber(totalLeads)}
              detail="Across the last 30 days"
              icon={TrendingUp}
              accent="violet"
              loading={loading && !data}
            />
            <StatCard
              label="Top category"
              value={topCategory?.category || "—"}
              detail={topCategory ? `${formatNumber(topCategory.count)} businesses in this category` : "Your leading category will appear here"}
              icon={Tag}
              accent="cyan"
              loading={loading && !data}
              wideValue
            />
            <StatCard
              label="Categories shown"
              value={formatNumber(categoriesShown)}
              detail="Most common categories returned"
              icon={Layers3}
              accent="violet"
              loading={loading && !data}
            />
          </section>

          <section aria-label="Analytics charts" className="grid grid-cols-1 items-stretch gap-4 xl:grid-cols-[1.15fr_0.85fr]">
            <ChartCard
              title="Lead discovery"
              subtitle="Daily lead activity over the last 30 days"
              icon={Activity}
              accent="violet"
            >
              {loading && !data ? (
                <ChartLoading />
              ) : data?.leadsOverTime?.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={data.leadsOverTime} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="insights-leads-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={CHART_VIOLET} stopOpacity={0.25} />
                        <stop offset="95%" stopColor={CHART_VIOLET} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 6" opacity={0.65} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(value: string) => formatDate(value)}
                      stroke="var(--muted-foreground)"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={22}
                      dy={10}
                    />
                    <YAxis
                      stroke="var(--muted-foreground)"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                      width={34}
                    />
                    <Tooltip
                      cursor={{ stroke: "rgba(167,139,250,0.25)", strokeDasharray: "4 4" }}
                      content={<ChartTooltip kind="date" />}
                    />
                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Leads discovered"
                      stroke={CHART_VIOLET}
                      strokeWidth={2.5}
                      fill="url(#insights-leads-fill)"
                      activeDot={{ r: 5, fill: CHART_VIOLET, stroke: "#171323", strokeWidth: 3 }}
                      dot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState
                  title="No lead activity yet"
                  description="Run your first business search. Your daily discovery trend will appear here."
                />
              )}
              <div className="mt-1 flex items-center gap-2 border-t border-white/[0.06] px-2 pt-3 text-[11px] text-muted-foreground">
                <span className="size-1.5 rounded-full bg-accent-violet" />
                Leads discovered per day
              </div>
            </ChartCard>

            <ChartCard
              title="Top categories"
              subtitle="Where your saved leads are concentrated"
              icon={BarChart3}
              accent="cyan"
            >
              {loading && !data ? (
                <ChartLoading />
              ) : data?.categoryBreakdown?.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart
                    data={data.categoryBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 2, bottom: 0 }}
                    barCategoryGap={12}
                  >
                    <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 6" opacity={0.65} />
                    <XAxis
                      type="number"
                      stroke="var(--muted-foreground)"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      stroke="var(--muted-foreground)"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      width={108}
                      tickFormatter={(value: string) => value.length > 17 ? `${value.slice(0, 16)}…` : value}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(103,232,249,0.05)" }}
                      content={<ChartTooltip kind="category" />}
                    />
                    <Bar dataKey="count" name="Businesses" fill={CHART_CYAN} radius={[0, 5, 5, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyState
                  title="No categories to compare"
                  description="Once you have saved business leads, the most common categories will show up here."
                />
              )}
              <div className="mt-1 flex items-center gap-2 border-t border-white/[0.06] px-2 pt-3 text-[11px] text-muted-foreground">
                <span className="size-1.5 rounded-full bg-accent-cyan" />
                Businesses by category
              </div>
            </ChartCard>
          </section>

          {error && data && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/[0.04] px-4 py-3">
              <p className="text-xs text-destructive">Refresh failed. Showing the last successfully loaded data.</p>
              <button type="button" onClick={retry} className="text-xs font-medium text-foreground underline-offset-4 hover:underline">
                Retry
              </button>
            </div>
          )}

          <footer className="mt-6 flex flex-col gap-2 border-t border-white/[0.06] pt-4 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-2"><span className="size-1.5 rounded-full bg-accent-cyan" /> Analytics overview</span>
            <span className="inline-flex items-center gap-1.5"><ArrowUpRight className="size-3.5" /> Data reflects your saved lead records</span>
          </footer>
        </div>
      </main>
    </MotionConfig>
  );
}
