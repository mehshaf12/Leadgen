import { prisma } from "@/lib/prisma";

/**
 * The default number of leads an account may generate. Each account can have its
 * own limit (Organization.leadLimit, editable in the admin area), and new accounts
 * start at the database default of 50.
 */
export const DEFAULT_LEAD_LIMIT = 50;

export type LeadUsage = {
  used: number;
  limit: number;
  remaining: number;
  reached: boolean;
};

/**
 * How many leads this organization has generated so far, against its own limit.
 * Every sign-up gets its own organization, so this is effectively "per user".
 * Deleting leads does NOT give quota back, because the point is to cap how often
 * your API is called.
 */
export async function getLeadUsage(organizationId: string): Promise<LeadUsage> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { leadsGenerated: true, leadLimit: true },
  });

  const used = org?.leadsGenerated ?? 0;
  const limit = org?.leadLimit ?? DEFAULT_LEAD_LIMIT;
  const remaining = Math.max(0, limit - used);

  return { used, limit, remaining, reached: remaining === 0 };
}

/**
 * Reserves up to `requested` leads from the account's quota and returns how many
 * were granted (0 means the limit is reached). Call this BEFORE calling a paid API.
 *
 * The write only succeeds if the counter still holds the value we just read, so two
 * searches running at the same time can never push an account past its limit.
 */
export async function reserveLeads(organizationId: string, requested: number): Promise<number> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { leadsGenerated: true, leadLimit: true },
    });
    if (!org) return 0;

    const grant = Math.min(requested, org.leadLimit - org.leadsGenerated);
    if (grant <= 0) return 0;

    const { count } = await prisma.organization.updateMany({
      where: { id: organizationId, leadsGenerated: org.leadsGenerated },
      data: { leadsGenerated: { increment: grant } },
    });

    if (count === 1) return grant;
    // Another request changed the counter first. Read again and retry.
  }
  return 0;
}

/** Gives back quota that was reserved but not used (for example after a failed search). */
export async function releaseLeads(organizationId: string, count: number): Promise<void> {
  if (count <= 0) return;

  await prisma.organization.updateMany({
    where: { id: organizationId, leadsGenerated: { gte: count } },
    data: { leadsGenerated: { decrement: count } },
  });
}