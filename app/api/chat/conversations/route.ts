import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { z } from "zod";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";
import { enforceSecurityRateLimit, SecurityRateLimitError } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
const noCache = { "Cache-Control": "private, no-store" };
function fail(error: unknown) {
  if (error instanceof SecurityRateLimitError) return NextResponse.json({error:"Too many conversations. Please try later."}, {status:429});
  if (error instanceof RequestSecurityError) return NextResponse.json({ error: error.message }, {status: error.status});
  if (error instanceof ChatAccessError) return NextResponse.json({ error: error.message }, {status: error.status});
  console.error("[chat/conversations]");
  return NextResponse.json({error:"Could not load conversations."}, {status:503});
}
export async function GET(req: NextRequest) {
  try {
    const scope = await chatAccess();
    const conversations = await prisma.leadgenChatConversation.findMany({
      where: scope, orderBy: {updatedAt:"desc"}, take: 15,
      select: {id:true, createdAt:true, updatedAt:true},
    });
    const requested = req.nextUrl.searchParams.get("id");
    const requestId = req.nextUrl.searchParams.get("requestId");
    let recoveredId: string | undefined;
    if (requestId !== null) {
      if (!z.string().uuid().safeParse(requestId).success) return NextResponse.json({error:"Invalid request ID"},{status:400,headers:noCache});
      const matched = await prisma.leadgenChatMessage.findFirst({
        where:{role:"assistant",conversation:scope,...(requested?{conversationId:requested}:{}),createdAt:{gte:new Date(Date.now()-10*60_000)},payload:{path:["requestId"],equals:requestId}},
        select:{conversationId:true},
      });
      if (!matched) return NextResponse.json({found:false},{status:404,headers:noCache});
      recoveredId=matched.conversationId;
    }
    const chosen = recoveredId ?? (requested && conversations.some(x => x.id === requested) ? requested : conversations[0]?.id);
    if (!chosen) return NextResponse.json({conversations, conversationId:null, messages:[]}, {headers:noCache});
    const messages = await prisma.leadgenChatMessage.findMany({
      where: {conversationId:chosen, conversation:scope},
      orderBy:[{createdAt:"desc"},{id:"desc"}],take:80,
      select:{id:true, role:true, text:true, payload:true},
    });
    return NextResponse.json({conversations, conversationId:chosen, messages:messages.reverse().map(m => ({id:m.id, role:m.role, text:m.text, ...(m.payload && typeof m.payload === "object" && !Array.isArray(m.payload) ? m.payload as object : {})}))}, {headers:noCache});
  } catch (e) {return fail(e);}
}
export async function POST(req: NextRequest) {
  try {
    const scope = await chatAccess();
    await enforceSecurityRateLimit("chat-new", scope.userId, 20, 60_000);
    await enforceSecurityRateLimit("chat-new-day", scope.userId, 100, 86_400_000);
    const data = z.object({newChat:z.literal(true)}).safeParse(await readLimitedJson(req, 4096));
    if (!data.success) return NextResponse.json({error:"Invalid request"}, {status:400});
    const conversation = await prisma.leadgenChatConversation.create({data:{...scope,state:{}}});
    return NextResponse.json({conversationId:conversation.id,messages:[]}, {headers:noCache});
  } catch (e) {return fail(e);}
}
