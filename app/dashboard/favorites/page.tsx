"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Download, ListChecks, Star, X } from "lucide-react";

import { useFavoriteStore } from "@/components/ui/favorite-button";
import { Button } from "@/components/ui/button";
import { BusinessGrid } from "../components/business-grid";
import { BusinessDrawer } from "../components/business-drawer";
import type { BusinessDTO } from "@/lib/types";
import { fadeInUp } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  CSV export                                                                */
/*  Built from the favorites already loaded on this page, so it needs no new  */
/*  API route. Columns that are empty for every row are left out.             */
/* -------------------------------------------------------------------------- */

type Row = Record<string, unknown>;

const COLUMNS: [string, string][] = [
  ["Name", "name"],
  ["Category", "category"],
  ["Phone", "phone"],
  ["Email", "email"],
  ["Website", "website"],
  ["Address", "address"],
  ["City", "city"],
  ["State", "state"],
  ["Rating", "rating"],
  ["Reviews", "reviewCount"],
  ["Status", "status"],
  ["Contacts", "_contacts"],
];

function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Stops spreadsheet apps from running scraped text as a formula.
  // Phone numbers that start with + or - are left alone.
  const looksLikeFormula =
    /^[=@]/.test(text) || (/^[+-]/.test(text) && !/^[+-]?[\d\s().-]+$/.test(text));
  if (looksLikeFormula) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function contactsText(business: BusinessDTO): string {
  const contacts = (business.enrichedContacts ?? []) as unknown as Row[];
  return contacts
    .map((contact) => {
      const who = [contact.name, contact.role ? `(${contact.role})` : ""].filter(Boolean).join(" ");
      return [who, contact.email, contact.phone].filter(Boolean).join(" ");
    })
    .filter(Boolean)
    .join(" | ");
}

function buildCsv(rows: BusinessDTO[]): string {
  const records = rows.map((business) => ({
    ...(business as unknown as Row),
    _contacts: contactsText(business),
  })) as Row[];

  const columns = COLUMNS.filter(([, key]) =>
    records.some((record) => record[key] !== null && record[key] !== undefined && record[key] !== ""),
  );

  const header = columns.map(([title]) => cell(title)).join(",");
  const lines = records.map((record) => columns.map(([, key]) => cell(record[key])).join(","));
  return [header, ...lines].join("\r\n");
}

function downloadCsv(rows: BusinessDTO[], label: string) {
  // The BOM makes Excel read the file as UTF-8, so accents and Urdu names survive.
  const csv = "\uFEFF" + buildCsv(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `leadgen-${label}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function FavoritesPage() {
  const store = useFavoriteStore();
  const [records, setData] = useState<BusinessDTO[]>([]);
  const [removed, setRemoved] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const data = records.filter(row => store.saved(row.id, true));
  const undo = records.find(row => row.id === removed && !store.saved(row.id, true));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBusiness, setSelectedBusiness] = useState<BusinessDTO | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadFavorites() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/favorites");
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        const json: { items: BusinessDTO[] } = await res.json();
        if (!cancelled) setData(json.items);
      } catch (err) {
        console.error("[FavoritesPage] failed to load favorites:", err);
        if (!cancelled) setError("Could not load your favorites. Please try again.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadFavorites();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(() => store.onSettled((id, saved) => {
    if (saved && !records.some(row => row.id === id)) setReload(n => n + 1);
    if (!saved) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
    setRemoved(saved ? null : id);
    setData(rows => rows.slice());
  }), [store, records]);

  function handleRowClick(business: BusinessDTO) {
    setSelectedBusiness(business);
    setDrawerOpen(true);
  }

  function toggleSelect(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function cancelSelection() {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }

  function exportSelected() {
    const rows = data.filter((business) => selectedIds.has(business.id));
    if (rows.length === 0) return;
    downloadCsv(rows, "favorites-selected");
    cancelSelection();
  }

  const allSelected = data.length > 0 && selectedIds.size === data.length;
  const noData = !isLoading && !error && data.length === 0;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <motion.div
        initial="hidden"
        animate="show"
        variants={fadeInUp}
        className="flex flex-wrap items-center gap-2 border-b border-border px-2.5 py-2.5 sm:px-4 sm:py-3"
      >
        <Star className="size-4 text-accent-violet" />
        <h1 className="font-display text-sm font-semibold">Favorites</h1>
        {!isLoading && (
          <span className="text-xs text-muted-foreground">{data.length} saved</span>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          {selectionMode ? (
            <>
              <span className="text-xs tabular-nums text-muted-foreground">
                {selectedIds.size} selected
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setSelectedIds(allSelected ? new Set() : new Set(data.map((b) => b.id)))
                }
              >
                {allSelected ? "Clear all" : "Select all"}
              </Button>
              <Button variant="ghost" size="sm" onClick={cancelSelection}>
                <X className="size-4" />
                Cancel
              </Button>
              <Button size="sm" disabled={selectedIds.size === 0} onClick={exportSelected}>
                <Download className="size-4" />
                Export ({selectedIds.size})
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={isLoading || data.length === 0}
                onClick={() => downloadCsv(data, "favorites")}
              >
                <Download className="size-4" />
                Export all
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isLoading || data.length === 0}
                onClick={() => setSelectionMode(true)}
              >
                <ListChecks className="size-4" />
                Select
              </Button>
            </>
          )}
        </div>
      </motion.div>

      {undo && <div className="favorite-undo" role="status">
        <span>Removed {undo.name} from favorites.</span>
        <button type="button" onClick={() => store.set(undo.id, false, true)}>Undo</button>
      </div>}
      {noData ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
          <div className="flex size-10 items-center justify-center rounded-full bg-accent">
            <Star className="size-5" />
          </div>
          <p className="text-sm">No favorites yet.</p>
          <p className="text-xs">Tap the star on any lead to save it here.</p>
        </div>
      ) : (
        <BusinessGrid
          data={data}
          isLoading={isLoading}
          isInitialLoad={isLoading && data.length === 0}
          error={error}
          onRowClick={handleRowClick}
          sentinelRef={sentinelRef}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />
      )}

      <BusinessDrawer
        business={selectedBusiness}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />
    </div>
  );
}