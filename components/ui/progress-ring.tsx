
"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ProgressRingProps {
  /** 0–100. Omit for indeterminate progress. */
  progress?: number;
  size?: number; // Kept for compatibility with existing usages
  strokeWidth?: number; // Kept for compatibility
  label?: string;
  sublabel?: string;
  className?: string;
}

export function ProgressRing({
  progress,
  label,
  sublabel,
  className,
}: ProgressRingProps) {
  const reduceMotion = useReducedMotion();
  const indeterminate = progress === undefined;
  const value = Math.min(100, Math.max(0, progress ?? 0));

  return (
    <div
      className={cn("w-full min-w-0 space-y-3", className)}
      role="group"
    >
      {/* Status row */}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            {!reduceMotion && (
              <motion.span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: "var(--accent-cyan)" }}
                animate={{ opacity: [0.45, 1, 0.45] }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            )}

            <span className="truncate text-sm font-medium tracking-tight text-foreground">
              {label ?? (indeterminate ? "Processing your request" : "Progress")}
            </span>
          </div>

          {sublabel && (
            <p className="truncate pl-3.5 text-xs text-muted-foreground">
              {sublabel}
            </p>
          )}
        </div>

        <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-foreground">
          {indeterminate ? (
            <span className="text-muted-foreground">Working</span>
          ) : (
            `${Math.round(value)}%`
          )}
        </span>
      </div>

      {/* Premium progress track */}
      <div
        className="relative h-2 w-full overflow-hidden rounded-full"
        style={{
          background:
            "color-mix(in srgb, var(--border) 75%, transparent)",
        }}
        role="progressbar"
        aria-label={label ?? "Operation progress"}
        aria-valuemin={indeterminate ? undefined : 0}
        aria-valuemax={indeterminate ? undefined : 100}
        aria-valuenow={indeterminate ? undefined : value}
        aria-valuetext={
          indeterminate
            ? "Processing"
            : `${Math.round(value)}% complete`
        }
      >
        {indeterminate ? (
          /* Unknown duration: a continuous, elegant light sweep */
          <motion.div
            className="absolute inset-y-0 left-0 w-[38%] rounded-full"
            style={{
              background:
                "linear-gradient(90deg, var(--accent-violet), var(--accent-cyan), var(--accent-violet))",
              backgroundSize: "200% 100%",
            }}
            initial={{ x: "-110%" }}
            animate={reduceMotion ? { x: "0%" } : { x: ["-110%", "280%"] }}
            transition={{
              duration: 1.65,
              repeat: Infinity,
              ease: "easeInOut",
              repeatDelay: 0.08,
            }}
          >
            {!reduceMotion && (
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, rgba(255,255,255,0.65), transparent)",
                }}
              />
            )}
          </motion.div>
        ) : (
          /* Real progress: smooth growth with a traveling highlight */
          <motion.div
            className="relative h-full overflow-hidden rounded-full"
            style={{
              background:
                "linear-gradient(90deg, var(--accent-violet), var(--accent-cyan))",
            }}
            initial={reduceMotion ? false : { width: "0%" }}
            animate={{ width: `${value}%` }}
            transition={{
              duration: reduceMotion ? 0 : 0.7,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {!reduceMotion && value > 2 && value < 100 && (
              <motion.div
                className="absolute inset-y-0 w-16"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, rgba(255,255,255,0.48), transparent)",
                }}
                animate={{ x: [-64, 320] }}
                transition={{
                  duration: 1.8,
                  repeat: Infinity,
                  ease: "linear",
                }}
              />
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
