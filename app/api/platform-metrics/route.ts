import { NextResponse } from "next/server";
import { getPlatformMetrics } from "@/lib/server/platform-metrics";

// Public read-only aggregates only; no session, personal records or user inputs.
export async function GET() {
  try {
    return NextResponse.json(await getPlatformMetrics(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Statistics temporarily unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
