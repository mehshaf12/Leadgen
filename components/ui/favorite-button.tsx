"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { createFavoriteStore } from "@/lib/favorite-store";

const Favorites = createContext<ReturnType<typeof createFavoriteStore> | null>(null);

async function writeFavorite(businessId: string, favorited: boolean) {
  const res = await fetch("/api/favorites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ businessId, favorited })
  });
  if (!res.ok) throw new Error(res.status === 429 ? "rate-limit" : "favorite");
  const data: { favorited: boolean } = await res.json();
  return data.favorited;
}

export function FavoriteProvider({ children }: { children: ReactNode }) {
  const [error, setError] = useState<{ text: string } | null>(null);
  const [store] = useState(() => createFavoriteStore(writeFavorite, text => setError({ text })));
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(timer);
  }, [error]);
  return <Favorites.Provider value={store}>
    {children}
    {error && <div className="favorite-error" role="alert">{error.text}</div>}
  </Favorites.Provider>;
}

export function useFavoriteStore() {
  const store = useContext(Favorites);
  if (!store) throw new Error("A dashboard favorite requires FavoriteProvider");
  return store;
}

interface FavoriteButtonProps {
  businessId: string;
  initialFavorited: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function FavoriteButton({ businessId, initialFavorited, size = "md", className }: FavoriteButtonProps) {
  const store = useFavoriteStore();
  const read = () => store.read(businessId, initialFavorited);
  const active = useSyncExternalStore(store.subscribe, read, () => initialFavorited);
  const pending = useSyncExternalStore(store.subscribe, () => store.pending(businessId), () => false);
  return (
    <button
      type="button"
      onPointerDown={event => event.stopPropagation()}
      onClick={event => {
        event.stopPropagation();
        store.set(businessId, initialFavorited, !read());
      }}
      aria-pressed={active}
      aria-busy={pending}
      aria-label={active ? "Remove from favorites" : "Add to favorites"}
      className={cn("lead-star inline-flex shrink-0 items-center justify-center rounded-full", size === "sm" ? "size-7" : "size-8", className)}
    >
      <Star aria-hidden="true" className={cn(size === "sm" ? "size-3.5" : "size-4", active && "fill-current")} />
    </button>
  );
}

