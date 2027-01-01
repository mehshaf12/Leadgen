import { safeScrapeError } from "@/lib/scrape/safe-error-log";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { startScrape, ScrapeStartError } from "@/lib/scrape/start-scrape";

import { manualSearchError } from "@/lib/search-client";

const schema = z.object({
  location: z.string().trim().min(1).max(120),
  keyword: z.string().trim().min(1).max(120),
  manual: z.boolean().optional(),
  // If omitted, the server safely chooses up to 10 available lead slots.
  count: z.number().int().min(1).max(10).optional(),
});
export const maxDuration = 300;
export async function POST(req: NextRequest) {
  try {
    const scope = await chatAccess(true);
    const parsed = schema.safeParse(await readLimitedJson(req, 4096));
    if (!parsed.success) return NextResponse.json({ error: "Invalid location, keyword or lead count.", code: "VALIDATION_FAILED" }, { status: 400 });
    const { manual, keyword, count } = parsed.data;
    let location = parsed.data.location;
    if (manual) {
      const invalid = manualSearchError(location, keyword);
      if (invalid) return NextResponse.json({ error: invalid, code: "VALIDATION_FAILED" }, { status: 400 });
      const { resolveCity } = await import("@/lib/resolve-city");
      const result = await resolveCity(location, scope);
      if ("error" in result) return NextResponse.json({
        error: result.error, code: result.code ?? "CHECK_CITY", options: result.options ?? [],
      }, { status: result.code === "LEAD_LIMIT_REACHED" ? 403 : 422 });
      location = result.location;
    }
    const job = await startScrape({ ...scope, keyword, location, count });
    return NextResponse.json(job, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof RequestSecurityError) return NextResponse.json({ error: e.message, code: "BAD_REQUEST" }, {status: e.status});
    if (e instanceof ChatAccessError) return NextResponse.json({ error: e.message, code: "UNAUTHORIZED" }, { status: e.status });
    if (e instanceof ScrapeStartError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    console.error("[api/scrape] " + safeScrapeError(e));
    return NextResponse.json({ error: "Unable to start scrape. Please try later.", code: "UNEXPECTED" }, { status: 503 });
  }
}
