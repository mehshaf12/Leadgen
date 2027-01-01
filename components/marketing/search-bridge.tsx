"use client";

import { CityOptions } from "@/components/city-options";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { manualSearchError, searchJson } from "@/lib/search-client";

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
  const router = useRouter();
  const cityInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [choices, setChoices] = useState<string[]>([]);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        if (pending.current) setError("Check Recent activity before starting another search.");
        pending.current = false;
        setBusy(false);
      }
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  async function review(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const city = form.elements.namedItem("location") as HTMLInputElement;
    const niche = form.elements.namedItem("keyword") as HTMLInputElement;
    city.value = city.value.trim();
    niche.value = niche.value.trim();
    if (!form.reportValidity()) { event.preventDefault(); return; }
    const draft = { location: city.value, keyword: niche.value };
    if (!isAuthenticated) {
      rememberDraft(draft);
      return;
    }
    event.preventDefault();
    if (pending.current) return;
    const invalid = manualSearchError(draft.location, draft.keyword);
    if (invalid) { setError(invalid); return; }
    pending.current = true;
    setQuery("");
    setChoices([]);
    setBusy(true);
    setError("");
    try {
      // Only the explicit click can spend credits. The dashboard only observes this job.
      const { response, body } = await searchJson("/api/scrape", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, manual: true }),
      }, 45_000);
      if (response.status === 401) {
        rememberDraft(draft);
        router.push("/login");
        return;
      }
      if (!response.ok && response.status < 500) {
        if (Array.isArray(body?.options)) setChoices(body.options);
        setError(typeof body?.error === "string" ? body.error : "Could not start the search.");
      } else {
        if (!response.ok || typeof body?.jobId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(body.jobId)) throw Error("Unconfirmed");
        router.push("/dashboard#search-job=" + body.jobId);
        return;
      }
    } catch {
      setError("Couldn’t confirm the search started. Check Recent activity before trying again.");
    }
    pending.current = false;
    setBusy(false);
  }
  return <dialog id="city-search" aria-labelledby="search-title" className="coast-sheet"
    onClose={() => { setError(""); setChoices([]); setQuery(""); }} onCancel={e => { if (busy) e.preventDefault(); }}
    onClick={e => { if (!busy && e.target === e.currentTarget) e.currentTarget.close(); }}>
    <form action="/dashboard" method="get" onSubmit={review}>
      <div className="coast-sheet-top"><span>LeadGen / Dashboard</span>
        <button type="button" disabled={busy} aria-label="Close search" onClick={e => e.currentTarget.closest("dialog")?.close()}>×</button>
      </div>
      <h2 id="search-title">Where <em>next?</em></h2>
      <p>Enter a city or area and the type of business you want to find.</p>
      <label>City or area<input ref={cityInput} name="location"
        onChange={e => { setQuery(e.target.value); setError(""); setChoices([]); }}
        onKeyDown={e => { if (e.key === "Escape" && query) { e.preventDefault(); setQuery(""); } }} placeholder="e.g. Manchester, UK" autoComplete="off" required maxLength={120} readOnly={busy} /></label>
      {!busy && <CityOptions query={query} options={choices} pick={city => {
        if (cityInput.current) cityInput.current.value = city;
        setChoices([]); setQuery(""); setError("");
      }} />}
      <label>Business type<input name="keyword" placeholder="e.g. Interior designers" required maxLength={120} readOnly={busy} /></label>
      <button className="coast-solid" type="submit" disabled={busy}>{busy ? "Starting search…" : isAuthenticated ? "Search in dashboard" : "Sign in to continue"} <span>↗</span></button>
      <small>{isAuthenticated ? "Starts immediately and uses up to 10 of your remaining leads." : "Review your search after signing in. No credits used yet."}</small>
      {error && <p role="alert">{error} <a className="underline" href="/dashboard">Open dashboard</a></p>}
    </form>
  </dialog>;
}

