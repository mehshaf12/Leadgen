"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Lock, Sparkles, ChevronDown, CheckCircle2, AlertCircle } from "lucide-react";

import { AiSearchBar } from "./ai-search-bar";
import { NewScrapeForm, type ScrapePrefill, type ScrapeStatus } from "./new-scrape-form";
import { RecentActivity } from "./recent-activity";
import type { RecentJobDTO } from "@/lib/types";
import { searchJson } from "@/lib/search-client";

interface ScrapeConsoleProps {
  onComplete: () => void;
  onActivityChange: () => void;
  refreshToken: number;
  recentJobs: RecentJobDTO[] | null;
}

type Usage = { used: number; limit: number; remaining: number; reached: boolean };

/**
 * Everything related to "find new leads" lives in one visually cohesive
 * card: the AI search bar as the clear primary action, manual location/
 * keyword entry as a smaller secondary row beneath it (kept always
 * visible, not collapsed — a collapsed version risked hiding an
 * AI-triggered scrape's progress ring when the section was closed),
 * and recent activity as a slim collapsible strip rather than a large
 * fixed block.
 *
 * It also reads the account's lead allowance. When the limit is reached the
 * search forms are locked and a banner explains why; the server enforces the
 * limit too, so this is only the friendly side of it.
 */
export function ScrapeConsole({ onComplete, onActivityChange, refreshToken, recentJobs }: ScrapeConsoleProps) {
  const [prefill, setPrefill] = useState<ScrapePrefill | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [usageError, setUsageError] = useState(false);
  const [usageLoading, setUsageLoading] = useState(true);
  const [usageRevision, setUsageRevision] = useState(0);
  const [aiPending, setAiPending] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [draft, setDraft] = useState<{ location: string; keyword: string } | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let location = params.get("location") ?? "";
    let keyword = params.get("keyword") ?? "";
    try {
      const saved = sessionStorage.getItem("leadgen:search-draft");
      sessionStorage.removeItem("leadgen:search-draft");
      if (!location && !keyword && saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.location === "string" && typeof parsed?.keyword === "string") {
          location = parsed.location; keyword = parsed.keyword;
        }
      }
    } catch { /* Ignore unavailable or invalid draft storage. */ }
    location = location.trim().slice(0, 120); keyword = keyword.trim().slice(0, 120);
    if (location && keyword) {
      setDraft({ location, keyword }); setManualOpen(true);
      // Consume only the draft parameters so refreshing doesn't overwrite edits.
      params.delete("location"); params.delete("keyword");
      const query = params.toString();
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
    }
  }, []);
  const [scrapeStatus, setScrapeStatus] = useState<ScrapeStatus>({ phase: "idle", progress: 0, message: "" });
  const handleStatusChange = useCallback((next: ScrapeStatus) => {
    setScrapeStatus(next);
  }, []);
  const reduceMotion = useReducedMotion();

  const refreshUsage = useCallback(() => setUsageRevision(value => value + 1), []);
  useEffect(() => {
    window.addEventListener("leadgen:usage-changed", refreshUsage);
    window.addEventListener("focus", refreshUsage);
    const onVisible = () => { if (document.visibilityState === "visible") refreshUsage(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("leadgen:usage-changed", refreshUsage);
      window.removeEventListener("focus", refreshUsage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshUsage]);

  // Refresh after a job starts/reserves leads, fails/releases them, or completes.
  // Progress ticks do not trigger requests.
  const phase = scrapeStatus.phase;
  useEffect(() => {
    if (phase === "running" || phase === "failed") onActivityChange();
  }, [phase, onActivityChange]);
  useEffect(() => {
    if (phase === "submitting") return;
    const controller = new AbortController();
    setUsageError(false);
    setUsageLoading(true);
    void searchJson("/api/usage", { cache: "no-store" }, 20_000, controller.signal)
      .then(({ response, body }) => {
        if (controller.signal.aborted) return;
        if (!response.ok || !body || !Number.isFinite(body.remaining) || !Number.isFinite(body.used) || !Number.isFinite(body.limit) || typeof body.reached !== "boolean") throw new Error("Usage unavailable");
        setUsage(body);
      })
      .catch(() => { if (!controller.signal.aborted) setUsageError(true); })
      .finally(() => { if (!controller.signal.aborted) setUsageLoading(false); });
    return () => controller.abort();
  }, [refreshToken, usageRevision, phase]);

  const reached = !usageError && (usage?.reached ?? false);
  const searchBusy = phase === "submitting" || phase === "running";

  return (
    <div className="relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-accent-violet/15 bg-card/60 p-3 shadow-[0_12px_50px_rgba(0,0,0,.16)] backdrop-blur-xl sm:p-4">
      {reached && usage && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3"
        >
          <Lock className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div>
            <p className="text-sm font-medium text-foreground">
              You&apos;ve used all {usage.limit} leads on your account.
            </p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
              LeadGen is a student portfolio project, so each account has a fixed lead allowance.{" "}
              <Link
                href="/dashboard/account"
                className="underline underline-offset-4 hover:text-foreground"
              >
                See your usage
              </Link>
            </p>
          </div>
        </div>
      )}

      <div className="relative space-y-1.5 text-xs" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-foreground">Leads usage</span>
          {usage ? <span className="font-medium tabular-nums text-foreground">{usage.used} / {usage.limit}</span> : <span className="text-muted-foreground">{usageError ? "Usage unavailable" : "Checking usage…"}</span>}
        </div>
        {usage && <>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Leads usage (includes reserved leads)" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usage.limit > 0 ? Math.min(100, Math.max(0, Math.round(usage.used / usage.limit * 100))) : 100} aria-valuetext={`${usage.used} of ${usage.limit} used or reserved`}>
            <div className="h-full rounded-full transition-[width] motion-reduce:transition-none" style={{ width: `${usage.limit > 0 ? Math.min(100, Math.max(0, usage.used / usage.limit * 100)) : 100}%`, background: usage.reached ? "var(--destructive)" : usage.limit > 0 && usage.used / usage.limit >= .8 ? "#e3b36c" : "var(--gradient-signature)" }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
            <span>{usage.remaining} leads left{usageError ? " (last checked)" : ""}</span>
            {usageLoading && !usageError && <span>Refreshing…</span>}
          </div>
        </>}
        {usageError && <button type="button" onClick={refreshUsage} className="text-muted-foreground underline underline-offset-2">Usage unavailable · Retry</button>}
      </div>

      <div className="pointer-events-none absolute -right-16 -top-24 size-48 rounded-full bg-accent-violet/10 blur-[70px]" aria-hidden="true" />
      {/* Disable search inputs, not the job status or the manual-search toggle. */}
      <div className="flex flex-col gap-3">
        <AiSearchBar onParsed={setPrefill} disabled={searchBusy || reached} onPendingChange={setAiPending} />

        <motion.button
          type="button"
          onClick={() => setManualOpen((value) => !value)}
          aria-expanded={manualOpen}
          aria-controls="leadgen-manual-search"
          whileHover={reduceMotion ? undefined : { x: 3 }}
          whileTap={reduceMotion ? undefined : { scale: .96 }}
          className="flex w-fit items-center gap-1.5 self-start rounded-lg px-1 py-1 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:text-accent-violet focus-visible:ring-2 focus-visible:ring-accent-violet"
        >
          <motion.span animate={{ rotate: manualOpen ?  180 : 0 }} transition={{ type: "spring", stiffness: 380, damping: 25 }}><ChevronDown className="size-3.5" /></motion.span>
          {manualOpen ?  "Hide manual search" : "Search with location & keyword"}
        </motion.button>
        {/* Keep manual progress visible for AI-triggered scrapes, even when collapsed manually. */}
        <motion.div
              id="leadgen-manual-search"
              inert={!manualOpen}
              aria-hidden={!manualOpen}
              initial={false}
              animate={{ opacity: manualOpen ? 1 : 0, height: manualOpen ? "auto" : 0, y: manualOpen ? 0 : -8 }}
              transition={reduceMotion ? { duration: 0 } : { height: { type: "spring", stiffness: 260, damping: 28 }, opacity: { duration: .18 }, y: { type: "spring", stiffness: 310, damping: 26 } }}
              className="overflow-hidden"
            >
              <div className="border-t border-border/70 pt-3">
                <NewScrapeForm onComplete={onComplete} prefill={prefill} draft={draft} onStatusChange={handleStatusChange} disabled={aiPending || reached} />
              </div>
        </motion.div>
      </div>

      {/* Status is independent of manual controls, so AI-triggered jobs remain
          visible when the user collapses the location/keyword form. */}
      {scrapeStatus.phase !== "idle" && <motion.div
        initial={false}
        animate={{ height: !manualOpen ? "auto" : 0, opacity: !manualOpen ? 1 : 0 }}
        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 29 }}
        className="overflow-hidden"
        aria-live="polite"
      >
        <div className="rounded-xl border border-accent-violet/20 bg-accent-violet/[.045] p-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
              {scrapeStatus.phase === "completed" ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : scrapeStatus.phase === "failed" ? <AlertCircle className="size-4 shrink-0 text-destructive" /> : <Sparkles className="size-4 shrink-0 text-accent-violet" />}
              <span className="min-w-0 break-words">{scrapeStatus.message}</span>
            </span>
            {scrapeStatus.phase === "running" && scrapeStatus.progress >= 0 && <span className="shrink-0 font-mono tabular-nums text-accent-violet">{Math.round(scrapeStatus.progress)}%</span>}
          </div>
          {(scrapeStatus.phase === "running" || scrapeStatus.phase === "submitting") && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Estimated search progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={scrapeStatus.progress < 0 ? undefined : Math.round(scrapeStatus.progress)}>
              <motion.div className="h-full rounded-full bg-gradient-to-r from-accent-violet to-accent-cyan" animate={scrapeStatus.progress < 0 ? { width: "35%", x: reduceMotion ? "0%" : ["0%", "185%", "0%"] } : { width: `${scrapeStatus.phase === "submitting" ? 2 : scrapeStatus.progress}%`, x: "0%" }} transition={reduceMotion ? { duration: 0 } : scrapeStatus.progress < 0 ? { duration: 2, repeat: Infinity, ease: "linear" } : { duration: 0.45, ease: "easeOut" }} />
            </div>
          )}
        </div>
      </motion.div>}

      <RecentActivity jobs={recentJobs} />
    </div>
  );
}