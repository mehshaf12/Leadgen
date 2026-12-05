"use client";

import { useEffect, useSyncExternalStore } from "react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type InstallState = { prompt: InstallPromptEvent | null; installed: boolean };
const initialState: InstallState = { prompt: null, installed: false };
let state = initialState;
const subscribers = new Set<() => void>();

function publish(next: InstallState) {
  state = next;
  subscribers.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}
function getSnapshot() { return state; }
function getServerSnapshot() { return initialState; }

export function usePwaInstall() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export async function requestPwaInstall() {
  const prompt = state.prompt;
  if (!prompt) return "unavailable" as const;
  // The browser event is single-use. Invoke only in the click handler.
  publish({ ...state, prompt: null });
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    return choice.outcome;
  } catch {
    return "unavailable" as const;
  }
}

/** Root-only, nonvisual browser integration. No auth or application state. */
export function PwaRuntime() {
  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const standalone = () => media.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const syncDisplay = () => publish({ ...state, installed: standalone() });
    syncDisplay();

    const onPrompt = (event: Event) => {
      // Defer the optional automatic prompt; the browser menu/address-bar
      // installation stays available on every page.
      if (!standalone()) {
        event.preventDefault();
        publish({ prompt: event as InstallPromptEvent, installed: false });
      }
    };
    const onInstalled = () => publish({ prompt: null, installed: true });
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    media.addEventListener?.("change", syncDisplay);

    // Avoid controlling Next.js hot-reload traffic in development. If a browser
    // denies registration, the normal website must continue unaffected.
    if (process.env.NODE_ENV === "production" && window.isSecureContext && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => console.warn("[pwa] Offline support unavailable in this browser"));
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      media.removeEventListener?.("change", syncDisplay);
    };
  }, []);
  return null;
}
