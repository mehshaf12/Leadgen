"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, MapPin, Sparkles, Tag, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProgressRing } from "@/components/ui/progress-ring";

export interface ScrapePrefill {
  location: string;
  keyword: string;
  /** Increment this to fire a new prefill even if location/keyword repeat. */
  nonce: number;
}

interface NewScrapeFormProps {
  onComplete: () => void;
  /** Set by AiSearchBar to auto-fill and auto-submit after parsing a query. */
  prefill?: ScrapePrefill | null;
  draft?: { location: string; keyword: string } | null;
  onStatusChange?: (status: ScrapeStatus) => void;
}

export type JobPhase = "idle" | "submitting" | "running" | "completed" | "failed";

export type ScrapeStatus = {
  phase: JobPhase;
  progress: number;
  message: string;
};

const POLL_INTERVAL_MS = 1500;
const MAX_POLL_ATTEMPTS = 40; // ~60s safety ceiling in case something stalls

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
  "Almost done…",
];
const STATUS_MESSAGE_INTERVAL_MS = 5000;

export function NewScrapeForm({ onComplete, prefill, draft, onStatusChange }: NewScrapeFormProps) {
  const reduceMotion = useReducedMotion();
  const [location, setLocation] = useState("");
  const [keyword, setKeyword] = useState("");
  const [phase, setPhase] = useState<JobPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusIndex, setStatusIndex] = useState(0);
  const pollAttempts = useRef(0);
  const lastPrefillNonce = useRef<number | null>(null);
  useEffect(() => {
    if (!draft) return;
    setLocation(draft.location);
    setKeyword(draft.keyword);
    // A homepage demo is a draft, never an instruction to spend credits.
  }, [draft]);

  useEffect(() => {
    if (phase !== "running") return;
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      // This is an estimated visual indicator, not live Apify percent data.
      // It approaches 99% smoothly; only a verified COMPLETED job reaches 100%.
      const estimated = 99 * (1 - Math.exp(-elapsed / (ESTIMATED_DURATION_MS / 3)));
      setProgress(Math.min(99, estimated));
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
        phase === "running" ? STATUS_MESSAGES[statusIndex] :
        phase === "submitting" ? "Starting your search…" :
        phase === "completed" ? `Found ${resultCount ?? 0} new leads.` :
        phase === "failed" ? (error ?? "Scrape failed.") : "",
    });
  }, [phase, progress, statusIndex, resultCount, error, onStatusChange]);

  async function pollJobStatus(jobId: string) {
    pollAttempts.current = 0;

    const poll = async (): Promise<void> => {
      pollAttempts.current += 1;

      try {
        const res = await fetch(`/api/scrape/${jobId}`);
        if (!res.ok) throw new Error(`Status check failed (${res.status})`);
        const job = await res.json();

        if (job.status === "COMPLETED") {
          setPhase("completed");
          setResultCount(job.resultCount);
          onComplete();
          return;
        }

        if (job.status === "FAILED") {
          setPhase("failed");
          setError(job.errorMessage ?? "Scrape job failed");
          return;
        }

        if (pollAttempts.current >= MAX_POLL_ATTEMPTS) {
          setPhase("failed");
          setError("Job is taking longer than expected. Check back later.");
          return;
        }

        setTimeout(poll, POLL_INTERVAL_MS);
      } catch (err) {
        console.error("[NewScrapeForm] polling error:", err);
        setPhase("failed");
        setError("Lost connection while checking job status.");
      }
    };

    await poll();
  }

  async function runScrape(targetLocation: string, targetKeyword: string) {
    setError(null);
    setResultCount(null);

    if (!targetLocation.trim() || !targetKeyword.trim()) {
      setError("Both location and keyword are required.");
      return;
    }

    setPhase("submitting");

    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: targetLocation, keyword: targetKeyword }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        // Quota, rate-limit, and validation responses are expected application
        // states. Show them inline without throwing into the Next.js dev overlay.
        setPhase("failed");
        setError(
          body?.code === "LEAD_LIMIT_REACHED"
            ? "Your available lead allowance is exhausted or already reserved. Check your usage before trying again."
            : typeof body?.error === "string"
              ? body.error
              : `Unable to start scrape (${res.status}).`
        );
        return;
      }

      const { jobId } = await res.json();
      setPhase("running");
      pollJobStatus(jobId);
    } catch (err) {
      console.warn("[NewScrapeForm] unexpected submit failure:", err);
      setPhase("failed");
      setError(err instanceof Error ? err.message : "Failed to start job");
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    runScrape(location, keyword);
  }

  useEffect(() => {
    if (!prefill || prefill.nonce === lastPrefillNonce.current) return;
    lastPrefillNonce.current = prefill.nonce;
    setLocation(prefill.location);
    setKeyword(prefill.keyword);
    runScrape(prefill.location, prefill.keyword);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const isBusy = phase === "submitting" || phase === "running";

  return (
    <form onSubmit={handleSubmit} aria-busy={isBusy}>
      <div className="grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap sm:gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="location" className="text-xs text-muted-foreground">
            Location
          </Label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="location"
              placeholder="e.g. Lahore"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              disabled={isBusy}
              className="h-10 w-full min-w-0 pl-9 text-base sm:w-44 sm:text-sm"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="keyword" className="text-xs text-muted-foreground">
            Keyword / niche
          </Label>
          <div className="relative">
            <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="keyword"
              placeholder="e.g. Dentist"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              disabled={isBusy}
              className="h-10 w-full min-w-0 pl-9 text-base sm:w-44 sm:text-sm"
            />
          </div>
        </div>

        <motion.div whileHover={reduceMotion || isBusy ? undefined : { y: -2, boxShadow: "0 9px 28px rgba(139,92,246,.22)" }} whileTap={reduceMotion || isBusy ? undefined : { scale: .96 }} transition={{ type: "spring", stiffness: 440, damping: 26 }} className="col-span-2 rounded-lg sm:col-span-1">
        <Button type="submit" disabled={isBusy} className="h-10 w-full gap-1.5 sm:w-auto">
          <Sparkles className="size-4" />
          {phase === "submitting" && "Starting…"}
          {phase === "running" && "Scraping…"}
          {(phase === "idle" || phase === "completed" || phase === "failed") &&
            "Run scrape"}
        </Button>
        </motion.div>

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
                progress={progress}
                label="Searching businesses"
                sublabel={`${STATUS_MESSAGES[statusIndex]} · Estimated progress`}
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