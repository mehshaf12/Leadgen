import type { MetadataRoute } from "next";
import { publicPaths, site } from "@/lib/discovery";

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPaths.map(path => ({ url: new URL(path, site).href }));
}
