import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getLeadUsage } from "@/lib/usage";
import { enforceSecurityRateLimitInTx, SecurityRateLimitError } from "@/lib/security/rate-limit";
import { runMockScrapeJob } from "@/lib/mock-scraper";
import { manualSearchError, normalizeSearchCity } from "@/lib/search-client";

export class ScrapeStartError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export async function startScrape(args: { userId: string; organizationId: string; keyword: string; location: string; count?: number; proposalId?: string }) {
  const { userId, organizationId, keyword, location, count: requestedCount, proposalId } = args;
  if (requestedCount !== undefined && (!Number.isInteger(requestedCount) || requestedCount < 1 || requestedCount > 10)) throw new ScrapeStartError(400, "INVALID_COUNT", "Only 1–10 leads per scrape are allowed.");
  const validation = manualSearchError(location, keyword);
  if (validation) throw new ScrapeStartError(400, "VALIDATION_FAILED", validation);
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
      // Manual scrapes omit a count: choose the smaller of 10 and current
      // allowance within the same serializable transaction as job creation.
      // AI-confirmed scrapes specify a count and must never be silently changed.
      const remaining = org ? Math.max(0, org.leadLimit - org.leadsGenerated) : 0;
      const count = requestedCount === undefined ? Math.min(10, remaining) : requestedCount;
      if (count < 1 || remaining < count) throw new ScrapeStartError(403, "LEAD_LIMIT_REACHED", "Not enough lead slots remain for this request.");
      const activeJobs = await tx.scrapeJob.count({ where: { organizationId, status: { in: ["PENDING", "RUNNING"] } } });
      if (activeJobs >= 2) throw new ScrapeStartError(409, "TOO_MANY_RUNNING_JOBS", "Two searches are already running. Try later.");
      // Count paid-operation rate slots atomically with the job creation.
      // Failed quota/concurrency/proposal checks must not spend global capacity.
      let rateScope: "minute" | "day" | "global" = "minute";
      try {
        await enforceSecurityRateLimitInTx(tx, "scrape-org", organizationId, 30, 60_000);
        rateScope = "day";
        await enforceSecurityRateLimitInTx(tx, "scrape-org-day", organizationId, 100, 86_400_000);
        rateScope = "global";
        await enforceSecurityRateLimitInTx(tx, "scrape-global-day", "global", 300, 86_400_000);
      } catch (rateError) {
        if (!(rateError instanceof SecurityRateLimitError)) throw rateError;
        if (rateScope === "minute") throw new ScrapeStartError(429, "RATE_LIMITED", "Too many searches in your workspace this minute. Try again shortly. Your lead allowance was not used.");
        if (rateScope === "day") throw new ScrapeStartError(429, "RATE_LIMITED", "Your workspace reached its 24-hour search limit. Your lead allowance was not used.");
        throw new ScrapeStartError(429, "RATE_LIMITED", "LeadGen reached its shared 24-hour search limit. Your lead allowance was not used.");
      }
      if (proposalId) {
        const claimed = await tx.chatScrapeProposal.updateMany({ where: { id: proposalId, userId, organizationId, status: "PENDING", expiresAt: { gt: new Date() } }, data: { status: "EXECUTING", claimedAt: new Date() } });
        if (!claimed.count) throw new ScrapeStartError(409, "ALREADY_USED", "This proposal is no longer available.");
      }
      await tx.organization.update({ where: { id: organizationId }, data: { leadsGenerated: { increment: count } } });
      const created = await tx.scrapeJob.create({ data: { location: normalizeSearchCity(location), keyword, requestedCount: count, reservedCount: count, organizationId, createdById: userId, status: "PENDING" } });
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
