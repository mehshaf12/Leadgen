import { safeScrapeError } from "@/lib/scrape/safe-error-log";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { startScrape, ScrapeStartError } from "@/lib/scrape/start-scrape";

const schema = z.object({
  location: z.string().trim().min(1).max(120),
  keyword: z.string().trim().min(1).max(120),
  // If omitted, the server safely chooses up to 10 available lead slots.
  count: z.number().int().min(1).max(10).optional(),
});
export const maxDuration = 300;
export async function POST(req: NextRequest) {
  try {
    const scope = await chatAccess(true);
    const parsed = schema.safeParse(await readLimitedJson(req, 4096));
    if (!parsed.success) return NextResponse.json({ error: "Invalid location, keyword or lead count.", code: "VALIDATION_FAILED" }, { status: 400 });
    const job = await startScrape({ ...scope, ...parsed.data, count: parsed.data.count });
    return NextResponse.json(job, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof RequestSecurityError) return NextResponse.json({ error: e.message, code: "BAD_REQUEST" }, {status: e.status});
    if (e instanceof ChatAccessError) return NextResponse.json({ error: e.message, code: "UNAUTHORIZED" }, { status: e.status });
    if (e instanceof ScrapeStartError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    console.error("[api/scrape] " + safeScrapeError(e));
    return NextResponse.json({ error: "Unable to start scrape. Please try later.", code: "UNEXPECTED" }, { status: 503 });
  }
}
