import { NextResponse } from "next/server";

import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { prisma } from "@/lib/prisma";

interface LeadsPerDayRow {
  day: Date;
  count: bigint;
}

export async function GET() {
  try {
    const scope = await chatAccess(true);
    if (!scope.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const organizationId = scope.organizationId;

    // Independent queries can run together without changing their results.
    const [leadsPerDayRaw, categoryGroups] = await Promise.all([
      prisma.$queryRaw<LeadsPerDayRow[]>`
        SELECT date_trunc('day', "createdAt") AS day, COUNT(*) AS count
        FROM "Business"
        WHERE "organizationId" = ${organizationId}
          AND "createdAt" >= NOW() - INTERVAL '30 days'
        GROUP BY day
        ORDER BY day ASC
      `,
      prisma.business.groupBy({
        by: ["category"],
        where: { organizationId },
        _count: { category: true },
        orderBy: { _count: { category: "desc" } },
        take: 8,
      }),
    ]);

    const leadsOverTime = leadsPerDayRaw.map((row) => ({
      date: row.day.toISOString().slice(0, 10),
      count: Number(row.count),
    }));

    const categoryBreakdown = categoryGroups.map((group) => ({
      category: group.category,
      count: group._count.category,
    }));

    return NextResponse.json({ leadsOverTime, categoryBreakdown }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ChatAccessError) return NextResponse.json({error: "Unauthorized"}, {status: error.status});
    console.error("[api/insights] GET error");
    return NextResponse.json(
      { error: "Failed to load insights" },
      { status: 500 }
    );
  }
}