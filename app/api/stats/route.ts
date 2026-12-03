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

    // A single aggregate preserves the existing non-null count semantics.
    const [aggregate, recentJobs] = await Promise.all([
      prisma.business.aggregate({
        where: { organizationId },
        _count: { _all: true, website: true, email: true },
        _avg: { rating: true },
      }),
      prisma.scrapeJob.findMany({
        where: { organizationId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 5,
        select: { id: true, location: true, keyword: true, status: true, resultCount: true, createdAt: true },
      }),
    ]);

    return NextResponse.json({
      totalLeads: aggregate._count._all,
      withWebsite: aggregate._count.website,
      withEmail: aggregate._count.email,
      avgRating: aggregate._avg.rating ?? 0,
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