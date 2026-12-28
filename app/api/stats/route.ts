import { NextResponse } from "next/server";

import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const scope = await chatAccess(true);
    if (!scope.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const organizationId = scope.organizationId;

    // One pass over the whole workspace. A blank provider field is not a number.
    const [[aggregate], recentJobs] = await Promise.all([
      prisma.$queryRaw<{ total: number; website: number; email: number; phone: number; rating: number | null }[]>`
        SELECT COUNT(*)::int AS total, COUNT("website")::int AS website, COUNT("email")::int AS email,
               (COUNT(*) FILTER (WHERE "phone" ~ '[^[:space:]]'))::int AS phone,
               AVG("rating")::float8 AS rating
        FROM "Business" WHERE "organizationId" = ${organizationId}
      `,
      prisma.scrapeJob.findMany({
        where: { organizationId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 5,
        select: { id: true, location: true, keyword: true, status: true, resultCount: true, createdAt: true },
      }),
    ]);

    return NextResponse.json({
      totalLeads: aggregate.total,
      withWebsite: aggregate.website,
      withEmail: aggregate.email,
      withPhone: aggregate.phone,
      avgRating: aggregate.rating ?? 0,
      recentJobs: recentJobs.map((job) => ({
        id: job.id,
        location: job.location,
        keyword: job.keyword,
        status: job.status,
        resultCount: job.resultCount,
        createdAt: job.createdAt.toISOString(),
      })),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ChatAccessError) return NextResponse.json({error: "Unauthorized"}, {status: error.status});
    console.error("[api/stats] GET error");
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    );
  }
}