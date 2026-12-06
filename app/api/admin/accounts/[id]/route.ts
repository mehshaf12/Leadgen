import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";

import { requireAdmin } from "@/lib/admin";
import { isAdminEmail } from "@/lib/admin-email";
import { prisma } from "@/lib/prisma";
import { clearUserStatus } from "@/lib/user-status";
import { recoverExistingScrape } from "@/lib/mock-scraper";

type RouteContext = { params: Promise<{ id: string }> };

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("disable") }),
  z.object({ action: z.literal("enable") }),
  z.object({ action: z.literal("recover-search"), jobId: z.string().cuid(), cancel: z.boolean().optional() }),
  z.object({
    action: z.literal("update"),
    name: z.string().trim().max(80).optional(),
    plan: z.string().trim().min(1, "Plan label can't be empty").max(30).optional(),
    leadLimit: z.number().int().min(0).max(100000).optional(),
    resetLeads: z.boolean().optional(),
  }),
]);

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Details for the edit drawer: this account's most recent searches. */
export async function GET(_request: NextRequest, { params }: RouteContext) {
  // The page hides the admin area from everyone else. This checks again on the server.
  const admin = await requireAdmin();
  if (!admin) return fail("Not found", 404);

  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: { organizationId: true },
  });
  if (!user) return fail("Account not found", 404);

  const activeJobs = await prisma.scrapeJob.findMany({
    where: { organizationId: user.organizationId, status: { in: ["PENDING", "RUNNING"] } },
    orderBy: { createdAt: "desc" }, take: 8,
    select: { id: true, keyword: true, location: true, status: true, resultCount: true, errorMessage: true, createdAt: true },
  });
  const recentJobs = await prisma.scrapeJob.findMany({
    where: { organizationId: user.organizationId, id: { notIn: activeJobs.map(job => job.id) } },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: {
      id: true,
      keyword: true,
      location: true,
      status: true,
      resultCount: true,
      errorMessage: true,
      createdAt: true,
    },
  });

  const jobs = [...activeJobs, ...recentJobs];
  return NextResponse.json(
    { jobs: jobs.map((job) => ({ ...job, createdAt: job.createdAt.toISOString() })) },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Disable, enable, or adjust an account. */
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const admin = await requireAdmin();
  if (!admin) return fail("Not found", 404);

  const { id } = await params;

  let body: unknown;
  try {
    body = await readLimitedJson(request, 8_192);
  } catch (error) {
    if (error instanceof RequestSecurityError) return fail(error.message, error.status);
    return fail("That request couldn't be read.", 400);
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid request.", 400);
  }
  const input = parsed.data;

  try {
    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, organizationId: true },
    });
    if (!target) return fail("Account not found", 404);

    if (input.action === "recover-search") {
      const job = await prisma.scrapeJob.findFirst({ where: { id: input.jobId, organizationId: target.organizationId }, select: { id: true, status: true } });
      if (!job) return fail("Search not found", 404);
      if (job.status === "RUNNING" || job.status === "PENDING") {
        const outcome = await recoverExistingScrape(job.id, target.organizationId, input.cancel === true);
        if (outcome === "busy") return fail("A worker is still handling this search. Refresh and try again shortly.", 409);
        if (outcome === "pending") return fail("The provider has not finished yet. Check again shortly; reserved credits remain protected.", 409);
        if (outcome === "unconfirmed") return fail("Final search status could not be confirmed. Refresh before retrying; do not assume credits were released.", 503);
      }
    } else if (input.action === "disable") {
      // Never lock the admin out of their own admin area.
      if (isAdminEmail(target.email)) return fail("You can't disable the admin account.", 400);
      await prisma.user.update({ where: { id }, data: { disabledAt: new Date() } });
    } else if (input.action === "enable") {
      await prisma.user.update({ where: { id }, data: { disabledAt: null } });
    } else {
      const applied = await prisma.$transaction(async tx => {
        if (input.resetLeads || input.leadLimit !== undefined) {
          const active = await tx.scrapeJob.count({where: {organizationId: target.organizationId, status: {in: ["PENDING","RUNNING"]}}});
          if (active) return false;
        }
        if (input.name !== undefined) {
          await tx.user.update({ where: { id }, data: { name: input.name || null } });
        }

        const orgData: { plan?: string; leadLimit?: number; leadsGenerated?: number } = {};
        if (input.plan !== undefined) orgData.plan = input.plan.toUpperCase();
        if (input.leadLimit !== undefined) orgData.leadLimit = input.leadLimit;
        if (input.resetLeads) orgData.leadsGenerated = 0;

        if (Object.keys(orgData).length > 0) {
          await tx.organization.update({ where: { id: target.organizationId }, data: orgData });
        }
        return true;
      }, {isolationLevel: "Serializable"});
      if (!applied) return fail("Resolve active searches below before changing quota.", 409);
    }

    // Make a change like "disabled" apply immediately instead of after the 30 second cache.
    if (input.action !== "recover-search") clearUserStatus(id);

    console.info("[admin] account updated", input.action);

    const fresh = await prisma.user.findUnique({
      where: { id },
      select: {
        name: true,
        disabledAt: true,
        organization: { select: { plan: true, leadLimit: true, leadsGenerated: true } },
      },
    });
    if (!fresh) return fail("Account not found", 404);

    return NextResponse.json(
      {
        account: {
          name: fresh.name,
          disabled: fresh.disabledAt !== null,
          organization: fresh.organization,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[api/admin/accounts] PATCH error");
    return fail("Something went wrong. Please try again.", 500);
  }
}