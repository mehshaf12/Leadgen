"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  History,
  Loader2,
  MapPin,
  XCircle,
} from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import type { RecentJobDTO } from "@/lib/types";
import { formatRelativeTime } from "@/lib/utils";
import { staggerContainer, staggerItem } from "@/lib/motion";

interface RecentActivityProps {
  jobs: RecentJobDTO[] | null;
}

const STATUS_CONFIG: Record<RecentJobDTO["status"], { icon: typeof Clock; className: string }> = {
  PENDING: { icon: Clock, className: "text-muted-foreground" },
  RUNNING: { icon: Loader2, className: "text-accent-violet animate-spin" },
  COMPLETED: { icon: CheckCircle2, className: "text-success" },
  FAILED: { icon: XCircle, className: "text-destructive" },
};

export function RecentActivity({ jobs }: RecentActivityProps) {
  const [isOpen, setIsOpen] = useState(false);

  const latest = jobs?.[0];

  return (
    <div className="rounded-xl border border-border bg-card/60">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left"
      >
        <History className="size-3.5 text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground">Recent activity</span>
        {latest && !isOpen && (
          <span className="truncate text-xs text-muted-foreground/70">
            · {latest.keyword} in {latest.location}, {formatRelativeTime(latest.createdAt)}
          </span>
        )}
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="ml-auto"
        >
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-border px-3 pb-2">
              {jobs === null && (
                <div className="flex flex-col gap-2 py-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-7 w-full" />
                  ))}
                </div>
              )}

              {jobs !== null && jobs.length === 0 && (
                <p className="py-2 text-xs text-muted-foreground">
                  No scrape jobs yet — run one above to see activity here.
                </p>
              )}

              {jobs !== null && jobs.length > 0 && (
                <motion.ul
                  initial="hidden"
                  animate="show"
                  variants={staggerContainer}
                  className="flex flex-col divide-y divide-border"
                >
                  {jobs.map((job) => {
                    const config = STATUS_CONFIG[job.status];
                    const Icon = config.icon;
                    return (
                      <motion.li
                        key={job.id}
                        variants={staggerItem}
                        className="flex items-center gap-2.5 py-2 text-xs first:pt-2 last:pb-0"
                      >
                        <Icon className={`size-3.5 shrink-0 ${config.className}`} />
                        <div className="flex-1 truncate">
                          <span className="font-medium">{job.keyword}</span>
                          <span className="text-muted-foreground"> in </span>
                          <span className="inline-flex items-center gap-1 align-middle text-muted-foreground">
                            <MapPin className="size-2.5" />
                            {job.location}
                          </span>
                        </div>
                        {job.status === "COMPLETED" && (
                          <span className="shrink-0 text-muted-foreground">
                            {job.resultCount} found
                          </span>
                        )}
                        <span className="shrink-0 text-muted-foreground">
                          {formatRelativeTime(job.createdAt)}
                        </span>
                      </motion.li>
                    );
                  })}
                </motion.ul>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}