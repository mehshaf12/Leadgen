// Opt-in, local diagnostics only. Never pass user data, credentials or errors.
import { performance } from "node:perf_hooks";

type Operation = "chat" | "parse_query" | "scrape_worker";
type Stage = "auth" | "validation" | "rate_limits" | "conversation_lease" | "gemini" | "intent" | "tool" | "persist" | "usage" | "job_start" | "reserve" | "actor_start" | "actor_poll" | "actor_call" | "dataset_read" | "format" | "db_commit";
type Count = "requested" | "reserved" | "fetched" | "inserted";
type Outcome = "success" | "failed" | "not_completed" | "ambiguous_start";
const rounded = (n: number) => Math.round(n * 10) / 10;

export function performanceTrace(operation: Operation) {
  const enabled = process.env.LEADGEN_PERF === "1";
  const start = enabled ? performance.now() : 0;
  let previous = start;
  let finished = false;
  const stages: Partial<Record<Stage, number>> = {};
  const counts: Partial<Record<Count, number>> = {};
  let geminiCalls = 0;
  function mark(stage: Stage) {
    if (!enabled || finished) return;
    const now = performance.now();
    stages[stage] = rounded((stages[stage] ?? 0) + now - previous);
    previous = now;
  }
  return {
    mark,
    async measure<T>(stage: Stage, work: () => PromiseLike<T> | T): Promise<T> {
      if (!enabled) return await work();
      const begin = performance.now();
      if (stage === "gemini") geminiCalls++;
      try { return await work(); }
      finally {
        const now = performance.now();
        stages[stage] = rounded((stages[stage] ?? 0) + now - begin);
        // Prevent a later checkpoint from counting this interval again.
        previous = now;
      }
    },
    count(name: Count, value: number) {
      if (enabled && Number.isSafeInteger(value) && value >= 0) counts[name] = value;
    },
    finish(outcome: Outcome) {
      if (!enabled || finished) return;
      finished = true;
      try {
        console.info("[leadgen-perf] " + JSON.stringify({ version: 1, operation, outcome,
          totalMs: rounded(performance.now() - start), stages, counts, geminiCalls }));
      } catch { /* Diagnostics must not replace the application's response. */ }
    },
  };
}
export type PerformanceTrace = ReturnType<typeof performanceTrace>;
