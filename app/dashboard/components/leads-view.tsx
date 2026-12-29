"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckSquare, Ellipsis, Download, FilterX, LayoutGrid, List, Loader2, SlidersHorizontal, X } from "lucide-react";

import { useBusinesses } from "@/lib/hooks/use-businesses";
import { buildBusinessQuery } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { BusinessDTO, FilterState } from "@/lib/types";
import { BusinessTable } from "./business-table";
import { BusinessGrid } from "./business-grid";
import type { CategoryOption } from "./filter-sidebar";

interface LeadsViewProps {
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  refreshToken: number;
  totalLeads: number | null;
  onRowClick: (business: BusinessDTO) => void;
  onCategoriesChange: (categories: CategoryOption[]) => void;
  onLocationsChange: (locations: string[]) => void;
  onFilteredBusinessesChange: (businesses: BusinessDTO[]) => void;
  onOpenFilters: () => void;
  activeFilterCount: number;
}

type ViewMode = "grid" | "table";

export function LeadsView({
  filters,
  onFiltersChange,
  refreshToken,
  totalLeads,
  onRowClick,
  onCategoriesChange,
  onLocationsChange,
  onFilteredBusinessesChange,
  onOpenFilters,
  activeFilterCount,
}: LeadsViewProps) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const reduceMotion = useReducedMotion();
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const { data, isLoading, isInitialLoad, error, hasMore, sentinelRef, loadMore } =
    useBusinesses(refreshToken);

  // Filter changes are local: only the displayed data changes. This hook
  // fetches unfiltered pages and never creates a scrape job.
  const filteredData = useMemo(() => {
    const selectedCategories = filters.niches.map((category) => category.toLocaleLowerCase());
    return data.filter((business) => {
      if (filters.city && business.city?.trim().toLocaleLowerCase() !== filters.city.trim().toLocaleLowerCase()) return false;
      if (filters.minRating > 0 && (business.rating ?? 0) < filters.minRating) return false;
      const hasWebsite = Boolean(business.website);
      const hasEmail = Boolean(business.email);
      const hasPhone = Boolean(business.phone?.trim());
      if (filters.hasWebsite && !hasWebsite) return false;
      if (filters.withoutWebsite && hasWebsite) return false;
      if (filters.hasEmail && !hasEmail) return false;
      if (filters.withoutEmail && hasEmail) return false;
      if (filters.hasPhone && !hasPhone) return false;
      if (filters.withoutPhone && hasPhone) return false;
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.some((category) =>
          (business.category || "Uncategorized").toLocaleLowerCase().includes(category)
        )
      ) return false;
      return true;
    });
  }, [data, filters]);

  const categoryOptions = useMemo<CategoryOption[]>(() => {
    const counts = new Map<string, { category: string; count: number }>();
    for (const business of data) {
      const category = business.category?.trim() || "Uncategorized";
      const key = category.toLocaleLowerCase();
      const current = counts.get(key);
      if (current) current.count += 1;
      else counts.set(key, { category, count: 1 });
    }
    return Array.from(counts.values()).sort(
      (a, b) => b.count - a.count || a.category.localeCompare(b.category)
    );
  }, [data]);

  const locationOptions = useMemo(() => Array.from(new Set(data.map((item) => item.city?.trim()).filter((city): city is string => Boolean(city)))).sort((a, b) => a.localeCompare(b)), [data]);
  useEffect(() => onLocationsChange(locationOptions), [locationOptions, onLocationsChange]);
  useEffect(() => onCategoriesChange(categoryOptions), [categoryOptions, onCategoriesChange]);
  useEffect(() => onFilteredBusinessesChange(filteredData), [filteredData, onFilteredBusinessesChange]);

  // Reconcile before rendering the export count so hidden leads never appear selected.
  if (selectedIds.size) {
    const visibleIds = new Set(filteredData.map((business) => business.id));
    const visibleSelection = Array.from(selectedIds).filter((id) => visibleIds.has(id));
    if (visibleSelection.length !== selectedIds.size) {
      setSelectedIds(new Set(visibleSelection));
    }
  }

  const hasActiveFilters =
    Boolean(filters.city) || filters.minRating > 0 || filters.niches.length > 0 || filters.hasWebsite || filters.hasEmail || Boolean(filters.withoutWebsite || filters.withoutEmail || filters.hasPhone || filters.withoutPhone);

  // Stats counts the whole workspace, while filters apply to loaded pages only.
  const loadedLabel = hasMore && totalLeads !== null && totalLeads > data.length
    ? `Showing ${data.length} of ${totalLeads} leads`
    : hasMore ? `${data.length} loaded${error ? "" : " · more available"}` : `${data.length} leads`;

  const filteredExportUrl = `/api/businesses/export?${buildBusinessQuery(filters)}`;
  const selectedExportUrl = `/api/businesses/export?${new URLSearchParams({ ids: Array.from(selectedIds).join(",") })}`;

  function toggleSelect(id: string) {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleRowClick(business: BusinessDTO) {
    if (selectionMode) {
      toggleSelect(business.id);
      return;
    }
    onRowClick(business);
  }

  function startSelecting() {
    setSelectionMode(true);
    setSelectedIds(new Set());
  }

  function cancelSelecting() {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }

  const clearFilters = () => onFiltersChange({ minRating: 0, niches: [], city: "", hasWebsite: false, hasEmail: false });
  const activeChips = [
    ...(filters.city ? [{ key: "city", label: `Location: ${filters.city}`, remove: () => onFiltersChange({ ...filters, city: "" }) }] : []),
    ...(filters.minRating > 0
      ? [{ key: "rating", label: `Rating ≥ ${filters.minRating.toFixed(1)} ★`, remove: () => onFiltersChange({ ...filters, minRating: 0 }) }]
      : []),
    ...filters.niches.map((category) => ({
      key: `category-${category}`,
      label: `Category: ${category}`,
      remove: () => onFiltersChange({ ...filters, niches: filters.niches.filter((item) => item !== category) }),
    })),
    ...(filters.hasWebsite
      ? [{ key: "website", label: "Has website", remove: () => onFiltersChange({ ...filters, hasWebsite: false }) }]
      : []),
    ...(filters.hasEmail
      ? [{ key: "email", label: "Has email", remove: () => onFiltersChange({ ...filters, hasEmail: false }) }]
      : []),
    ...(filters.withoutWebsite ? [{ key: "no-website", label: "Without website", remove: () => onFiltersChange({ ...filters, withoutWebsite: false }) }] : []),
    ...(filters.withoutEmail ? [{ key: "no-email", label: "Without email", remove: () => onFiltersChange({ ...filters, withoutEmail: false }) }] : []),
    ...(filters.hasPhone ? [{ key: "phone", label: "Has phone", remove: () => onFiltersChange({ ...filters, hasPhone: false }) }] : []),
    ...(filters.withoutPhone ? [{ key: "no-phone", label: "Without phone", remove: () => onFiltersChange({ ...filters, withoutPhone: false }) }] : []),
  ];

  return (
    <div className="flex min-h-0 min-w-0 w-full flex-1 flex-col">
      <div data-tools={toolsOpen} className="lead-toolbar border-b border-border/70 px-3 py-3 sm:px-4 sm:py-3.5">
        <div className="lead-toolbar-top flex flex-wrap items-center justify-between gap-2.5">
          <div className="lead-list-title flex min-w-0 items-center gap-2">
            <h2 className="font-display text-base font-semibold tracking-tight sm:text-lg">Your leads</h2>
            {!isInitialLoad && (!error || data.length > 0) && (
              <span className="rounded-full border border-border bg-white/[.035] px-2 py-0.5 text-[10px] tabular-nums text-muted-foreground sm:text-xs">
                {hasActiveFilters ? `${filteredData.length} matching · ${loadedLabel}` : loadedLabel}
              </span>
            )}
          </div>

          <div className="lead-tools flex min-w-0 items-center gap-1.5 sm:gap-2">
            <motion.button
              type="button"
              onClick={onOpenFilters}
              whileHover={reduceMotion ? undefined : { y: -2, boxShadow: "0 8px 28px rgba(181,212,255,.16)" }}
              whileTap={reduceMotion ? undefined : { scale: .94 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className={`relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${hasActiveFilters ? "border-accent-violet/40 bg-accent-violet/10 text-accent-violet" : "border-border bg-white/[.035] text-foreground hover:border-accent-violet/30"}`}
              aria-label={`Open filters${activeFilterCount ? `, ${activeFilterCount} active` : ""}`}
            >
              <SlidersHorizontal className="size-3.5" /> <span>Filters</span>
              {activeFilterCount > 0 && (
                <motion.span key={activeFilterCount} initial={reduceMotion ? false : { scale: .4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 520, damping: 20 }} className="rounded-full bg-accent-violet/20 px-1.5 text-[10px] tabular-nums">{activeFilterCount}</motion.span>
              )}
            </motion.button>

            <button type="button" className="lead-options" aria-label="Lead actions and view"
              aria-controls="lead-view-mode lead-actions" aria-expanded={toolsOpen}
              onClick={() => setToolsOpen(open => !open)}>
              <Ellipsis size={19} aria-hidden />
            </button>
            <div id="lead-view-mode" className="lead-switch relative flex items-center gap-0.5 rounded-lg border border-border bg-white/[.025] p-1">
              {(["grid", "table"] as const).map((mode) => (
                <motion.button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  aria-label={`${mode === "grid" ? "Grid" : "Table"} view`}
                  aria-pressed={viewMode === mode}
                  whileTap={reduceMotion ? undefined : { scale: .88 }}
                  className={`relative z-0 flex h-7 items-center gap-1.5 rounded-md px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${viewMode === mode ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {viewMode === mode && <motion.span layoutId="dashboard-view-indicator" transition={{ type: "spring", stiffness: 440, damping: 34 }} className="absolute inset-0 -z-10 rounded-md border border-white/10 bg-accent" />}
                  {mode === "grid" ? <LayoutGrid className="size-3.5" /> : <List className="size-3.5" />}
                  <span className="hidden min-[380px]:inline">{mode === "grid" ? "Grid" : "Table"}</span>
                </motion.button>
              ))}
            </div>
          </div>
        </div>

        <div id="lead-actions" data-selecting={selectionMode} className="lead-bulk mt-2.5 flex flex-wrap items-center gap-2">
          <motion.a
            href={filteredExportUrl}
            download
            title={hasActiveFilters ? "Export saved leads matching the selected filters" : "Export all saved leads"}
            whileHover={reduceMotion ? undefined : { y: -2, borderColor: "rgba(181,212,255,.5)" }}
            whileTap={reduceMotion ? undefined : { scale: .96 }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[11px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent-violet sm:text-xs"
          ><Download className="size-3.5" /> {hasActiveFilters ? "Export matching" : "Export all"}</motion.a>
          <AnimatePresence mode="popLayout" initial={false}>
            {!selectionMode ? (
              <motion.div key="select-start" initial={reduceMotion ? false : { opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={reduceMotion ? undefined : { opacity: 0, x: 10 }}>
                <Button variant="outline" size="sm" onClick={startSelecting} className="h-8 gap-1.5 px-2.5 text-[11px] transition-transform active:scale-95 hover:border-accent-violet/40 sm:text-xs">
                  <CheckSquare className="size-3.5" /> Select leads
                </Button>
              </motion.div>
            ) : (
              <motion.div key="select-actions" initial={reduceMotion ? false : { opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={reduceMotion ? undefined : { opacity: 0, x: -10 }} className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={cancelSelecting} className="h-8 gap-1 px-2 text-[11px] active:scale-95"><X className="size-3.5" /> Cancel</Button>
                {selectedIds.size > 0 ? (
                  <Button asChild size="sm" className="h-8 gap-1.5 px-2.5 text-[11px]"><a href={selectedExportUrl} download><Download className="size-3.5" /> Export ({selectedIds.size})</a></Button>
                ) : (
                  <Button size="sm" disabled className="h-8 gap-1.5 px-2.5 text-[11px]"><Download className="size-3.5" /> Export (0)</Button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          {selectionMode && <span className="text-[10px] text-muted-foreground">Select from loaded leads</span>}
        </div>
      </div>

      <AnimatePresence initial={false}>
      {hasActiveFilters && (
        <motion.div
          key="active-filter-chips"
          initial={reduceMotion ? false : { opacity: 0, height: 0, y: -6 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, height: 0, y: -6 }}
          transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 27 }}
          className="lead-chip-list flex flex-col gap-2 overflow-hidden border-b border-border/70 px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:px-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="sr-only sm:not-sr-only sm:mr-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Active filters</span>
              {activeChips.map((chip) => (
                <motion.span key={chip.key} layout initial={reduceMotion ? false : { opacity: 0, scale: .8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .8 }} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent-violet/25 bg-accent-violet/10 py-1 pl-2.5 pr-1.5 text-[11px] text-foreground">
                  <span className="max-w-44 truncate">{chip.label}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${chip.label} filter`}
                    onClick={chip.remove}
                    className="flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                  >
                    <X className="size-3" />
                  </button>
                </motion.span>
              ))}
              <button type="button" onClick={clearFilters} className="rounded-full px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground">
                Clear all
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
              Filters apply instantly to the {data.length} leads loaded so far. They never start a scrape.
            </p>
          </div>
          <span className="hidden sm:inline-block shrink-0 rounded-lg bg-white/[0.035] px-2.5 py-1.5 text-xs tabular-nums text-muted-foreground">
            {filteredData.length} matching
          </span>
        </motion.div>
      )}
      </AnimatePresence>

      {!isInitialLoad && data.length > 0 && filteredData.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex size-11 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground">
            <FilterX className="size-5" />
          </div>
          <h3 className="mt-4 text-sm font-semibold">No leads match these filters</h3>
          <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
            Try removing a filter, or load another page of saved leads to expand the results available to filter.
          </p>
          {error && <p role="alert" className="mt-3 text-xs text-destructive">{error}</p>}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>
            {hasMore && (
              <Button size="sm" onClick={loadMore} disabled={isLoading} className="gap-1.5">
                {isLoading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5 rotate-180" />}
                {isLoading ? "Loading…" : error ? "Retry loading leads" : "Load more leads"}
              </Button>
            )}
          </div>
        </div>
      ) : viewMode === "grid" ? (
        <BusinessGrid
          data={filteredData}
          isLoading={isLoading}
          isInitialLoad={isInitialLoad}
          error={error}
          onRowClick={handleRowClick}
          sentinelRef={sentinelRef}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />
      ) : (
        <BusinessTable
          data={filteredData}
          isLoading={isLoading}
          isInitialLoad={isInitialLoad}
          error={error}
          onRowClick={handleRowClick}
          sentinelRef={sentinelRef}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          hasActiveFilters={hasActiveFilters}
        />
      )}
      {!(data.length > 0 && filteredData.length === 0) && (hasMore || error) && !isInitialLoad && (
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-border/60 px-3 py-3">
          <span className="text-xs text-muted-foreground" aria-live="polite">{loadedLabel}</span>
          <Button type="button" size="sm" variant="outline" onClick={loadMore} disabled={isLoading} className="gap-1.5">
            {isLoading && <Loader2 className="size-3.5 animate-spin" />}
            {isLoading ? "Loading…" : error ? "Retry loading leads" : "Load more leads"}
          </Button>
        </div>
      )}
    </div>
  );
}
