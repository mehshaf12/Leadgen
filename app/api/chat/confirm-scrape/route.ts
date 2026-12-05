import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";
import { entity } from "@/lib/chat/context";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { startScrape, ScrapeStartError } from "@/lib/scrape/start-scrape";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export const maxDuration = 300;
export const runtime = "nodejs";
const schema = z.object({proposalId:z.string().cuid(), messageId:z.string().cuid()});
export async function POST(request:NextRequest) {
  try {
    const scope=await chatAccess();
    const parsed=schema.safeParse(await readLimitedJson(request, 4096));
    if (!parsed.success) return NextResponse.json({error:"Invalid confirmation."},{status:400});
    const {proposalId,messageId}=parsed.data;
    const [proposal,message]=await Promise.all([
      prisma.chatScrapeProposal.findFirst({where:{id:proposalId,...scope}}),
      prisma.leadgenChatMessage.findFirst({where:{id:messageId,role:"assistant",conversation:{is:scope}}}),
    ]);
    if (!proposal || !message) return NextResponse.json({error:"Confirmation not found."},{status:404});
    // The approved message must be the one showing THIS exact proposal.
    const old=message.payload && typeof message.payload==="object"&&!Array.isArray(message.payload)?message.payload as Record<string,unknown>:{};
    const embedded=old.proposal as {id?:unknown}|undefined;
    if (embedded?.id!==proposalId) return NextResponse.json({error:"Proposal and message do not match."},{status:403});
    if (proposal.status==="PENDING" && proposal.expiresAt.getTime()<Date.now()) return NextResponse.json({error:"Proposal expired. Request a new one."},{status:410});
    // Idempotent response when a previous click already created the job.
    if (proposal.jobId) return NextResponse.json({jobId:proposal.jobId,alreadyStarted:true},{headers:{"Cache-Control":"no-store"}});
    if (proposal.status === "REVOKED") return NextResponse.json({error:"Approval withdrawn. Prepare a new scrape."},{status:410});
    if (!entity(proposal.keyword,"niche") || !entity(proposal.location,"city")) return NextResponse.json({error:"This approval needs a specific business type and location. Please prepare a new scrape."},{status:422});
    const job=await startScrape({...scope, keyword:proposal.keyword,location:proposal.location,count:proposal.requestedCount,proposalId:proposal.id});
    await prisma.leadgenChatMessage.update({where:{id:message.id},data:{payload:{...old,jobId:job.jobId,job:{status:"PENDING",resultCount:0,stale:false}} as Prisma.InputJsonValue}});
    return NextResponse.json(job,{status:202,headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    if (error instanceof RequestSecurityError) return NextResponse.json({error:error.message},{status:error.status});
    if (error instanceof ScrapeStartError) return NextResponse.json({error:error.message,code:error.code},{status:error.status});
    if (error instanceof ChatAccessError) return NextResponse.json({error:error.message},{status:error.status});
    console.error("[chat/confirm]");
    return NextResponse.json({error:"Unable to confirm. Check recent scrape jobs before retrying."},{status:503});
  }
}
