"use client";

import { useEffect, useState, type RefObject } from "react";

// Initialize expensive renderers shortly before they enter the viewport.
// Once initialized, each renderer owns its visibility/pause lifecycle.
export function useNearViewport(ref: RefObject<HTMLElement | null>, margin = "400px") {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    const element = ref.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        observer.disconnect();
        setReady(true);
      }
    }, { rootMargin: margin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, margin, ready]);
  return ready;
}
