import { randomUUID } from "node:crypto";
import { safeExternalUrl } from "@/lib/security/urls";
import { prisma } from "@/lib/prisma";
import { ApifyClient } from "apify-client";
import { LeadStatus, type Prisma, type ScrapeJob } from "@prisma/client";
import { mapsInput, matchesMapsLocation } from "@/lib/scrape/maps-input";
import { performanceTrace } from "@/lib/server/performance-trace";

import { ambiguousStart } from "@/lib/scrape/job-failure";

const active = ["PENDING", "RUNNING"] as const;
const leaseMs = 120_000;
const recoveryWindow = 24 * 60 * 60_000;

async function settle(job: ScrapeJob, token: string, rows: Prisma.BusinessCreateManyInput[], failure?: string) {
  return prisma.$transaction(async tx => {
    // Fence before writing leads. Losing the lease makes this delivery a no-op.
    const claimed = await tx.scrapeJob.updateMany({
      where: { id: job.id, leaseToken: token, status: "RUNNING" },
      data: { status: failure ? "FAILED" : "COMPLETED", errorMessage: failure ?? null,
        reservedCount: 0, leaseToken: null, completedAt: new Date() },
    });
    if (!claimed.count) return;
    const inserted = rows.length ? (await tx.business.createMany({data: rows, skipDuplicates: true})).count : 0;
    await tx.organization.update({where: {id: job.organizationId},
      data: { leadsGenerated: { decrement: job.reservedCount - inserted } }});
    await tx.scrapeJob.update({where: {id: job.id}, data: {resultCount: inserted}});
    return inserted;
  });
}

export async function runMockScrapeJob(jobId: string) {
  const token = randomUUID();
  const trace = performanceTrace("scrape_worker");
  const now = new Date();
  const [job] = await prisma.scrapeJob.updateManyAndReturn({
    where: { id: jobId, status: {in: [...active]}, nextAttemptAt: {lte: now} },
    data: { status: "RUNNING", leaseToken: token, nextAttemptAt: new Date(+now + leaseMs) },
  });
  if (!job) return;
  trace.mark("job_start");
  trace.count("requested", job.requestedCount);
  trace.count("reserved", job.reservedCount);
  const owner = {id: job.id, leaseToken: token, status: "RUNNING" as const};
  let outcome: "success" | "failed" | "not_completed" | "ambiguous_start" = "not_completed";
  try {
    if (job.startIntentAt && !job.providerRunId) {
      // A previous worker could have sent the paid POST and lost its response.
      await settle(job, token, [], ambiguousStart);
      console.warn("[scrape_worker] ambiguous provider start closed");
      outcome = "ambiguous_start";
      return;
    }
    if (!process.env.APIFY_API_TOKEN && job.providerRunId && +now - +job.createdAt <= recoveryWindow) return;
    if (+now - +job.createdAt > recoveryWindow || !process.env.APIFY_API_TOKEN) {
      await settle(job, token, [], "Search unavailable. Allowance released.");
      outcome = "failed";
      return;
    }
    const client = new ApifyClient({ token: process.env.APIFY_API_TOKEN, maxRetries: 0 });
    let runId = job.providerRunId;
    if (!runId) {
      const authorized = await prisma.user.count({where: {id: job.createdById, organizationId: job.organizationId, disabledAt: null}});
      if (!authorized) {
        await settle(job, token, [], "Account unavailable. Allowance released.");
        outcome = "failed";
        return;
      }
      const input = mapsInput(job.keyword, job.location, job.reservedCount);
      const intent = await prisma.scrapeJob.updateMany({where: {...owner, startIntentAt: null},
        data: {startIntentAt: now, startedAt: now}});
      if (!intent.count) return;
      const started = await trace.measure("actor_start", () => client.actor("compass/google-maps-extractor").start(input, {
        runTimeoutSecs: 300, restartOnError: false, maxItems: job.reservedCount,
      }));
      runId = started.id;
      const saved = await prisma.scrapeJob.updateMany({where: owner, data: {providerRunId: runId}});
      if (!saved.count) return;
    }
    const knownRun = client.run(runId);
    const run = await trace.measure("actor_poll", () => knownRun.waitForFinish({waitSecs: 30}));
    if (run.status === "SUCCEEDED") {
      const {items} = await trace.measure("dataset_read", () => client.dataset(run.defaultDatasetId).listItems({limit: job.reservedCount}));
      trace.count("fetched", items.length);
      const rows = formatBusinesses(items.slice(0, job.reservedCount), job);
      trace.mark("format");
      const inserted = await trace.measure("db_commit", () => settle(job, token, rows));
      if (inserted === undefined) return;
      trace.count("inserted", inserted);
      outcome = "success";
    } else if (["FAILED","TIMED-OUT","ABORTED"].includes(run.status)) {
      await settle(job, token, [], "Provider search failed. Allowance released.");
      outcome = "failed";
    } else {
      await prisma.scrapeJob.updateMany({where: owner, data: {leaseToken: null, nextAttemptAt: new Date(Date.now()+5000)}});
    }
  } catch {
    // Durable intent and run ID decide the next action after lease expiration.
    console.warn("[scrape_worker] reconciliation required");
  } finally {
    trace.finish(outcome);
  }
}

