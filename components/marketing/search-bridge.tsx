"use client";

import type { FormEvent } from "react";

type SearchDraft = { location: string; keyword: string };

export function rememberDraft(draft: SearchDraft) {
  try {
    sessionStorage.setItem("leadgen:search-draft", JSON.stringify({ ...draft, created: Date.now() }));
  } catch {
    // The dashboard can still read the query string for an authenticated visit.
  }
}

export function openSearch(keyword: string, location = "") {
  const dialog = document.querySelector<HTMLDialogElement>("#city-search");
  const form = dialog?.querySelector("form");
  if (!form || !dialog) return;
  const city = form.elements.namedItem("location") as HTMLInputElement;
  const niche = form.elements.namedItem("keyword") as HTMLInputElement;
  city.value = location;
  niche.value = keyword;
  dialog.showModal();
  city.focus();
  city.select();
}

export function SearchBridge({ isAuthenticated }: { isAuthenticated: boolean }) {
  function review(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const city = form.elements.namedItem("location") as HTMLInputElement;
    const niche = form.elements.namedItem("keyword") as HTMLInputElement;
    city.value = city.value.trim();
    niche.value = niche.value.trim();
    if (!form.reportValidity()) { event.preventDefault(); return; }
    rememberDraft({ location: city.value, keyword: niche.value });
  }
  return <dialog id="city-search" aria-labelledby="search-title" className="coast-sheet"
    onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
    <form action="/dashboard" method="get" onSubmit={review}>
      <div className="coast-sheet-top"><span>LeadGen / Dashboard</span>
        <button type="button" aria-label="Close search" onClick={e => e.currentTarget.closest("dialog")?.close()}>×</button>
      </div>
      <h2 id="search-title">Where <em>next?</em></h2>
      <p>Choose any city or area. You can edit both fields in your dashboard before running a search.</p>
      <label>City or area<input name="location" placeholder="e.g. Manchester, UK" autoComplete="off" required maxLength={120} /></label>
      <label>Business type<input name="keyword" placeholder="e.g. Interior designers" required maxLength={120} /></label>
      <button className="coast-solid" type="submit">{isAuthenticated ? "Review in dashboard" : "Sign in to continue"} <span>↗</span></button>
      <small>No credits used until you run the search.</small>
    </form>
  </dialog>;
}

