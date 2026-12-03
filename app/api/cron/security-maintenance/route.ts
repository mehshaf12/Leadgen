import { NextRequest, NextResponse } from "next/server";
import { maintenanceAuthorized } from "@/lib/security/maintenance";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  if (!maintenanceAuthorized(request)) {
    return NextResponse.json({error:"Not found"},{status:404});
  }
  const now = Date.now();
  try {
    const [security, chat, proposals, conversations] = await Promise.all([
      prisma.securityRateEvent.deleteMany({where:{createdAt:{lt:new Date(now-48*60*60_000)}}}),
      prisma.chatRateEvent.deleteMany({where:{createdAt:{lt:new Date(now-48*60*60_000)}}}),
      prisma.chatScrapeProposal.deleteMany({where:{expiresAt:{lt:new Date(now-30*24*60*60_000)}}}),
      prisma.leadgenChatConversation.deleteMany({where:{updatedAt:{lt:new Date(now-90*24*60*60_000)}}}),
    ]);
    return NextResponse.json({removed:{security:security.count,chat:chat.count,proposals:proposals.count,conversations:conversations.count}}, {headers:{"Cache-Control":"no-store"}});
  } catch(error) {
    console.error("[cron/security-maintenance]");
    return NextResponse.json({error:"Maintenance unavailable"},{status:503});
  }
}
