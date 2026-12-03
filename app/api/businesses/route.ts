import { NextRequest, NextResponse } from "next/server";

import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { prisma } from "@/lib/prisma";
import { buildBusinessWhere } from "@/lib/server/business-filters";

const PAGE_SIZE = 20;

export async function GET(request: NextRequest) {
  try {
    const scope = await chatAccess(true);

    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get("cursor") ?? undefined;
    const where = buildBusinessWhere(scope.organizationId, searchParams);
    // Validate the anchor against the current tenant before using it.
    if (cursor && (!/^[a-z0-9]{10,40}$/i.test(cursor) || !await prisma.business.findFirst({
      where: { id: cursor, organizationId: scope.organizationId }, select: { id: true },
    }))) {
      return NextResponse.json({ error: "Invalid pagination cursor" }, { status: 400 });
    }

    const businesses = await prisma.business.findMany({
      where,
      take: PAGE_SIZE + 1,
      ...(cursor
        ? {
            cursor: { id: cursor },
            skip: 1,
          }
        : {}),
      // Stable ordering when several leads are created at the same timestamp.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: {
        enrichedContacts: true,
        favorites: {
          where: { userId: scope.userId },
          select: { id: true },
        },
      },
    });

    // The extra record proves another page exists; it is NOT the cursor.
    // Using it as the cursor together with skip: 1 would lose that lead.
    const page = businesses.slice(0, PAGE_SIZE);
    const nextCursor = businesses.length > PAGE_SIZE ? page[page.length - 1].id : null;

    const items = page.map(({ favorites, ...business }) => ({
      ...business,
      isFavorited: favorites.length > 0,
    }));

    return NextResponse.json({
      items,
      nextCursor,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ChatAccessError) return NextResponse.json({error: "Unauthorized"}, {status: error.status});
    console.error("[api/businesses] GET error");
    return NextResponse.json(
      { error: "Failed to fetch businesses" },
      { status: 500 }
    );
  }
}