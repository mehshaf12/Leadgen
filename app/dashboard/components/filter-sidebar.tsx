"use client";

import { motion } from "framer-motion";
import { Check, Globe, MapPin, Mail, Phone, RotateCcw, SlidersHorizontal, Star, X } from "lucide-react";

import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import type { FilterState } from "@/lib/types";
import { staggerContainer, staggerItem } from "@/lib/motion";

export interface CategoryOption {
  category: string;
  count: number;
}

interface FilterSidebarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  categories: CategoryOption[];
  locations: string[];
  /** Drawer presentation used on small screens. */
  mobile?: boolean;
  onClose?: () => void;
}

const DEFAULT_FILTERS: FilterState = {
  minRating: 0,
  niches: [],
  city: "",
  hasWebsite: false,
  hasEmail: false,
};

export function FilterSidebar({ filters, onChange, categories, locations, mobile = false, onClose }: FilterSidebarProps) {
  function toggleCategory(category: string) {
    const isActive = filters.niches.includes(category);
    onChange({
      ...filters,
      niches: isActive
        ? filters.niches.filter((item) => item !== category)
        : [...filters.niches, category],
    });
  }

  const activeCount =
    Number(Boolean(filters.city)) +
    filters.niches.length +
    Number(filters.minRating > 0) +
    Number(filters.hasWebsite) +
    Number(filters.hasEmail) + Number(Boolean(filters.withoutWebsite)) + Number(Boolean(filters.withoutEmail)) + Number(Boolean(filters.hasPhone)) + Number(Boolean(filters.withoutPhone));

  return (
    <motion.aside
      initial="hidden"
      animate="show"
      variants={staggerContainer}
      className={`relative flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-color:rgba(132,111,185,0.25)_transparent] [scrollbar-width:thin] ${
        mobile
          ? "h-full w-full bg-background"
          : "h-full w-64 shrink-0 bg-background/30 py-6"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-[0.07] blur-2xl"
        style={{ background: "var(--gradient-signature)" }}
      />

      <motion.div variants={staggerItem} className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl border border-accent-violet/20 bg-accent-violet/10">
            <SlidersHorizontal className="size-4 text-accent-violet" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Filters</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Refine leads which are already loaded</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {activeCount > 0 && (
          <motion.span
            key={activeCount}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex min-w-6 items-center justify-center rounded-full border border-accent-violet/20 bg-accent-violet/10 px-2 py-1 text-[11px] font-semibold tabular-nums text-accent-violet"
          >
            {activeCount}
          </motion.span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close filters"
              className="flex size-8 items-center justify-center rounded-lg border border-border bg-white/[0.03] text-muted-foreground transition-all duration-200 hover:rotate-90 hover:border-accent-violet/40 hover:bg-white/[0.07] hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </motion.div>

      <motion.section variants={staggerItem} className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <MapPin className="size-3.5" /> Location
        </div>
        <div className="rounded-xl border border-border/70 bg-card/40 px-3 py-3">
          <label htmlFor={mobile ? "lead-location-mobile" : "lead-location-desktop"} className="mb-2 block text-[11px] text-muted-foreground">
            Filter by city in your loaded leads
          </label>
          <select
            id={mobile ? "lead-location-mobile" : "lead-location-desktop"}
            value={filters.city ?? ""}
            onChange={(event) => onChange({ ...filters, city: event.target.value })}
            className="h-10 w-full rounded-lg border border-white/10 bg-[#11111d] px-3 text-xs text-foreground outline-none transition-colors focus:border-accent-violet focus:ring-1 focus:ring-accent-violet"
          >
            <option value="">All locations</option>
            {locations.map((city) => <option key={city} value={city}>{city}</option>)}
            {filters.city && !locations.some((city) => city.toLowerCase() === filters.city?.toLowerCase()) && (
              <option value={filters.city}>{filters.city}</option>
            )}
          </select>
        </div>
      </motion.section>

      <div aria-hidden="true" className="h-px bg-foreground/[0.07]" />

      <motion.section variants={staggerItem} className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Star className="size-3.5" /> Minimum rating
          </Label>
          <motion.span
            key={filters.minRating}
            initial={{ y: 3, opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.18 }}
            className="rounded-md bg-white/[0.04] px-2 py-1 text-xs font-semibold tabular-nums text-foreground"
          >
            {filters.minRating > 0 ? `${filters.minRating.toFixed(1)} ★` : "Any"}
          </motion.span>
        </div>
        <div className="rounded-xl border border-border/70 bg-card/40 px-3.5 py-4">
          <Slider
            min={0}
            max={5}
            step={0.5}
            value={[filters.minRating]}
            onValueChange={([value]) => onChange({ ...filters, minRating: value })}
            aria-label="Minimum rating"
          />
          <div className="mt-3 flex items-center justify-between text-[10px] font-medium text-muted-foreground">
            <span>Any rating</span>
            <span>5.0 stars</span>
          </div>
        </div>
      </motion.section>

      <div aria-hidden="true" className="h-px bg-foreground/[0.07]" />

      <motion.section variants={staggerItem} className="space-y-3">
        <div>
          <h3 className="text-xs font-semibold tracking-wide">Contact signals</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">Find leads with or without contact details</p>
        </div>

        <div className="space-y-3">
          {([
            { label: "Website", Icon: Globe, positive: "hasWebsite", negative: "withoutWebsite" },
            { label: "Email", Icon: Mail, positive: "hasEmail", negative: "withoutEmail" },
            { label: "Phone", Icon: Phone, positive: "hasPhone", negative: "withoutPhone" },
          ] as const).map(({ label, Icon, positive, negative }) => {
            const value = filters[positive] ? "with" : filters[negative] ? "without" : "any";
            return <div key={label} className="space-y-2 rounded-xl border border-border/60 p-2.5">
              <div className="flex items-center gap-2 text-xs font-medium"><Icon className="size-4 text-accent-cyan" /> {label}</div>
              <div role="group" aria-label={`${label} availability`} className="grid grid-cols-3 gap-1 rounded-lg bg-white/[.025] p-1">
                {(["any", "with", "without"] as const).map(option => <motion.button key={option} type="button" aria-pressed={value === option} aria-label={`${option === "any" ? "Any" : option === "with" ? "With" : "Without"} ${label.toLowerCase()}`} onClick={() => onChange({ ...filters, [positive]: option === "with", [negative]: option === "without" })} whileTap={{ scale: .95 }} className={`min-h-9 rounded-md px-1 text-[11px] font-medium capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-cyan ${value === option ? "bg-accent-cyan/15 text-accent-cyan" : "text-muted-foreground hover:bg-white/[.06]"}`}>{option}</motion.button>)}
              </div>
            </div>;
          })}
        </div>
      </motion.section>

      <div aria-hidden="true" className="h-px bg-foreground/[0.07]" />

      <motion.section variants={staggerItem} className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wide">Categories</h3>
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Taken from your loaded leads</p>
          </div>
          {filters.niches.length > 0 && (
            <span className="shrink-0 rounded-full bg-accent-violet/10 px-2 py-0.5 text-[10px] font-medium tabular-nums text-accent-violet">
              {filters.niches.length}
            </span>
          )}
        </div>

        {categories.length > 0 ? (
          <div className="flex max-h-64 flex-col gap-1 overflow-y-auto pr-1 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]">
            {categories.map(({ category, count }) => {
              const active = filters.niches.includes(category);
              return (
                <motion.button
                  key={category}
                  type="button"
                  layout
                  aria-pressed={active}
                  onClick={() => toggleCategory(category)}
                  whileTap={{ scale: 0.985 }}
                  transition={{ duration: 0.16 }}
                  className={`group flex min-h-9 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "border-accent-violet/25 bg-accent-violet/10 text-foreground"
                      : "border-transparent text-muted-foreground hover:border-border/70 hover:bg-white/[0.035] hover:text-foreground"
                  }`}
                >
                  <span className="truncate">{category}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className={`text-[10px] tabular-nums ${active ? "text-accent-violet" : "text-muted-foreground/70"}`}>{count}</span>
                    {active && <Check className="size-3.5 text-accent-violet" />}
                  </span>
                </motion.button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border/80 px-3 py-4 text-center">
            <p className="text-xs text-muted-foreground">Categories will appear here</p>
            <p className="mt-1 text-[10px] leading-4 text-muted-foreground/75">Run a search to load businesses first.</p>
          </div>
        )}
      </motion.section>

      <motion.div variants={staggerItem} className="mt-auto pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange(DEFAULT_FILTERS)}
          disabled={activeCount === 0}
          className="w-full justify-center gap-2 rounded-lg text-xs text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground disabled:opacity-40"
        >
          <RotateCcw className="size-3.5" /> Reset all filters
        </Button>
      </motion.div>
    </motion.aside>
  );
}
