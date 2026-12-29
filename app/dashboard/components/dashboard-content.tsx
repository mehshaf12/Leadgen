"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { WorkspaceHeader, QuickFilters } from "./coast-tools";
import { FilterSidebar } from "./filter-sidebar";
import { StatsOverview } from "./stats-overview";
import { ScrapeConsole } from "./scrape-console";
import { LeadsView } from "./leads-view";
import { BusinessDrawer } from "./business-drawer";
import type { BusinessDTO, FilterState, StatsResponse } from "@/lib/types";

const DEFAULT_FILTERS: FilterState = {
  minRating: 0,
  niches: [],
  city: "",
  hasWebsite: false,
  hasEmail: false,
};

type CategoryOption = { category: string; count: number };

export function DashboardContent() {
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [filteredBusinesses, setFilteredBusinesses] = useState<BusinessDTO[]>([]);
  const [selectedBusiness, setSelectedBusiness] = useState<BusinessDTO | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  const [refreshToken, setRefreshToken] = useState(0);
  const reduceMotion = useReducedMotion();
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsCountValid, setStatsCountValid] = useState(false);
  const [activityRevision, setActivityRevision] = useState(0);
  const refreshActivity = useCallback(() => setActivityRevision(value => value + 1), []);

  // Statistics and recent activity consume the same authenticated response.
  // Keep it local to this mounted dashboard, never in a cross-user cache.
  useEffect(() => {
    const controller = new AbortController();
    setStatsLoading(true);
    async function loadStats() {
      try {
        const response = await fetch("/api/stats", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error(`Stats request failed (${response.status})`);
        const result: StatsResponse = await response.json();
        if (!controller.signal.aborted) { setStats(result); setStatsCountValid(true); }
      } catch (error) {
        if (!controller.signal.aborted) {
          setStatsCountValid(false);
          console.error("[Dashboard] stats request failed:", error);
        }
      } finally {
        if (!controller.signal.aborted) setStatsLoading(false);
      }
    }
    void loadStats();
    return () => controller.abort();
  }, [refreshToken, activityRevision]);

  const handleRowClick = useCallback((business: BusinessDTO) => {
    setSelectedBusiness(business);
    setDrawerOpen(true);
  }, []);

  const handleScrapeComplete = useCallback(() => {
    setRefreshToken((prev) => prev + 1);
  }, []);

  // Chat jobs run from the persistent dashboard layout. When they finish,
  // refresh the existing useBusinesses/StatsOverview data-fetch mechanism.
  useEffect(() => {
    const refresh = () => setRefreshToken((value) => value + 1);
    window.addEventListener("leadgen:scrape-completed", refresh);
    return () => window.removeEventListener("leadgen:scrape-completed", refresh);
  }, []);

  const hasActiveFilters =
    Boolean(filters.city) ||
    filters.minRating > 0 ||
    filters.niches.length > 0 ||
    filters.hasWebsite ||
    filters.hasEmail || Boolean(filters.withoutWebsite || filters.withoutEmail || filters.hasPhone || filters.withoutPhone);
  const activeFilterCount =
    Number(Boolean(filters.city)) +
    filters.niches.length +
    Number(filters.minRating > 0) +
    Number(filters.hasWebsite) +
    Number(filters.hasEmail) + Number(Boolean(filters.withoutWebsite)) + Number(Boolean(filters.withoutEmail)) + Number(Boolean(filters.hasPhone)) + Number(Boolean(filters.withoutPhone));

  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileFiltersOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileFiltersOpen]);

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 overflow-hidden">
      <main className="coast-desk flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-color:rgba(181,212,255,.3)_transparent] [scrollbar-width:thin]">
          <div className="mx-auto w-full max-w-[1720px] px-3 pb-8 pt-2 sm:px-6 sm:pt-3 xl:px-8">
            <WorkspaceHeader jump={() => {
              const section = document.getElementById("saved-leads");
              section?.focus({ preventScroll: true });
              section?.scrollIntoView({ block: "start", behavior: reduceMotion ? "instant" : "smooth" });
            }} />
            <motion.section
              initial={reduceMotion ? false : { opacity: 0, y: 18, scale: .99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 170, damping: 23, delay: .06 }}
              id="business-search" tabIndex={-1}
              aria-label="Find businesses"
            >
              <ScrapeConsole overviewOpen={overviewOpen} toggleOverview={() => setOverviewOpen(value => !value)} onComplete={handleScrapeComplete} onActivityChange={refreshActivity} refreshToken={refreshToken} recentJobs={stats?.recentJobs ?? (statsLoading ? null : [])} />
            </motion.section>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 190, damping: 25, delay: .12 }}
              id="lead-stats" data-open={overviewOpen} className="relative mt-3 sm:mt-4"
            >
              <StatsOverview
                stats={stats}
                isLoading={statsLoading}
                filteredBusinesses={filteredBusinesses}
                isFiltered={hasActiveFilters}
              />
            </motion.div>

            <motion.section
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 180, damping: 24, delay: .17 }}
              id="saved-leads" tabIndex={-1} aria-label="Saved leads"
              className="mt-4 overflow-hidden rounded-2xl border border-border/70 bg-card/30 shadow-[0_18px_60px_rgba(0,0,0,.15)] sm:mt-5"
            >
              <QuickFilters filters={filters} apply={setFilters} />
              <LeadsView
                filters={filters}
                onFiltersChange={setFilters}
                refreshToken={refreshToken}
                totalLeads={statsLoading || !statsCountValid ? null : stats?.totalLeads ?? null}
                onRowClick={handleRowClick}
                onCategoriesChange={setCategories}
                onLocationsChange={setLocations}
                onFilteredBusinessesChange={setFilteredBusinesses}
                onOpenFilters={() => setMobileFiltersOpen(true)}
                activeFilterCount={activeFilterCount}
              />
            </motion.section>
          </div>
        </div>
      </main>

      {mounted && createPortal(<AnimatePresence>
        {mobileFiltersOpen && (
          <motion.div
            key="mobile-filters"
            className="fixed inset-0 z-[150]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
          >
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => setMobileFiltersOpen(false)}
              className="absolute inset-0 cursor-default bg-black/65 backdrop-blur-[2px]"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Lead filters"
              initial={reduceMotion ? false : { x: -24, y: 8, opacity: 0, scale: 0.97 }}
              animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              exit={reduceMotion ? undefined : { x: -16, y: 6, opacity: 0, scale: .98 }}
              transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 340, damping: 30 }}
              className="absolute left-3 top-[92px] flex h-[min(640px,calc(100dvh-112px))] w-[min(420px,calc(100vw-24px))] flex-col overflow-hidden rounded-[22px] border border-white/15 bg-background shadow-[0_30px_110px_rgba(0,0,0,.75)] sm:left-auto sm:right-6"
            >
              <FilterSidebar
                filters={filters}
                onChange={setFilters}
                categories={categories}
                locations={locations}
                mobile
                onClose={() => setMobileFiltersOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}

      <BusinessDrawer
        business={selectedBusiness}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />
    </div>
  );
}
