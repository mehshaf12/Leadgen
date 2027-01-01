"use client";

import { CityOptions } from "@/components/city-options";
import { record } from "@/components/site-analytics";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, MapPin, Sparkles, Tag, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProgressRing } from "@/components/ui/progress-ring";
import { manualSearchError, searchJson } from "@/lib/search-client";

export type ScrapePrefill = {
  location: string;
  keyword: string;
  /** Increment this to fire a new prefill even if location/keyword repeat. */
  nonce: number;
} | { nonce: 0; existingJob: string };

interface NewScrapeFormProps {
  onComplete: () => void;
  /** Set by AiSearchBar to auto-fill and auto-submit after parsing a query. */
  prefill?: ScrapePrefill | null;
  draft?: { location: string; keyword: string } | null;
  onStatusChange?: (status: ScrapeStatus) => void;
  disabled?: boolean;
}

export type JobPhase = "idle" | "submitting" | "running" | "completed" | "failed";

export type ScrapeStatus = {
  phase: JobPhase;
  progress: number;
  message: string;
};

const POLL_INTERVAL_MS = 3000;
const POLL_DEADLINE_MS = 180_000; // Observation only; does not cancel a server job.

// Real Apify runs (actor cold start + crawling + enrichment) typically take
// ~25-35s, not the ~10s the old mock scraper took. This is calibrated to
// that real timing so the ring paces itself across the actual wait instead
// of rushing to 92% early and then sitting motionless for 20+ seconds.
const ESTIMATED_DURATION_MS = 32000;

// Rotates every few seconds while a job is running, so the wait reads as
// "actively working" rather than a single static label sitting still for
// the whole ~30s — the actual cause of the "feels stuck" complaint.
const STATUS_MESSAGES = [
  "Discovering businesses…",
  "Reading ratings & reviews…",
  "Enriching contact details…",
  "Verifying results…",
  "Waiting for the search provider…",
];
const STATUS_MESSAGE_INTERVAL_MS = 5000;

