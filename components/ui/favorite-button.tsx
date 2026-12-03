"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

interface FavoriteButtonProps {
  businessId: string;
  initialFavorited: boolean;
  size?: "sm" | "md";
  className?: string;
  onFavoriteChange?: (businessId: string, isFavorited: boolean) => void;
}

/**
 * Optimistic star toggle: flips instantly, calls the API in the background,
 * and rolls back if the request fails. stopPropagation on click since this
 * is almost always rendered inside a clickable card/row — without it,
 * favoriting a lead would also open its drawer.
 */
export function FavoriteButton({
  businessId,
  initialFavorited,
  size = "md",
  className,
  onFavoriteChange,
}: FavoriteButtonProps) {
  const [isFavorited, setIsFavorited] = useState(initialFavorited);
  const [isPending, setIsPending] = useState(false);

  async function handleClick(event: React.MouseEvent) {
    event.stopPropagation();
    if (isPending) return;

    const next = !isFavorited;
    setIsFavorited(next);
    setIsPending(true);

    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId }),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);

      onFavoriteChange?.(businessId, next);
    } catch (err) {
      console.error("[FavoriteButton] failed to toggle favorite:", err);
      setIsFavorited(!next);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <motion.div
      role="button"
      onClick={handleClick}
      whileTap={{ scale: 0.85 }}
      aria-pressed={isFavorited}
      aria-label={isFavorited ? "Remove from favorites" : "Add to favorites"}
      className={cn(
        "flex items-center justify-center rounded-full transition-colors",
        size === "sm" ? "size-7" : "size-8",
        isFavorited
          ? "bg-accent-violet/15 text-accent-violet"
          : "bg-black/30 text-white/70 hover:text-white",
        className
      )}
    >
      <Star
        className={cn(
          size === "sm" ? "size-3.5" : "size-4",
          isFavorited && "fill-current"
        )}
      />
    </motion.div>
  );
}

