import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "LeadGen",
    short_name: "LeadGen",
    description: "Find, enrich, and manage B2B leads in your workspace.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0b101c",
    theme_color: "#0b101c",
    lang: "en",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Open workspace", short_name: "Workspace", url: "/dashboard", icons: [{ src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
