
import { NextRequest, NextResponse } from "next/server";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { spreadsheetSafeCsvCell } from "@/lib/security/csv";
import { enforceSecurityRateLimit, SecurityRateLimitError } from "@/lib/security/rate-limit";
import { prisma } from "@/lib/prisma";
import { buildBusinessWhere } from "@/lib/server/business-filters";

const CSV_COLUMNS = [
  "name",
  "category",
  "address",
  "city",
  "state",
  "country",
  "phone",
  "website",
  "email",
  "rating",
  "reviewCount",
  "status",
  "source",
  "createdAt",
] as const;

export async function GET(request: NextRequest) {
  try {
    const { userId, organizationId } = await chatAccess(true);
    await enforceSecurityRateLimit("export", userId, 30, 60_000);

    const { searchParams } = new URL(request.url);
    const idsParam = searchParams.get("ids");

    // Explicit selected IDs take precedence. Otherwise export every matching
    // saved lead using the same scoped query as /api/businesses.
    const ids = idsParam ? idsParam.split(",").filter(Boolean).slice(0, 500) : [];
    if (idsParam && (ids.length === 0 || idsParam.length > 18000 || ids.some(id => !/^[a-z0-9]{10,40}$/i.test(id)))) {
      return NextResponse.json({error:"Invalid selection"}, {status:400});
    }
    const where = idsParam
      ? { organizationId: organizationId, id: { in: ids } }
      : buildBusinessWhere(organizationId, searchParams);
    const businesses = await prisma.business.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 5000,
      // Fetch only CSV columns, not images, notes, tenant IDs or coordinates.
      select: {
        name: true, category: true, address: true, city: true, state: true,
        country: true, phone: true, website: true, email: true, rating: true,
        reviewCount: true, status: true, source: true, createdAt: true,
      },
    });

    const header = CSV_COLUMNS.join(",");
    const rows = businesses.map((business) =>
      CSV_COLUMNS.map((column) =>
        spreadsheetSafeCsvCell(business[column as keyof typeof business])
      ).join(",")
    );
    const csv = [header, ...rows].join("\n");

    const filename = `leadgen-export-${new Date().toISOString().slice(0, 10)}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof ChatAccessError) return NextResponse.json({ error: "Unauthorized" }, { status: error.status });
    if (error instanceof SecurityRateLimitError) return NextResponse.json({ error: "Too many exports" }, { status: 429, headers: {"Retry-After": String(error.retryAfterSeconds)} });
    console.error("[api/businesses/export] GET error");
    return NextResponse.json(
      { error: "Failed to export businesses" },
      { status: 500 }
    );
  }
}
