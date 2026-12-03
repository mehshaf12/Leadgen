import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { PlatformMetrics } from "@/components/marketing/cinematic-agent";

// Intentionally public, platform-wide aggregate counters. No individual records,
// tenant IDs, contact details, emails, or sessions leave this server query.
// Cache only these aggregate numbers (never auth/session data).
export const getPlatformMetrics = unstable_cache(async (): Promise<PlatformMetrics> => {
  const [completed, businessesFound, withPhone] = await Promise.all([
    prisma.scrapeJob.aggregate({ where: { status: "COMPLETED" }, _sum: { resultCount: true }, _count: { _all: true } }),
    prisma.business.count(),
    prisma.business.count({ where: { AND: [{ phone: { not: null } }, { phone: { not: "" } }] } }),
  ]);
  return {
    leadsGenerated: completed._sum.resultCount ?? 0,
    businessesFound,
    completedSearches: completed._count._all,
    withPhone,
  };
}, ["leadgen-public-platform-metrics-v2"], { revalidate: 5 });

