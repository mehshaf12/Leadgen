import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";
import { enforceSecurityRateLimit, SecurityRateLimitError } from "@/lib/security/rate-limit";

const toggleSchema = z.object({ businessId: z.string().cuid(), favorited: z.boolean().optional() }).strict();
const noStore = { "Cache-Control": "private, no-store" };

/** Tenant and user are always taken from the current verified server-side session. */
export async function GET() {
  try {
    const { userId, organizationId } = await chatAccess(true);
    const favorites = await prisma.favorite.findMany({
      where: { userId, business: { organizationId } },
      orderBy: { createdAt: "desc" },
      take: 500,
      select: { business: { include: { enrichedContacts: true } } },
    });
    return NextResponse.json({ items: favorites.map(({ business }) => ({ ...business, isFavorited: true })) }, { headers: noStore });
  } catch (error) {
    if (error instanceof ChatAccessError) return NextResponse.json({ error: "Unauthorized" }, { status: error.status });
    console.error("[api/favorites] GET");
    return NextResponse.json({ error: "Unable to load favorites" }, { status: 503 });
  }
}

/** Prevent a user from favoriting or indirectly reading a foreign organization's business. */
export async function POST(request: NextRequest) {
  try {
    const { userId, organizationId } = await chatAccess(true);
    await enforceSecurityRateLimit("favorite-toggle", userId, 40, 60_000);
    const parsed = toggleSchema.safeParse(await readLimitedJson(request, 2048));
    if (!parsed.success) return NextResponse.json({ error: "Invalid business ID" }, { status: 400 });
    const { businessId, favorited } = parsed.data;
    const owner = await prisma.business.findFirst({
      where: { id: businessId, organizationId }, select: { id: true },
    });
    if (!owner) return NextResponse.json({ error: "Business not found" }, { status: 404 });
    // Older installed clients post just an ID. New clients explicitly set the desired state.
    const save = favorited ?? !(await prisma.favorite.findUnique({
      where: { userId_businessId: { userId, businessId } }, select: { id: true },
    }));
    if (!save) {
      await prisma.favorite.deleteMany({ where: { businessId, userId, business: { organizationId } } });
      return NextResponse.json({ favorited: false }, { headers: noStore });
    }
    try {
      await prisma.favorite.create({ data: { userId, businessId } });
    } catch (error) {
      // A competing identical add should be treated as idempotent, not as an error.
      if (!(typeof error === "object" && error && "code" in error && error.code === "P2002")) throw error;
    }
    return NextResponse.json({ favorited: true }, { headers: noStore });
  } catch (error) {
    if (error instanceof SecurityRateLimitError) return NextResponse.json({error:"Too many favorite changes"},{status:429});
    if (error instanceof ChatAccessError || error instanceof RequestSecurityError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[api/favorites] POST");
    return NextResponse.json({ error: "Unable to update favorite" }, { status: 503 });
  }
}
