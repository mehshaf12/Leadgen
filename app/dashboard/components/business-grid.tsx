"use client";

import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Check, Globe, Loader2, Mail, MapPin, Search, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { LeadImage } from "@/components/ui/lead-image";
import { FavoriteButton } from "@/components/ui/favorite-button";
import { Checkbox } from "@/components/ui/checkbox";
import type { BusinessDTO } from "@/lib/types";
import { statusVariant } from "./business-table";
import { LeadPhone } from "./lead-phone";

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
  onFavoriteChange?: (businessId: string, isFavorited: boolean) => void;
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
    () => Array.from(new Map(rawData.map((business) => [business.id, business])).values()),
    [rawData]
  );

  return (
    <div className="min-h-0 w-full min-w-0 flex-1 overflow-auto p-2 sm:p-3">
      {isInitialLoad && (
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 min-[1800px]:grid-cols-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={`card-skeleton-${i}`} aria-hidden="true" className="flex overflow-hidden rounded-lg border border-border bg-card sm:flex-col"><div className="skeleton-shimmer min-h-24 w-[88px] shrink-0 min-[390px]:w-[104px] sm:h-24 sm:w-full" /><div className="flex flex-1 flex-col gap-2 p-3"><div className="skeleton-shimmer h-4 w-3/4 rounded" /><div className="skeleton-shimmer h-3 w-1/2 rounded" /><div className="skeleton-shimmer h-3 w-2/3 rounded" /></div></div>
          ))}
        </div>
      )}

      {!isInitialLoad && data.length > 0 && (
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 min-[1800px]:grid-cols-5">
          {data.map((business, index) => {
            const isSelected = selectedIds?.has(business.id) ?? false;
            return (
              <motion.div
                key={business.id}
                role="button"
                tabIndex={0}
                aria-pressed={selectionMode ? isSelected : undefined}
                onClick={() => selectionMode ? onToggleSelect?.(business.id) : onRowClick(business)}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    selectionMode ? onToggleSelect?.(business.id) : onRowClick(business);
                  }
                }}
                initial={reduced ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 26, delay: (index % 8) * 0.035 }}
                whileHover={reduced ? undefined : { y: -4, scale: 1.015 }}
                whileTap={reduced ? undefined : { scale: 0.975 }}
                className={`leadgen-compact-card group relative glow-ring flex min-w-0 max-w-full cursor-pointer flex-row overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-accent-cyan/60 sm:flex-col ${
                  isSelected ? "border-accent-cyan ring-1 ring-accent-cyan/40" : "border-border"
                }`}
              >
                <div className="relative w-[88px] shrink-0 self-stretch overflow-hidden min-[390px]:w-[104px] sm:h-24 sm:w-full">
                  <LeadImage
                    src={business.image}
                    alt={business.name}
                    category={business.category}
                    className="h-full w-full transition-transform duration-500 motion-safe:group-hover:scale-110"
                    iconClassName="size-8"
                  />
                  {selectionMode ? (
                    <div className="absolute left-2 top-2 flex size-7 items-center justify-center rounded-md bg-black/60 backdrop-blur-sm" onClick={(event) => event.stopPropagation()}>
                      <Checkbox checked={isSelected} onCheckedChange={() => onToggleSelect?.(business.id)} className="border-white/60" />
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

                <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-2 sm:gap-2 sm:p-3">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <h3 className="min-w-0 break-words font-display text-[13px] font-semibold leading-snug sm:text-sm">{business.name}</h3>
                    <Badge variant={statusVariant[business.status]} className="shrink-0 px-1.5 text-[9px] sm:text-[10px]">
                      {business.status}
                    </Badge>
                  </div>

                  <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0" />
                    <span className="truncate">{business.city}{business.state ? `, ${business.state}` : ""}</span>
                  </div>

                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <Badge variant="outline" className="min-w-0 max-w-[60%] truncate px-1.5 py-0.5 text-[10px] font-normal">{business.category}</Badge>
                    {business.rating ? (
                      <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums">
                        <Star className="size-3.5 fill-current text-accent-violet" />
                        {business.rating.toFixed(1)}
                        <span className="text-muted-foreground">({business.reviewCount})</span>
                      </span>
                    ) : (
                      <span className="shrink-0 text-xs text-muted-foreground">No rating</span>
                    )}
                  </div>

                  <div className="min-w-0 pt-0.5">
                    <LeadPhone phone={business.phone} interactive={!selectionMode} />
                  </div>
                  <div className="mt-0.5 flex min-w-0 items-center gap-1.5 border-t border-border pt-1.5">
                    <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${business.website ? "bg-accent-cyan/15 text-accent-cyan" : "bg-muted text-muted-foreground/50"}`} title={business.website ? "Has website" : "No website"}>
                      <Globe className="size-3.5" />
                    </span>
                    {business.email?.trim() && (
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-violet/15 text-accent-violet" title="Has email">
                        <Mail className="size-3.5" />
                      </span>
                    )}
                    {business.enrichedContacts.length > 0 && (
                      <span className="ml-auto flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
                        <Check className="size-3 shrink-0 text-accent-cyan" />
                        <span className="truncate">{business.enrichedContacts.length} contact{business.enrichedContacts.length > 1 ? "s" : ""}</span>
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {!isInitialLoad && data.length === 0 && !isLoading && !error && (
        <div className="flex h-64 flex-col items-center justify-center gap-2 px-4 text-center text-muted-foreground">
          <div className="flex size-10 items-center justify-center rounded-full bg-accent"><Search className="size-5" /></div>
          <p className="text-sm">No businesses yet.</p>
          <p className="text-xs">Run a scrape job above to populate leads.</p>
        </div>
      )}

      <div ref={sentinelRef} className="h-6 w-full" />
      {isLoading && !isInitialLoad && (
        <p className="flex items-center justify-center gap-1.5 py-4 text-center text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Loading more leads…</p>
      )}
      {error && (
        <p className="flex items-center justify-center gap-1.5 py-4 text-center text-xs text-destructive"><AlertCircle className="size-3.5" />{error}</p>
      )}
    </div>
  );
}
