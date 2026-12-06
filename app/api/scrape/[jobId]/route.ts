import { jobFailureMessage } from "@/lib/scrape/job-failure";
import { after, NextRequest, NextResponse } from "next/server";

import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { prisma } from "@/lib/prisma";
import { canRecoverExistingScrape, recoverExistingScrape } from "@/lib/mock-scraper";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { organizationId } = await chatAccess(true);

    const { jobId } = await params;

    const job = await prisma.scrapeJob.findFirst({
      where: {
        id: jobId,
        organizationId,
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (canRecoverExistingScrape(job)) {
      try { after(async () => { await recoverExistingScrape(job.id, organizationId).catch(() => {}); }); }
      catch { console.warn("[scrape/status] recovery scheduling unavailable"); }
    }

    return NextResponse.json({
      id: job.id,
      status: job.status,
      resultCount: job.resultCount,
      errorMessage: jobFailureMessage(job.status, job.errorMessage),
      location: job.location,
      keyword: job.keyword,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ChatAccessError) return NextResponse.json({ error: "Unauthorized" }, {status: error.status});
    console.error("[api/scrape/:jobId] GET error");
    return NextResponse.json(
      { error: "Failed to fetch job status" },
      { status: 500 }
    );
  }
}
