"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { publicPaths, site } from "@/lib/discovery";

const key = "leadgen:analytics";
const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "G-T86F6E32Z3";
const enabled = !!id && /^G-[A-Z0-9]+$/.test(id);
type AnalyticsWindow = Window & { dataLayer?: IArguments[]; gtag?: (...args: unknown[]) => void };
function allowed() {
  try { return enabled && location.origin === site && localStorage.getItem(key) === "yes"; }
  catch { return false; }
}

export function record(event: "sign_up" | "search_completed" | "page_view" | "guide_search" | "template_download" | "opener_copy") {
  try { send(event); } catch { /* Never interrupt signup or search for telemetry. */ }
}

function send(event: string) {
  if (!allowed()) return;
  const path = location.pathname;
  if (![...publicPaths, "/register", "/login", "/dashboard"].includes(path)) return;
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
    if (last.current === path) return;
    last.current = path;
    record("page_view");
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
  if (!enabled || location.origin !== site) return null;
  try { return localStorage.getItem(key) || "ask"; } catch { return null; }
}

export function AnalyticsChoice() {
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  if (!choice) return null;
  function choose(value: string) {
    try { localStorage.setItem(key, value); } catch { return; }
    window.dispatchEvent(new Event(key));
    if (value === "yes") record("page_view");
    else if (choice === "yes") location.reload();
  }
  return <div className="mx-auto mt-6 max-w-3xl text-center text-sm text-[#b7cbdc]">
    {choice === "ask" && <p>Allow Google Analytics cookies to measure visits, signups, searches and use of free tools?</p>}
    {choice !== "yes" && <button className="p-3 underline" onClick={() => choose("yes")}>Allow analytics</button>}
    {choice !== "no" && <button className="p-3 underline" onClick={() => choose("no")}>{choice === "yes" ? "Disable analytics" : "Decline"}</button>}
  </div>;
}
