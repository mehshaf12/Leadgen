"use client";

import { useEffect, useState } from "react";

interface UsageBarProps {
  used: number;
  limit: number;
  /** Smaller text, for the navbar menu. */
  compact?: boolean;
}

/** Violet-to-cyan progress bar that fills in on mount. Turns red when the limit is reached. */
export function UsageBar({ used, limit, compact = false }: UsageBarProps) {
  const [ready, setReady] = useState(false);

  // Starts empty, then fills, so the bar animates in.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const shown = Math.min(used, limit);
  const ratio = limit > 0 ? shown / limit : 0;
  const reached = used >= limit;
  const left = Math.max(0, limit - used);

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className={`${compact ? "text-[11px]" : "text-sm"} text-muted-foreground`}>
          Leads generated
        </span>
        <span className={`${compact ? "text-xs" : "text-sm"} tabular-nums text-foreground`}>
          <span className="font-semibold">{shown}</span>
          <span className="text-muted-foreground"> / {limit}</span>
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Leads generated"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={shown}
        className={`overflow-hidden rounded-full bg-white/10 ${compact ? "h-1.5" : "h-2"}`}
      >
        <div
          className="h-full w-full origin-left rounded-full transition-transform duration-700 ease-out"
          style={{
            transform: `scaleX(${ready ? ratio : 0})`,
            background: reached ? "var(--destructive)" : "var(--gradient-signature)",
          }}
        />
      </div>

      <p className={`${compact ? "mt-1.5 text-[11px]" : "mt-2 text-xs"} text-muted-foreground`}>
        {reached ? "Limit reached. New searches won't add more leads." : `${left} left`}
      </p>
    </div>
  );
}

/** Placeholder while the numbers load. */
export function UsageBarSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div aria-hidden className="animate-pulse">
      <div className={`mb-2 h-3 w-24 rounded bg-white/10`} />
      <div className={`rounded-full bg-white/10 ${compact ? "h-1.5" : "h-2"}`} />
      <div className="mt-2 h-3 w-12 rounded bg-white/10" />
    </div>
  );
}