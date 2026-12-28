"use client";

import type { FilterState } from "@/lib/types";

export function WorkspaceHeader({ jump }: { jump: () => void }) {
  return <header className="coast-work-header">
    <div>
      <div className="coast-caption">Workspace</div>
      <h1>Find <em>businesses.</em></h1>
    </div>
    <svg aria-hidden="true" className="coast-horizon" viewBox="0 0 420 94" fill="none">
      <circle cx="260" cy="49" r="32" fill="var(--coral)" />
      {Array.from({length:12},(_,i)=><path key={i} stroke="currentColor" strokeWidth="1.15"
        d={"M0 "+(57+i*3)+" Q80 "+(16+i*4)+" 160 "+(47+i*3)+" T310 "+(42+i*3)+" T440 "+(67+i*4)} />)}
    </svg>
    <button type="button" onClick={jump}>Saved leads ↓</button>
  </header>;
}

const SHORTCUTS = [
  { field: "hasPhone", opposite:"withoutPhone", label: "Has phone" },
  { field: "withoutWebsite", opposite:"hasWebsite", label: "No website" }
] as const;

export function toggleShortcut(filters: FilterState, shortcut: typeof SHORTCUTS[number]): FilterState {
  return { ...filters, [shortcut.opposite]: false, [shortcut.field]: !filters[shortcut.field] };
}

export function QuickFilters({filters, apply}: {filters:FilterState; apply:(next:FilterState)=>void}) {
  return <div className="coast-filters" role="group" aria-label="Quick filters for saved leads">
    {SHORTCUTS.map(item=><button key={item.field} type="button"
      onClick={()=>apply(toggleShortcut(filters,item))} aria-pressed={Boolean(filters[item.field])}>
      <span aria-hidden="true">{filters[item.field] ? "✓" : "+"}</span>{item.label}
    </button>)}
  </div>;
}

