import { jobFailureMessage } from "@/lib/scrape/job-failure";
import { after, NextRequest, NextResponse } from "next/server";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { prisma } from "@/lib/prisma";
import { getLeadUsage } from "@/lib/usage";
import { canRecoverExistingScrape, recoverExistingScrape } from "@/lib/mock-scraper";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const { organizationId } = await chatAccess();
    const jobId = request.nextUrl.searchParams.get("jobId");
    if (jobId && !/^c[a-z0-9]{10,35}$/i.test(jobId)) {
      return NextResponse.json({ error: "Invalid job ID" }, { status: 400 });
    }
    const jobs = await prisma.scrapeJob.findMany({
      where: { organizationId, ...(jobId ? { id: jobId } : {}) },
      orderBy: { createdAt: "desc" },
      take: jobId ? 1 : 5,
      select: { id: true, status: true, keyword: true, location: true, requestedCount: true,
        resultCount: true, errorMessage: true, createdAt: true, updatedAt: true, completedAt: true, startedAt: true, nextAttemptAt: true, providerRunId: true, startIntentAt: true },
    });
    if (jobId && !jobs.length) return NextResponse.json({ error: "Job not found" }, { status: 404 });
    const due = jobs.filter(job => canRecoverExistingScrape(job));
    if (due.length) {
      try { after(async () => { await Promise.all(due.map(job => recoverExistingScrape(job.id, organizationId).catch(() => {}))); }); }
      catch { console.warn("[chat/job-status] recovery scheduling unavailable"); }
    }
    const usage = await getLeadUsage(organizationId);
    return NextResponse.json({
      jobs: jobs.map(({ nextAttemptAt, providerRunId, startIntentAt, ...job }) => ({
        ...job,
        // Do not leak raw provider errors to the UI; log them on the server.
        errorMessage: jobFailureMessage(job.status, job.errorMessage),
        stale: (job.status === "RUNNING" || job.status === "PENDING") && Date.now() - job.updatedAt.getTime() > 15 * 60_000,
      })),
      usage,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ChatAccessError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[chat/job-status]");
    return NextResponse.json({ error: "Unable to check job status right now." }, { status: 503 });
  }
}
