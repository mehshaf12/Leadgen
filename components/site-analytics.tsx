"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { publicPaths, site } from "@/lib/discovery";

const key = "leadgen:analytics";
const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "G-T86F6E32Z3";
const enabled = !!id && /^G-[A-Z0-9]+$/.test(id);
type AnalyticsWindow = Window & { dataLayer?: IArguments[]; gtag?: (...args: unknown[]) => void };

function optedOut() {
  return typeof navigator !== "undefined" && (navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
}

// Categorize only the initial landing. Never transmit the URL, query or referrer.
function landingSource() {
  const query = new URLSearchParams(location.search);
  const source = (query.get("utm_source") || query.get("ref") || "").toLowerCase();
  const host = document.referrer ? new URL(document.referrer).hostname : "";
  if (source === "producthunt" || /(^|\.)producthunt\.com$/.test(host)) return "Product Hunt";
  if (source === "instagram" || /(^|\.)instagram\.com$/.test(host)) return "Instagram";
  if (source === "google" || /(^|\.)google\.com$/.test(host)) return "Google";
  if (host === location.hostname) return "Internal";
  return host || source ? "Other" : "Direct or unknown";
}

export function record(event: "sign_up" | "search_completed" | "page_view" | "guide_search" | "template_download" | "opener_copy", landing = false) {
  try {
    const path = location.pathname;
    if (location.origin !== site || optedOut() ||
        ![...publicPaths, "/register", "/login", "/dashboard"].includes(path)) return;
    const choice = readChoice();
    if (choice === "no" || !choice) return;
    if (typeof fetch === "function") {
      const source = landing && event === "page_view" ? landingSource() : "Internal";
      void fetch("/api/traffic", {
        method: "POST", credentials: "omit", referrerPolicy: "origin",
        cache: "no-store", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({event, path, source}),
      }).catch(() => {});
    }
    if (enabled && choice === "yes") sendGoogle(event, path);
  } catch { /* Never interrupt the site for metrics. */ }
}

function sendGoogle(event: string, path: string) {
  const w = window as AnalyticsWindow;
  if (!w.gtag) {
    w.dataLayer = w.dataLayer || [];
    // Google tag uses the arguments object for its command queue.
    // eslint-disable-next-line prefer-rest-params
    w.gtag = function () { w.dataLayer?.push(arguments); };
    w.gtag("js", new Date());
    w.gtag("config", id, { send_page_view: false, allow_google_signals: false,
      allow_ad_personalization_signals: false, page_location: site + path, page_referrer: "" });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.append(script);
  }
  w.gtag("event", event, { page_location: site + path, page_referrer: "", page_title: path });
}

export function SiteAnalytics() {
  const path = usePathname();
  const last = useRef("");
  useEffect(() => {
    function sync(event: StorageEvent) {
      if ((event.key === key || event.key === null) && (window as AnalyticsWindow).gtag && readChoice() !== "yes") location.reload();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (last.current === path) return;
    const landing = !last.current;
    last.current = path;
    record("page_view", landing);
  }, [path]);
  return null;
}

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(key, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(key, notify);
  };
}

function readChoice() {
  if (location.origin !== site) return null;
  try { return localStorage.getItem(key) || "ask"; } catch { return null; }
}

export function AnalyticsChoice() {
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  if (!choice) return null;
  function choose(value: "yes" | "no" | "ask") {
    try { localStorage.setItem(key, value); } catch { return; }
    window.dispatchEvent(new Event(key));
    if (choice === "yes" && value !== "yes") location.reload();
  }
  return <details className="mx-auto my-3 max-w-lg text-center text-sm text-[#b7cbdc]">
    <summary className="cursor-pointer py-2">Privacy</summary>
    <p className="leading-relaxed">LeadGen counts page views and actions by day without visitor IDs.
      Google Analytics uses cookies only if you opt in. Changes apply to this browser.</p>
    {optedOut() ? <p>Analytics is off because of your browser settings.</p> :
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {(["no","ask","yes"] as const).map((value, i) =>
          value === "yes" && !enabled ? null :
            <button key={value} type="button" aria-pressed={choice === value}
              className="rounded-lg p-3 underline aria-pressed:bg-white/10 aria-pressed:no-underline"
              onClick={() => choose(value)}>{["Off", "Counts only", "Allow Google Analytics"][i]}</button>)}
      </div>}
  </details>;
}
