"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { BusinessDTO } from "@/lib/types";

interface UseBusinessesResult {
  data: BusinessDTO[];
  isLoading: boolean;
  isInitialLoad: boolean;
  error: string | null;
  hasMore: boolean;
  sentinelRef: React.RefCallback<HTMLDivElement>;
  loadMore: () => void;
}

/**
 * Loads unfiltered businesses in pages. Display filters deliberately do not
 * belong here: changing a rating/category/contact filter must never reload
 * the database list or start a scrape job.
 */
export function useBusinesses(refreshToken: number): UseBusinessesResult {
  const [data, setData] = useState<BusinessDTO[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const sentinelRef = useCallback((node: HTMLDivElement | null) => { setSentinel(node); }, []);

  const cursorRef = useRef<string | null>(null);
  const loadingRef = useRef(false);
  const requestVersionRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);

  const loadPage = useCallback(async (reset: boolean, version: number) => {
    if (loadingRef.current) return;

    loadingRef.current = true;
    setIsLoading(true);
    setError(null);

    const controller = new AbortController();
    controllerRef.current = controller;
    const timeout = setTimeout(() => controller.abort(), 30_000);

    try {
      const params = new URLSearchParams();
      const cursor = reset ? null : cursorRef.current;
      if (cursor) params.set("cursor", cursor);

      const query = params.toString();
      const res = await fetch(`/api/businesses${query ? `?${query}` : ""}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Request failed with status ${res.status}`);

      const json: { items: BusinessDTO[]; nextCursor: string | null } = await res.json();
      if (version !== requestVersionRef.current) return;
      if (controller.signal.aborted) throw new Error("Loading leads timed out");

      setData((previous) => {
        const combined = reset ? json.items : [...previous, ...json.items];
        return Array.from(new Map(combined.map((business) => [business.id, business])).values());
      });
      cursorRef.current = json.nextCursor;
      setHasMore(Boolean(json.nextCursor));
    } catch (err) {
      if (version !== requestVersionRef.current) return;
      console.error("[useBusinesses] failed to load businesses:", err);
      setError("Could not load businesses. Please try again.");
    } finally {
      clearTimeout(timeout);
      if (version === requestVersionRef.current) {
        loadingRef.current = false;
        setIsLoading(false);
      }
    }
  }, []);

  // Reset the list only after an explicit scrape completion/refresh, never
  // when local display filters change.
  useEffect(() => {
    const version = ++requestVersionRef.current;
    controllerRef.current?.abort();
    loadingRef.current = false;
    cursorRef.current = null;
    setData([]);
    setHasMore(true);
    setError(null);
    setIsLoading(false);
    void loadPage(true, version);

    return () => {
      if (requestVersionRef.current === version) {
        requestVersionRef.current += 1;
        controllerRef.current?.abort();
        loadingRef.current = false;
      }
    };
  }, [refreshToken, loadPage]);

  useEffect(() => {
    // Reconnect if switching grid/table replaces the sentinel. Do not retry
    // failed requests on every intersection/render; the user can retry instead.
    if (!sentinel || error || !hasMore || isLoading || !cursorRef.current) return;
    if (typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !isLoading) {
          void loadPage(false, requestVersionRef.current);
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinel, error, hasMore, isLoading, loadPage]);

  const loadMore = useCallback(() => {
    if (!loadingRef.current && hasMore && (cursorRef.current || error)) {
      void loadPage(!cursorRef.current, requestVersionRef.current);
    }
  }, [hasMore, error, loadPage]);

  const isInitialLoad = isLoading && data.length === 0;

  return { data, isLoading, isInitialLoad, error, hasMore, sentinelRef, loadMore };
}
