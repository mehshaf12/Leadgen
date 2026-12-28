"use client";

import { useMemo } from "react";

import { AnimatedNumber } from "@/components/ui/animated-number";
import { Skeleton } from "@/components/ui/skeleton";
import type { BusinessDTO, StatsResponse } from "@/lib/types";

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
    format: (v: number, _total: number) => v,
    suffix: "",
  },
  {
    key: "withWebsite" as const,
    label: "With website",
    format: (v: number, total: number) => (total > 0 ? Math.round((v / total) * 100) : 0),
    suffix: "%",
  },
  {
    key: "withPhone" as const,
    label: "With phone",
    format: (v: number, total: number) => (total > 0 ? Math.round((v / total) * 100) : 0),
    suffix: "%",
  },
  {
    key: "avgRating" as const,
    label: "Avg. rating",
    format: (v: number, _total: number) => Number(v.toFixed(1)),
    suffix: "",
  },
];

export function StatsOverview({ stats, isLoading, filteredBusinesses, isFiltered }: StatsOverviewProps) {
  const matchingStats = useMemo(() => {
    let withWebsite = 0, withPhone = 0, ratingSum = 0, ratingCount = 0;
    for (const business of filteredBusinesses) {
      if (business.website) withWebsite++;
      if (business.phone?.trim()) withPhone++;
      if (business.rating !== null) { ratingSum += business.rating; ratingCount++; }
    }
    return {
      totalLeads: filteredBusinesses.length,
      withWebsite,
      withPhone,
      avgRating: ratingCount ? ratingSum / ratingCount : 0,
    };
  }, [filteredBusinesses]);

  const currentStats = isFiltered ? matchingStats : stats;
  const cardsReady = isFiltered || !isLoading;

  return (
    <section className="lead-summary" aria-label="Lead summary">
      {isFiltered && <p>Showing totals for loaded matches</p>}
      <dl>
        {CARDS.map(card => {
          const raw = currentStats?.[card.key];
          const missing = raw == null || (!currentStats?.totalLeads && card.key !== "totalLeads");
          const value = !missing && currentStats ? card.format(raw, currentStats.totalLeads) : 0;
          return (
            <div key={card.key}>
              <dt>{isFiltered && card.key === "totalLeads" ? card.filteredLabel : card.label}</dt>
              <dd>
                {!cardsReady ? <Skeleton className="h-6 w-14" /> : missing ? "—" :
                  <><AnimatedNumber value={value} />{card.suffix}</>}
              </dd>
              {card.suffix && !missing && <span aria-hidden="true"><i style={{ width: value + "%" }} /></span>}
            </div>
          );
        })}
      </dl>
    </section>
  );
}