export function NewScrapeForm({ onComplete, prefill, draft, onStatusChange, disabled = false }: NewScrapeFormProps) {
  const reduceMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [choices, setChoices] = useState<string[]>([]);
  const [location, setLocation] = useState("");
  const [keyword, setKeyword] = useState("");
  const [phase, setPhase] = useState<JobPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusIndex, setStatusIndex] = useState(0);
  const activeRun = useRef<AbortController | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    activeRun.current?.abort();
    if (pollTimer.current) clearTimeout(pollTimer.current);
    activeRun.current = null;
  }, []);
  const lastPrefillNonce = useRef<number | null>(null);
  useEffect(() => {
    if (!draft) return;
    setLocation(draft.location);
    setKeyword(draft.keyword);
    // A plain draft or query string must never spend credits.
  }, [draft]);

  useEffect(() => {
    if (phase !== "running") return;
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      // This is an estimated visual indicator, not live Apify percent data.
      // No live provider percentage is available. After the estimate, switch to indeterminate.
      const estimated = 90 * (1 - Math.exp(-elapsed / (ESTIMATED_DURATION_MS / 3)));
      setProgress(elapsed >= ESTIMATED_DURATION_MS ? -1 : Math.min(90, estimated));
    }, 350);
    return () => clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (phase !== "running") {
      setStatusIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setStatusIndex((prev) => Math.min(prev + 1, STATUS_MESSAGES.length - 1));
    }, STATUS_MESSAGE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (phase === "completed") setProgress(100);
    if (phase === "idle" || phase === "submitting") setProgress(0);
  }, [phase]);

  // Expose job progress to the surrounding console. It remains visible
  // even while the manual input controls are collapsed.
  useEffect(() => {
    onStatusChange?.({
      phase,
      progress,
      message:
        phase === "running" ? (progress < 0 ? "Still waiting for the provider. Credits remain reserved." : STATUS_MESSAGES[statusIndex]) :
        phase === "submitting" ? "Starting your search…" :
        phase === "completed" ? `Found ${resultCount ?? 0} new leads.` :
        phase === "failed" ? (error ?? "Scrape failed.") : "",
    });
  }, [phase, progress, statusIndex, resultCount, error, onStatusChange]);

  function pollJobStatus(jobId: string, controller: AbortController) {
    const deadline = Date.now() + POLL_DEADLINE_MS;
    let failures = 0;
    const current = () => activeRun.current === controller && !controller.signal.aborted;
    const finish = (phase: "completed" | "failed", message?: string, count?: number) => {
      if (!current()) return;
      activeRun.current = null;
      setPhase(phase);
      if (message) setError(message);
      if (phase === "completed") { setResultCount(count ?? 0); record("search_completed"); onComplete(); }
    };
    const unknown = () => finish("failed", "Search may still be running. Check Recent activity before starting another search.");
    const poll = async (): Promise<void> => {
      if (!current()) return;
      if (Date.now() >= deadline) { unknown(); return; }
      try {
        const { response, body: job } = await searchJson(`/api/scrape/${encodeURIComponent(jobId)}`, { cache: "no-store" }, Math.min(15_000, Math.max(1, deadline - Date.now())), controller.signal);
        if (!current()) return;
        if (!response.ok || !job || !["PENDING", "RUNNING", "COMPLETED", "FAILED"].includes(job.status)) {
          if ([401, 403, 404].includes(response.status)) { unknown(); return; }
          throw new Error("Status unavailable");
        }
        if (typeof job.location === "string") setLocation(job.location);
        if (typeof job.keyword === "string") setKeyword(job.keyword);
        failures = 0;
        if (job.status === "COMPLETED") { finish("completed", undefined, job.resultCount); return; }
        if (job.status === "FAILED") { finish("failed", job.errorMessage ?? "Search failed. Try again."); return; }
      } catch {
        if (!current()) return;
        if (++failures >= 3) { unknown(); return; }
      }
      if (Date.now() >= deadline) { unknown(); return; }
      pollTimer.current = setTimeout(() => void poll(), POLL_INTERVAL_MS);
    };
    void poll();
  }

  async function runScrape(targetLocation: string, targetKeyword: string, manual = false) {
    if (activeRun.current) return;
    setError(null);
    setResultCount(null);
    setQuery("");
    setChoices([]);
    const validation = manualSearchError(targetLocation, targetKeyword);
    if (validation) {
      setPhase("failed");
      setError(validation);
      return;
    }
    const controller = new AbortController();
    activeRun.current = controller;
    setPhase("submitting");
    try {
      const { response: res, body } = await searchJson("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: targetLocation.trim(), keyword: targetKeyword.trim(), manual: manual || undefined }),
      }, 45_000, controller.signal);
      if (activeRun.current !== controller || controller.signal.aborted) return;
      if (!res.ok) {
        activeRun.current = null;
        setPhase("failed");
        if (Array.isArray(body?.options)) setChoices(body.options);
        setError(
          body?.code === "LEAD_LIMIT_REACHED"
            ? "Your available lead allowance is exhausted or already reserved. Check your usage before trying again."
            : typeof body?.error === "string" ? body.error : `Unable to start search (${res.status}).`
        );
        return;
      }
      if (typeof body?.jobId !== "string" || !body.jobId) throw new Error("Missing job identifier");
      setPhase("running");
      pollJobStatus(body.jobId, controller);
    } catch {
      if (activeRun.current !== controller || controller.signal.aborted) return;
      activeRun.current = null;
      setPhase("failed");
      // A timed-out POST may have created a paid job. Never auto-resubmit it.
      setError("Couldn't confirm the search started. Check Recent activity before trying again.");
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!disabled) void runScrape(location, keyword, true);
  }

  useEffect(() => {
    if (!prefill || !("existingJob" in prefill) || activeRun.current) return;
    const controller = new AbortController();
    activeRun.current = controller;
    setPhase("running");
    pollJobStatus(prefill.existingJob, controller);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  useEffect(() => {
    if (!prefill || "existingJob" in prefill || prefill.nonce === lastPrefillNonce.current) return;
    lastPrefillNonce.current = prefill.nonce;
    setLocation(prefill.location);
    setKeyword(prefill.keyword);
    void runScrape(prefill.location, prefill.keyword);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const isBusy = phase === "submitting" || phase === "running";
  const validation = manualSearchError(location, keyword);
  const cannotSubmit = isBusy || disabled || Boolean(validation);

  return (
    <form onSubmit={handleSubmit} aria-busy={isBusy}>
      <div className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap sm:gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="location" className="text-xs text-muted-foreground">
            City or area
          </Label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="location"
              placeholder="e.g. Islamabad"
              value={location}
              autoComplete="off"
              onKeyDown={e => { if (e.key === "Escape") setQuery(""); }}
              onChange={e => {
                setLocation(e.target.value); setQuery(e.target.value); setChoices([]);
                if (phase === "failed") { setError(null); setPhase("idle"); }
              }}
              maxLength={120}
              required
              disabled={isBusy || disabled}
              className="h-10 w-full min-w-0 pl-9 text-base sm:w-44 sm:text-sm"
            />
          </div>
          {!isBusy && !disabled && <CityOptions query={query} options={choices} pick={city => {
            setLocation(city); setChoices([]); setQuery(""); setError(null); setPhase("idle");
          }} />}
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="keyword" className="text-xs text-muted-foreground">
            Business type
          </Label>
          <div className="relative">
            <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="keyword"
              placeholder="e.g. Restaurant"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              maxLength={120}
              required
              disabled={isBusy || disabled}
              className="h-10 w-full min-w-0 pl-9 text-base sm:w-44 sm:text-sm"
            />
          </div>
        </div>

        <motion.div whileHover={reduceMotion || cannotSubmit ? undefined : { y: -2, boxShadow: "0 9px 28px rgba(181,212,255,.22)" }} whileTap={reduceMotion || cannotSubmit ? undefined : { scale: .96 }} transition={{ type: "spring", stiffness: 440, damping: 26 }} className="col-span-2 rounded-lg sm:col-span-1">
        <Button type="submit" disabled={cannotSubmit} aria-describedby={validation ? "manual-search-hint" : undefined} className="h-10 w-full gap-1.5 sm:w-auto">
          <Sparkles className="size-4" />
          {phase === "submitting" && "Starting…"}
          {phase === "running" && "Finding leads…"}
          {(phase === "idle" || phase === "completed" || phase === "failed") &&
            "Find leads"}
        </Button>
        </motion.div>

        {validation && !isBusy && (
          <p id="manual-search-hint" className="col-span-2 w-full text-xs text-muted-foreground sm:col-span-full">{validation}</p>
        )}
        <AnimatePresence mode="wait">
          {phase === "running" && (
            <motion.div
              key="running"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="col-span-2 w-full min-w-0 rounded-xl border border-accent-violet/15 bg-accent-violet/[.035] p-3 sm:col-span-full"
            >
              <ProgressRing
                progress={progress < 0 ? undefined : progress}
                label="Searching businesses"
                sublabel={progress < 0 ? "Still waiting for the provider. Credits remain reserved." : `${STATUS_MESSAGES[statusIndex]} · Estimated progress`}
              />
            </motion.div>
          )}

          {phase === "completed" && resultCount !== null && (
            <motion.span
              key="completed"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1.5 text-xs text-success"
            >
              <CheckCircle2 className="size-4" />
              Found {resultCount} new leads.
            </motion.span>
          )}

          {phase === "failed" && error && (
            <motion.span
              key="failed"
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1.5 text-xs text-destructive"
            >
              <XCircle className="size-4" />
              {error}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </form>
  );
}