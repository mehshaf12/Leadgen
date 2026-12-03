"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Lock, Sparkles, ChevronDown, CheckCircle2, AlertCircle } from "lucide-react";

import { AiSearchBar } from "./ai-search-bar";
import { NewScrapeForm, type ScrapePrefill, type ScrapeStatus } from "./new-scrape-form";
import { RecentActivity } from "./recent-activity";
import type { RecentJobDTO } from "@/lib/types";

interface ScrapeConsoleProps {
  onComplete: () => void;
  refreshToken: number;
  recentJobs: RecentJobDTO[] | null;
}

type Usage = { used: number; limit: number; remaining: number; reached: boolean };

/** Show the "N leads left" hint once an account is down to this many. */
const LOW_LEADS_AT = 10;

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
export function ScrapeConsole({ onComplete, refreshToken, recentJobs }: ScrapeConsoleProps) {
  const [prefill, setPrefill] = useState<ScrapePrefill | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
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

  // Load on mount, and again whenever a search finishes (refreshToken changes).
  useEffect(() => {
    let cancelled = false;
    fetch("/api/usage", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) setUsage(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [refreshToken]);

  const reached = usage?.reached ?? false;
  const low = usage && !usage.reached && usage.remaining <= LOW_LEADS_AT;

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

      {low && usage && (
        <p className="text-xs text-accent-violet">
          {usage.remaining} {usage.remaining === 1 ? "lead" : "leads"} left on your account
        </p>
      )}

      <div className="pointer-events-none absolute -right-16 -top-24 size-48 rounded-full bg-accent-violet/10 blur-[70px]" aria-hidden="true" />
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground"><Sparkles className="size-3.5 text-accent-violet" /> Smart discovery</div>
        <span className="text-[10px] text-muted-foreground">AI-powered or manual</span>
      </div>
      {/* `inert` makes everything inside unclickable and unfocusable while the limit is reached. */}
      <div
        inert={reached}
        aria-disabled={reached}
        className={`flex flex-col gap-3 transition-opacity duration-300 ${
          reached ? "opacity-50" : ""
        }`}
      >
        <AiSearchBar onParsed={setPrefill} />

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
                <NewScrapeForm onComplete={onComplete} prefill={prefill} draft={draft} onStatusChange={handleStatusChange} />
              </div>
        </motion.div>
      </div>

      {/* Status is independent of manual controls, so AI-triggered jobs remain
          visible when the user collapses the location/keyword form. */}
      <motion.div
        initial={false}
        animate={{ height: !manualOpen && scrapeStatus.phase !== "idle" ? "auto" : 0, opacity: !manualOpen && scrapeStatus.phase !== "idle" ? 1 : 0 }}
        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 29 }}
        className="overflow-hidden"
        aria-live="polite"
      >
        <div className="rounded-xl border border-accent-violet/20 bg-accent-violet/[.045] p-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
              {scrapeStatus.phase === "completed" ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : scrapeStatus.phase === "failed" ? <AlertCircle className="size-4 shrink-0 text-destructive" /> : <Sparkles className="size-4 shrink-0 text-accent-violet" />}
              <span className="truncate">{scrapeStatus.message || "Working on your search…"}</span>
            </span>
            {scrapeStatus.phase === "running" && <span className="shrink-0 font-mono tabular-nums text-accent-violet">{Math.round(scrapeStatus.progress)}%</span>}
          </div>
          {(scrapeStatus.phase === "running" || scrapeStatus.phase === "submitting") && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Estimated search progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(scrapeStatus.progress)}>
              <motion.div className="h-full rounded-full bg-gradient-to-r from-accent-violet to-accent-cyan" animate={{ width: `${scrapeStatus.phase === "submitting" ? 2 : scrapeStatus.progress}%` }} transition={reduceMotion ? { duration: 0 } : { duration: 0.45, ease: "easeOut" }} />
            </div>
          )}
        </div>
      </motion.div>

      <RecentActivity jobs={recentJobs} />
    </div>
  );
}