import { prisma } from "@/lib/prisma";

const DAY = 24 * 60 * 60 * 1000;

/** Everything the admin overview page shows, loaded in one go. */
export async function getAdminOverview() {
  const now = Date.now();
  const since7 = new Date(now - 7 * DAY);
  const since30 = new Date(now - 30 * DAY);

  const [
    totalAccounts,
    new7,
    new30,
    disabled,
    passwordAccounts,
    providerGroups,
    leadsSaved,
    generatedSum,
    jobGroups,
    activeOrgGroups,
    sourceGroups,
    categoryGroups,
    favorites,
    contacts,
    orgs,
    signupRows,
    topOrgs,
    failedJobs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since7 } } }),
    prisma.user.count({ where: { createdAt: { gte: since30 } } }),
    prisma.user.count({ where: { disabledAt: { not: null } } }),
    prisma.user.count({ where: { passwordHash: { not: null } } }),
    prisma.account.groupBy({ by: ["provider"], _count: { _all: true } }),
    prisma.business.count(),
    prisma.organization.aggregate({ _sum: { leadsGenerated: true } }),
    prisma.scrapeJob.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.scrapeJob.groupBy({
      by: ["organizationId"],
      where: { createdAt: { gte: since7 } },
      _count: { _all: true },
    }),
    prisma.business.groupBy({ by: ["source"], _count: { _all: true } }),
    prisma.business.groupBy({
      by: ["category"],
      _count: { _all: true },
      orderBy: { _count: { category: "desc" } },
      take: 6,
    }),
    prisma.favorite.count(),
    prisma.enrichedContact.count(),
    prisma.organization.findMany({ select: { leadsGenerated: true, leadLimit: true } }),
    prisma.user.findMany({ where: { createdAt: { gte: since30 } }, select: { createdAt: true } }),
    prisma.organization.findMany({
      orderBy: { leadsGenerated: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        leadsGenerated: true,
        leadLimit: true,
        users: { select: { email: true }, take: 1 },
      },
    }),
    prisma.scrapeJob.findMany({
      where: { status: "FAILED" },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        keyword: true,
        location: true,
        errorMessage: true,
        createdAt: true,
        organization: { select: { name: true } },
      },
    }),
  ]);

  // Sign-ups per day for the last 30 days (days with none show as 0).
  const perDay = new Map<string, number>();
  for (const row of signupRows) {
    const key = row.createdAt.toISOString().slice(0, 10);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }
  const signupsByDay = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(now - (29 - i) * DAY);
    const key = date.toISOString().slice(0, 10);
    return {
      date: key,
      label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      count: perDay.get(key) ?? 0,
    };
  });

  const jobCount = (status: string) =>
    jobGroups.find((group) => group.status === status)?._count._all ?? 0;

  return {
    totalAccounts,
    new7,
    new30,
    disabled,
    activeAccounts7d: activeOrgGroups.length,
    leadsGenerated: generatedSum._sum.leadsGenerated ?? 0,
    leadsSaved,
    favorites,
    contacts,
    atLimit: orgs.filter((org) => org.leadsGenerated >= org.leadLimit).length,
    jobs: {
      total: jobGroups.reduce((sum, group) => sum + group._count._all, 0),
      completed: jobCount("COMPLETED"),
      failed: jobCount("FAILED"),
      running: jobCount("RUNNING") + jobCount("PENDING"),
    },
    methods: {
      google: providerGroups.find((group) => group.provider === "google")?._count._all ?? 0,
      password: passwordAccounts,
    },
    sources: sourceGroups.map((group) => ({ label: group.source, value: group._count._all })),
    categories: categoryGroups.map((group) => ({ label: group.category, value: group._count._all })),
    signupsByDay,
    topAccounts: topOrgs.map((org) => ({
      id: org.id,
      name: org.name,
      email: org.users[0]?.email ?? "",
      used: org.leadsGenerated,
      limit: org.leadLimit,
    })),
    failedJobs: failedJobs.map((job) => ({
      id: job.id,
      query: `${job.keyword} in ${job.location}`,
      account: job.organization.name,
      error: job.errorMessage ?? "No error message",
      when: job.createdAt.toISOString().slice(0, 10),
    })),
  };
}