"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Building2, Globe, Mail, Star } from "lucide-react";

import { AnimatedNumber } from "@/components/ui/animated-number";
import { Skeleton } from "@/components/ui/skeleton";
import type { BusinessDTO, StatsResponse } from "@/lib/types";
import { staggerContainer, staggerItem } from "@/lib/motion";

interface StatsOverviewProps {
  stats: StatsResponse | null;
  isLoading: boolean;
  filteredBusinesses: BusinessDTO[];
  isFiltered: boolean;
}

const CARDS = [
  {
    key: "totalLeads" as const,
    label: "Total leads",
    filteredLabel: "Matching leads",
    icon: Building2,
    format: (v: number, _total: number) => v,
    suffix: "",
  },
  {
    key: "withWebsite" as const,
    label: "With website",
    icon: Globe,
    format: (v: number, total: number) => (total > 0 ? Math.round((v / total) * 100) : 0),
    suffix: "%",
  },
  {
    key: "withEmail" as const,
    label: "With email",
    icon: Mail,
    format: (v: number, total: number) => (total > 0 ? Math.round((v / total) * 100) : 0),
    suffix: "%",
  },
  {
    key: "avgRating" as const,
    label: "Avg. rating",
    icon: Star,
    format: (v: number, _total: number) => Number(v.toFixed(1)),
    suffix: "",
  },
];

export function StatsOverview({ stats, isLoading, filteredBusinesses, isFiltered }: StatsOverviewProps) {
  const reduceMotion = useReducedMotion();
  const matchingStats = useMemo(() => {
    let withWebsite = 0, withEmail = 0, ratingSum = 0, ratingCount = 0;
    for (const business of filteredBusinesses) {
      if (business.website) withWebsite++;
      if (business.email) withEmail++;
      if (business.rating !== null) { ratingSum += business.rating; ratingCount++; }
    }
    return {
      totalLeads: filteredBusinesses.length,
      withWebsite,
      withEmail,
      avgRating: ratingCount ? ratingSum / ratingCount : 0,
    };
  }, [filteredBusinesses]);

  const currentStats = isFiltered ? matchingStats : stats;
  const cardsReady = isFiltered || !isLoading;

  return (
    <div className="space-y-2">
      {isFiltered && (
        <p className="px-0.5 text-[10px] text-muted-foreground">
          Summary reflects matching leads currently loaded in the list.
        </p>
      )}
      <motion.div
        initial="hidden"
        animate="show"
        variants={staggerContainer}
        className="grid grid-cols-2 gap-2 min-[390px]:grid-cols-4 sm:gap-3"
      >
        {CARDS.map((card) => {
          const Icon = card.icon;
          const rawValue = currentStats ? currentStats[card.key] : 0;
          const value = currentStats ? card.format(rawValue, currentStats.totalLeads) : 0;

          return (
            <motion.div
              key={card.key}
              variants={staggerItem}
              whileHover={reduceMotion ? undefined : { y: -4, scale: 1.015, boxShadow: "0 12px 35px rgba(139,92,246,.10)" }}
              whileTap={reduceMotion ? undefined : { scale: .985 }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
              className="group relative flex min-w-0 flex-col justify-center gap-1.5 overflow-hidden rounded-xl border border-border/80 bg-card/80 p-2.5 transition-colors hover:border-accent-violet/35 sm:flex-row sm:justify-start sm:gap-3 sm:p-3"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 -top-4 size-16 rounded-full opacity-15 blur-2xl"
                style={{ background: "var(--gradient-signature)" }}
              />
              <div className="relative hidden size-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-300 group-hover:rotate-12 sm:flex sm:size-9" style={{ background: "var(--gradient-signature)" }}>
                <Icon className="size-4 text-white" />
              </div>
              <div className="relative flex min-w-0 flex-col">
                <span className="truncate text-[9px] text-muted-foreground min-[390px]:text-[10px] sm:text-[11px]">
                  {isFiltered && card.key === "totalLeads" ? card.filteredLabel : card.label}
                </span>
                {!cardsReady ? (
                  <Skeleton className="mt-1 h-5 w-12" />
                ) : (
                  <div className="font-display text-lg font-semibold leading-tight tabular-nums sm:text-xl">
                    <AnimatedNumber value={value} />
                    <span className="text-gradient">{card.suffix}</span>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
