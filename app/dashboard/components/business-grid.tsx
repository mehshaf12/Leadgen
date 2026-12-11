"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Loader2,
  Mail,
  MapPin,
  Search,
  Star,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { LeadImage } from "@/components/ui/lead-image";
import { FavoriteButton } from "@/components/ui/favorite-button";
import { Checkbox } from "@/components/ui/checkbox";
import type { BusinessDTO } from "@/lib/types";
import { statusVariant } from "./business-table";
import { LeadPhone } from "./lead-phone";
import { LeadWebsite } from "./lead-website";
import { LeadCopy } from "./lead-copy";

interface BusinessGridProps {
  data: BusinessDTO[];
  isLoading: boolean;
  isInitialLoad: boolean;
  error: string | null;
  onRowClick: (business: BusinessDTO) => void;
  sentinelRef: React.Ref<HTMLDivElement>;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onFavoriteChange?: (
    businessId: string,
    isFavorited: boolean
  ) => void;
}

export function BusinessGrid({
  data: rawData,
  isLoading,
  isInitialLoad,
  error,
  onRowClick,
  sentinelRef,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
  onFavoriteChange,
}: BusinessGridProps) {
  const reduced = useReducedMotion();

  const data = useMemo(
    () =>
      Array.from(
        new Map(
          rawData.map((business) => [business.id, business])
        ).values()
      ),
    [rawData]
  );

  return (
    <div className="min-h-0 w-full min-w-0 flex-1 overflow-auto p-2 sm:p-3">
      {isInitialLoad && (
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={`card-skeleton-${i}`}
              aria-hidden="true"
              className="flex overflow-hidden rounded-xl border border-border bg-card sm:flex-col"
            >
              <div className="skeleton-shimmer min-h-24 w-[72px] shrink-0 min-[390px]:w-[96px] sm:h-22 sm:min-h-0 sm:w-full" />

              <div className="flex flex-1 flex-col gap-1.5 p-2.5 sm:p-3">
                <div className="skeleton-shimmer h-3 w-1/2 rounded" />
                <div className="skeleton-shimmer h-4 w-3/4 rounded" />
                <div className="skeleton-shimmer h-3 w-2/3 rounded" />

                <div className="mt-0.5 space-y-2 rounded-lg border border-white/5 p-2">
                  <div className="skeleton-shimmer h-3 w-3/4 rounded" />
                  <div className="skeleton-shimmer h-3 w-2/3 rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!isInitialLoad && data.length > 0 && (
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {data.map((business, index) => {
            const isSelected =
              selectedIds?.has(business.id) ?? false;

            return (
              <motion.div
                key={business.id}
                role="button"
                tabIndex={0}
                aria-pressed={
                  selectionMode ? isSelected : undefined
                }
                onClick={() =>
                  selectionMode
                    ? onToggleSelect?.(business.id)
                    : onRowClick(business)
                }
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget)
                    return;

                  if (
                    event.key === "Enter" ||
                    event.key === " "
                  ) {
                    event.preventDefault();

                    selectionMode
                      ? onToggleSelect?.(business.id)
                      : onRowClick(business);
                  }
                }}
                initial={
                  reduced
                    ? false
                    : {
                        opacity: 0,
                        y: 24,
                        scale: 0.96,
                      }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : {
                        type: "spring",
                        stiffness: 300,
                        damping: 26,
                        delay:
                          Math.min(index % 12, 8) * 0.035,
                      }
                }
                whileHover={
                  reduced
                    ? undefined
                    : { y: -5, scale: 1.012 }
                }
                whileTap={
                  reduced
                    ? undefined
                    : { scale: 0.975 }
                }
                className={`leadgen-compact-card lead-prospect-card group relative flex min-w-0 max-w-full cursor-pointer flex-row overflow-hidden rounded-xl border bg-card text-left transition-colors hover:border-accent-cyan/60 sm:flex-col ${
                  isSelected
                    ? "border-accent-cyan ring-1 ring-accent-cyan/40"
                    : "border-border"
                }`}
              >
                {/* Business image */}
                <div className="relative w-[72px] shrink-0 self-stretch overflow-hidden min-[390px]:w-[96px] sm:h-22 sm:w-full">
                  <LeadImage
                    src={business.image}
                    alt={business.name}
                    category={business.category}
                    className="h-full w-full transition-transform duration-500 motion-safe:group-hover:scale-110"
                    iconClassName="size-8"
                  />

                  <div
                    aria-hidden="true"
                    className="lead-card-image-wash pointer-events-none absolute inset-0"
                  />

                  {selectionMode ? (
                    <div
                      className="absolute left-2 top-2 flex size-7 items-center justify-center rounded-md bg-black/60 backdrop-blur-sm"
                      onClick={(event) =>
                        event.stopPropagation()
                      }
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() =>
                          onToggleSelect?.(business.id)
                        }
                        className="border-white/60"
                      />
                    </div>
                  ) : (
                    <FavoriteButton
                      businessId={business.id}
                      initialFavorited={business.isFavorited}
                      size="sm"
                      className="absolute right-2 top-2 backdrop-blur-sm"
                      onFavoriteChange={onFavoriteChange}
                    />
                  )}
                </div>

                {/* Compact card content */}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-2.5 sm:p-3">
                  {/* Category and status */}
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <span className="min-w-0 break-words text-xs text-muted-foreground">
                      {business.category}
                    </span>

                    <Badge
                      variant={statusVariant[business.status]}
                      className="shrink-0 px-1.5 text-[10px]"
                    >
                      {business.status}
                    </Badge>
                  </div>

                  {/* Business name */}
                  <h3 className="min-w-0 break-words font-display text-[15px] font-semibold leading-tight sm:text-base">
                    {business.name}
                  </h3>

                  {/* Location and rating */}
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <MapPin className="size-3.5 shrink-0" />

                      <span className="min-w-0 break-words">
                        {business.city}
                        {business.state
                          ? `, ${business.state}`
                          : ""}
                      </span>
                    </span>

                    {business.rating ? (
                      <span className="flex shrink-0 items-center gap-1 tabular-nums text-foreground">
                        <Star className="size-3.5 fill-current text-accent-violet" />

                        {business.rating.toFixed(1)}

                        <span className="text-muted-foreground">
                          ({business.reviewCount})
                        </span>
                      </span>
                    ) : (
                      <span>No rating</span>
                    )}
                  </div>

                  {/* Compact contact panel */}
                  <div className="lead-contact-panel mt-0.5 flex min-w-0 flex-col rounded-lg border border-white/10 bg-black/15 px-2 py-0.5">
                    {/* Phone number */}
                    <div className="lead-contact-row flex min-w-0 items-center gap-1 py-1">
                      <div className="min-w-0 flex-1">
                        <LeadPhone
                          phone={business.phone}
                          interactive={!selectionMode}
                        />
                      </div>

                      {!selectionMode &&
                        business.phone?.trim() && (
                          <LeadCopy
                            key={`${business.id}-phone`}
                            value={business.phone.trim()}
                            label="phone number"
                          />
                        )}
                    </div>

                    {/* Website */}
                    <div className="lead-contact-row min-w-0 border-t border-white/5 py-1.5">
                      <LeadWebsite
                        website={business.website}
                        interactive={!selectionMode}
                      />
                    </div>
                  </div>

                  {/* Card footer */}
                  <div className="mt-auto flex min-w-0 flex-wrap items-center gap-1.5 border-t border-white/5 pt-1.5 text-[11px] text-muted-foreground">
                    {business.email?.trim() && (
                      <span className="flex items-center gap-1">
                        <Mail className="size-3.5 text-accent-violet" />
                        Email listed
                      </span>
                    )}

                    {business.enrichedContacts.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Check className="size-3 text-accent-cyan" />

                        {business.enrichedContacts.length}{" "}
                        contact
                        {business.enrichedContacts.length > 1
                          ? "s"
                          : ""}
                      </span>
                    )}

                    <span className="lead-card-detail ml-auto flex items-center gap-1 font-medium text-accent-cyan">
                      {selectionMode
                        ? isSelected
                          ? "Selected"
                          : "Select lead"
                        : "View details"}

                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-3.5"
                      />
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {!isInitialLoad &&
        data.length === 0 &&
        !isLoading &&
        !error && (
          <div className="flex h-64 flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground">
            <div className="flex size-10 items-center justify-center rounded-full bg-accent">
              <Search className="size-5" />
            </div>

            <p className="text-sm">No businesses yet.</p>

            <p className="text-xs">
              Run a scrape job above to populate leads.
            </p>
          </div>
        )}

      <div ref={sentinelRef} className="h-6 w-full" />

      {isLoading && !isInitialLoad && (
        <p className="flex items-center justify-center gap-1.5 py-4 text-center text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Loading more leads…
        </p>
      )}

      {error && (
        <p className="flex items-center justify-center gap-1.5 py-4 text-center text-xs text-destructive">
          <AlertCircle className="size-3.5" />
          {error}
        </p>
      )}
    </div>
  );
}