/** Only recover due jobs, and allow the original start callback its existing lease window. */
export function canRecoverExistingScrape(job: Pick<ScrapeJob, "status" | "nextAttemptAt" | "providerRunId" | "startIntentAt" | "createdAt">, now = new Date()) {
  return (job.status === "PENDING" || job.status === "RUNNING") && job.nextAttemptAt <= now &&
    Boolean(job.providerRunId || job.startIntentAt || +now - +job.createdAt >= leaseMs);
}

/** Recover an existing job without starting an Actor or replaying a paid request.
 * A live worker owns its lease; an expired lease can be fenced off atomically.
 */
export async function recoverExistingScrape(jobId: string, organizationId: string, cancel = false): Promise<"settled" | "busy" | "pending" | "unconfirmed"> {
  const token = randomUUID();
  const now = new Date();
  const [job] = await prisma.scrapeJob.updateManyAndReturn({
    where: { id: jobId, organizationId, status: { in: [...active] }, nextAttemptAt: { lte: now },
      // Give the original start callback the existing lease window before closing an unstarted job.
      ...(cancel ? {} : { OR: [{ providerRunId: { not: null } }, { startIntentAt: { not: null } }, { createdAt: { lte: new Date(+now - leaseMs) } }] }) },
    data: { status: "RUNNING", leaseToken: token, nextAttemptAt: new Date(+now + leaseMs) },
  });
  if (!job) return "busy";
  const owner = { id: job.id, leaseToken: token, status: "RUNNING" as const };
  try {
    if (!job.providerRunId) {
      // An intent without a run ID may correspond to a paid request whose response was lost.
      // Follow the existing reconciliation policy; never start another run.
      const result = await settle(job, token, [], job.startIntentAt ? ambiguousStart : cancel ? "Search cancelled before provider start. Allowance released." : "Search did not start. Allowance released.");
      return result === undefined ? "busy" : "settled";
    }
    if (!process.env.APIFY_API_TOKEN) return "unconfirmed";
    const client = new ApifyClient({ token: process.env.APIFY_API_TOKEN, maxRetries: 0 });
    const runClient = client.run(job.providerRunId);
    let run = await runClient.get();
    if (!run) return "unconfirmed";
    if (cancel && ["READY", "RUNNING"].includes(run.status)) {
      // Explicit administrator action only. ABORTING is not a terminal status.
      await runClient.abort();
      run = await runClient.get();
      if (!run) return "unconfirmed";
    }
    if (run.status === "SUCCEEDED") {
      const { items } = await client.dataset(run.defaultDatasetId).listItems({ limit: job.reservedCount });
      const rows = formatBusinesses(items.slice(0, job.reservedCount), job);
      const result = await settle(job, token, rows);
      return result === undefined ? "busy" : "settled";
    }
    if (["FAILED", "TIMED-OUT", "ABORTED"].includes(run.status)) {
      const result = await settle(job, token, [], "Provider search failed or was cancelled. Allowance released.");
      return result === undefined ? "busy" : "settled";
    }
    return "pending";
  } catch {
    console.warn("[scrape_worker] existing run recovery unconfirmed");
    return "unconfirmed";
  } finally {
    // If settlement committed, its fence is already gone. Otherwise allow a later check.
    // A newer owner's lease must never be cleared by this request.
    await prisma.scrapeJob.updateMany({ where: owner, data: { leaseToken: null, nextAttemptAt: new Date(Date.now() + 5000) } }).catch(() => {});
  }
}

export async function reconcileScrapes() {
  const due = await prisma.scrapeJob.findMany({where: {status: {in: [...active]}, nextAttemptAt: {lte: new Date()}},
    orderBy: {nextAttemptAt: "asc"}, take: 4, select: {id: true}});
  await Promise.all(due.map(job => runMockScrapeJob(job.id)));
  return due.length;
}

function formatBusinesses(items: Record<string, unknown>[], job: ScrapeJob) {
  const formatted = items.filter(lead => matchesMapsLocation(lead, job.location)).map((lead: any) => ({
    name: lead.title || "Unknown Business",
    category: lead.categoryName || "Uncategorized",
    address: lead.address || "No address provided",
    city: lead.city || "Unknown",
    country: lead.countryCode || "Unknown",
    phone: lead.phone || null,
    website: safeExternalUrl(lead.website),
    email: null,
    image: safeExternalUrl(lead.imageUrl || (Array.isArray(lead.imageUrls) ? lead.imageUrls[0] : null)),
    latitude: lead.location?.lat ?? null,
    longitude: lead.location?.lng ?? null,
    rating: lead.totalScore || 0,
    reviewCount: lead.reviewsCount || 0,
    status: LeadStatus.NEW,
    source: "apify_google_maps",
    sourcePlaceId: typeof lead.placeId === "string" && lead.placeId.length <= 255 ? lead.placeId : null,
    organizationId: job.organizationId,
    scrapeJobId: job.id,
  }));

  return formatted;
}
