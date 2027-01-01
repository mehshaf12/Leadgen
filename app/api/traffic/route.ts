import type { NextRequest } from "next/server";
import { publicPaths, site } from "@/lib/discovery";
import { prisma } from "@/lib/prisma";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";

const pages = new Set([...publicPaths, "/register", "/login", "/dashboard"]);
const sources = new Set(["Direct or unknown", "Google", "Product Hunt", "Instagram", "Other", "Internal"]);
const events = new Set(["page_view", "search_completed", "sign_up", "guide_search", "template_download", "opener_copy"]);
let second = 0;
let writes = 0;

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== site || request.headers.get("sec-fetch-site") === "cross-site")
    return new Response(null, {status: 403});
  if (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1")
    return new Response(null, {status: 204});
  try {
    const data = await readLimitedJson(request, 200);
    if (!data || typeof data !== "object" || Object.keys(data).length !== 3)
      return new Response(null, {status: 400});
    const {path, event, source} = data as Record<string, string>;
    if (!pages.has(path) || !sources.has(source) || !events.has(event) ||
        (event !== "page_view" && source !== "Internal"))
      return new Response(null, {status: 400});
    // Per-process burst guard without creating per-visitor keys.
    const now = Math.floor(Date.now() / 1000);
    if (now !== second) { second = now; writes = 0; }
    if (++writes > 40) return new Response(null, {status: 429});
    await prisma.$executeRaw`
      INSERT INTO "TrafficDaily" ("day", "event", "path", "source", "hits")
      VALUES ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Karachi')::date, ${event}, ${path}, ${source}, 1)
      ON CONFLICT ("day","event","path","source")
      DO UPDATE SET "hits" = "TrafficDaily"."hits" + 1`;
    return new Response(null, {status: 204});
  } catch (error) {
    return new Response(null, {status: error instanceof RequestSecurityError ? error.status : 503});
  }
}
