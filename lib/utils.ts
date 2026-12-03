import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import type { FilterState } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Formats an ISO date string as a short relative time, e.g. "2m ago", "3h ago". */
export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

/**
 * Builds the query string for /api/businesses (and its CSV export twin)
 * from the current filter state. Shared by useBusinesses and the export
 * button so the two can never drift out of sync with each other.
 */
export function buildBusinessQuery(
  filters: FilterState,
  cursor?: string | null
): string {
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", cursor);
  if (filters.city?.trim()) params.set("city", filters.city.trim());
  if (filters.minRating > 0) params.set("minRating", String(filters.minRating));
  if (filters.niches.length > 0) params.set("niches", filters.niches.join(","));
  if (filters.hasWebsite) params.set("hasWebsite", "true");
  if (filters.hasEmail) params.set("hasEmail", "true");
  if (filters.withoutWebsite) params.set("withoutWebsite", "true");
  if (filters.withoutEmail) params.set("withoutEmail", "true");
  if (filters.hasPhone) params.set("hasPhone", "true");
  if (filters.withoutPhone) params.set("withoutPhone", "true");
  return params.toString();
}