"use client";
import { useEffect, useState } from "react";
// Start with the safe renderer on SSR/hydration. Height changes from mobile
// browser chrome never toggle the renderer. Desktop retains its original effects.
const QUERY = "(max-width: 767px), (hover: none) and (pointer: coarse), (prefers-reduced-motion: reduce)";
export function useLiteLanding() {
  const [lite, setLite] = useState(true);
  useEffect(() => {
    const query = window.matchMedia(QUERY);
    const sync = () => setLite(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return lite;
}
