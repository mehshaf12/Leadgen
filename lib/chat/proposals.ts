import { prisma } from "@/lib/prisma";
import { getLeadUsage } from "@/lib/usage";

export async function createProposal(userId: string, organizationId: string, keyword: string, location: string, requestedCount: number) {
  const [usage, active] = await Promise.all([
    getLeadUsage(organizationId),
    prisma.scrapeJob.count({ where: { organizationId, status: { in: ["PENDING", "RUNNING"] }, createdAt: { gte: new Date(Date.now() - 600_000) } } }),
  ]);
  if (usage.remaining === 0) return { error: "You have no remaining leads. No scrape proposed.", usage };
  if (active >= 2) return { error: "Two scrapes are already running. Try after one finishes.", usage };
  const count = Math.min(requestedCount, 10, usage.remaining);
  const proposal = await prisma.chatScrapeProposal.create({
    data: { userId, organizationId, keyword, location, requestedCount: count, expiresAt: new Date(Date.now() + 10 * 60_000) },
  });
  return { proposal: { id: proposal.id, keyword, location, count, remaining: usage.remaining, expiresAt: proposal.expiresAt.toISOString() }, note: "This proposal is NOT running. Press Confirm in chat to start. Usage is checked again then." };
}
