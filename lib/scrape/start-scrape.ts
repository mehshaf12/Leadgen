import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getLeadUsage } from "@/lib/usage";
import { enforceSecurityRateLimitInTx, SecurityRateLimitError } from "@/lib/security/rate-limit";
import { runMockScrapeJob } from "@/lib/mock-scraper";

export class ScrapeStartError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

// Server-only setting. Preserve the existing shared counter key when raising the cap.
// Missing configuration uses the new default; invalid configuration fails closed.
function globalDailyScrapeLimit(): number {
  const raw = globalThis.process?.env.SCRAPE_GLOBAL_DAILY_LIMIT;
  if (raw === undefined) return 300;
  const limit = Number(raw);
  if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(limit)) {
    throw new Error("Invalid SCRAPE_GLOBAL_DAILY_LIMIT: expected a positive integer");
  }
  return limit;
}

export async function startScrape(args: { userId: string; organizationId: string; keyword: string; location: string; count?: number; proposalId?: string }) {
  const { userId, organizationId, keyword, location, count: requestedCount, proposalId } = args;
  if (requestedCount !== undefined && (!Number.isInteger(requestedCount) || requestedCount < 1 || requestedCount > 20)) throw new ScrapeStartError(400, "INVALID_COUNT", "Only 1–20 leads per scrape are allowed.");
  // SERIALIZABLE transaction ensures that competing job creation and confirmation checks see a consistent state.
  let job;
  try {
    job = await prisma.$transaction(async tx => {
      if (proposalId) {
        const proposal = await tx.chatScrapeProposal.findFirst({ where: { id: proposalId, userId, organizationId } });
        if (!proposal) throw new ScrapeStartError(404, "PROPOSAL_NOT_FOUND", "This proposal was not found.");
        if (proposal.status !== "PENDING") throw new ScrapeStartError(409, "ALREADY_USED", "This proposal was already confirmed or is being processed.");
        if (proposal.expiresAt.getTime() < Date.now()) throw new ScrapeStartError(410, "PROPOSAL_EXPIRED", "This proposal expired. Please create a new one.");
      }
      const org = await tx.organization.findUnique({ where: { id: organizationId }, select: { leadsGenerated: true, leadLimit: true } });
      // Manual scrapes omit a count: choose the smaller of 20 and current
      // allowance within the same serializable transaction as job creation.
      // AI-confirmed scrapes specify a count and must never be silently changed.
      const remaining = org ? Math.max(0, org.leadLimit - org.leadsGenerated) : 0;
      const count = requestedCount === undefined ? Math.min(20, remaining) : requestedCount;
      if (count < 1 || remaining < count) throw new ScrapeStartError(403, "LEAD_LIMIT_REACHED", "Not enough lead slots remain for this request.");
      const activeJobs = await tx.scrapeJob.count({ where: { organizationId, status: { in: ["PENDING", "RUNNING"] } } });
      if (activeJobs >= 4) throw new ScrapeStartError(409, "TOO_MANY_RUNNING_JOBS", "Four searches are already running in your workspace. Wait for one to finish.");
      // Count paid-operation rate slots atomically with the job creation.
      // Failed quota/concurrency/proposal checks must not spend global capacity.
      const globalLimit = globalDailyScrapeLimit();
      let rateScope: "minute" | "day" | "global" = "minute";
      try {
        await enforceSecurityRateLimitInTx(tx, "scrape-org", organizationId, 30, 60_000);
        rateScope = "day";
        await enforceSecurityRateLimitInTx(tx, "scrape-org-day", organizationId, 100, 86_400_000);
        rateScope = "global";
        await enforceSecurityRateLimitInTx(tx, "scrape-global-day", "global", globalLimit, 86_400_000);
      } catch (rateError) {
        if (!(rateError instanceof SecurityRateLimitError)) throw rateError;
        if (rateScope === "minute") throw new ScrapeStartError(429, "SCRAPE_WORKSPACE_MINUTE_LIMIT", "Too many searches in your workspace. Try again in a minute.");
        if (rateScope === "day") throw new ScrapeStartError(429, "SCRAPE_WORKSPACE_DAILY_LIMIT", "Your workspace has reached its 24-hour search limit. Try again later as earlier searches leave the rolling window.");
        throw new ScrapeStartError(429, "SCRAPE_PLATFORM_DAILY_LIMIT", "LeadGen has reached its shared 24-hour search limit. Your lead allowance has not been used by this request. Try again later.");
      }
      if (proposalId) {
        const claimed = await tx.chatScrapeProposal.updateMany({ where: { id: proposalId, userId, organizationId, status: "PENDING", expiresAt: { gt: new Date() } }, data: { status: "EXECUTING", claimedAt: new Date() } });
        if (!claimed.count) throw new ScrapeStartError(409, "ALREADY_USED", "This proposal is no longer available.");
      }
      await tx.organization.update({ where: { id: organizationId }, data: { leadsGenerated: { increment: count } } });
      const created = await tx.scrapeJob.create({ data: { location, keyword, requestedCount: count, reservedCount: count, organizationId, createdById: userId, status: "PENDING" } });
      if (proposalId) await tx.chatScrapeProposal.update({ where: { id: proposalId }, data: { jobId: created.id, status: "COMPLETED" } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 15000 });
  } catch (error) {
    // Prisma serialization contention: don't start a second paid run on uncertainty.
    if (error instanceof ScrapeStartError) throw error;
    if (typeof error === "object" && error && "code" in error && (error as {code?:string}).code === "P2034") throw new ScrapeStartError(409, "RETRY", "Another scrape started at the same time. Please retry.");
    throw error;
  }
  after(() => runMockScrapeJob(job.id));
  const usage = await getLeadUsage(organizationId).catch(() => null);
  return { jobId: job.id, status: job.status, leadsRemaining: usage?.remaining ?? null };
}
