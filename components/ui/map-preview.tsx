"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap } from "leaflet";
import { Navigation } from "lucide-react";
import "leaflet/dist/leaflet.css";

import { Button } from "@/components/ui/button";

interface MapPreviewProps {
  latitude: number | null;
  longitude: number | null;
  address: string;
}

/**
 * Small non-interactive Leaflet map (dragging/zoom disabled — this is a
 * preview, not a full map) using OpenStreetMap's own tile servers directly.
 * No API key needed. Leaflet is imported dynamically inside useEffect since
 * it touches `window`, which doesn't exist during server-side rendering.
 */
export function MapPreview({ latitude, longitude, address }: MapPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<LeafletMap | null>(null);
  const hasCoords = latitude !== null && longitude !== null;

  useEffect(() => {
    if (!hasCoords || !containerRef.current) return;

    let cancelled = false;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      // Leaflet's default marker icon paths break under Next.js bundlers —
      // pointing them at the CDN sidesteps that entirely.
      const icon = L.icon({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl:
          "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
        iconSize: [25, 41],
        iconAnchor: [12, 41],
      });

      const map = L.map(containerRef.current, {
        center: [latitude as number, longitude as number],
        zoom: 15,
        zoomControl: false,
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap contributors",
      }).addTo(map);

      L.marker([latitude as number, longitude as number], { icon }).addTo(map);

      mapInstanceRef.current = map;
    })();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [hasCoords, latitude, longitude]);

  const directionsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="h-36 w-full overflow-hidden rounded-xl border border-border bg-muted">
        {hasCoords ? (
          <div ref={containerRef} className="h-full w-full" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
            Map preview unavailable
          </div>
        )}
      </div>
      <Button asChild size="sm" variant="outline" className="w-full gap-1.5">
        <a href={directionsUrl} target="_blank" rel="noreferrer">
          <Navigation className="size-3.5" />
          Get directions
        </a>
      </Button>
    </div>
  );
}