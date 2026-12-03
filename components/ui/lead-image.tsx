"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { safeExternalUrl } from "@/lib/security/urls";
import { CategoryVisual } from "@/components/ui/category-visual";

interface LeadImageProps {
  src: string | null;
  alt: string;
  category: string;
  className?: string;
  iconClassName?: string;
}

/**
 * Shows a real photo when one loads successfully, otherwise falls back to
 * CategoryVisual — both when there's no URL at all, and when a URL exists
 * but fails to load (Google-hosted photo URLs sometimes reject requests
 * based on the browser's Referer header; no-referrer avoids that, and the
 * onError fallback catches anything that still fails).
 */
export function LeadImage({
  src,
  alt,
  category,
  className,
  iconClassName,
}: LeadImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const safeSrc = safeExternalUrl(src);
  if (!safeSrc || failedSrc === safeSrc) {
    return (
      <CategoryVisual
        category={category}
        className={className}
        iconClassName={iconClassName}
      />
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(safeSrc)}
      className={cn("object-cover", className)}
    />
  );
}