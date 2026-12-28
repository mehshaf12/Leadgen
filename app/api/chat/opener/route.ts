import { NextResponse, type NextRequest } from "next/server";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { checkChatRate } from "@/lib/chat/rate-limit";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";
import { SecurityRateLimitError } from "@/lib/security/rate-limit";
import { parseDraftRequest } from "@/lib/chat/opener";
import { savedListing, writeOpener } from "@/lib/chat/opener-service";

export const runtime = "nodejs";
export const maxDuration = 30;
const headers = { "Cache-Control": "private, no-store" };
function fail(error: string, status: number) {
  return NextResponse.json({ error }, { headers, status });
}

export async function POST(request: NextRequest) {
  try {
    const { userId, organizationId } = await chatAccess();
    const input = parseDraftRequest(await readLimitedJson(request, 6_144));
    if (!input) return fail("Check the business, channel, tone and offer.", 400);
    await checkChatRate(userId);
    const lead = await savedListing(organizationId, input.businessId);
    if (!lead) return fail("This lead is no longer available in your workspace.", 404);
    const draft = await writeOpener(lead, input, request.signal, input.previous);
    return NextResponse.json({ draft }, { headers });
  } catch (error) {
    if (error instanceof ChatAccessError || error instanceof RequestSecurityError) return fail(error.message, error.status);
    if (error instanceof SecurityRateLimitError) return fail("The assistant is at its usage limit. Please try later.", 429);
    if (request.signal.aborted) return fail("Draft cancelled.", 408);
    return fail("Couldn’t create an opener. Try again in a moment.", 503);
  }
}

