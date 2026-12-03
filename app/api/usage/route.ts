import { NextResponse } from "next/server";
import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { getLeadUsage } from "@/lib/usage";

export async function GET() {
  try {
    const { organizationId } = await chatAccess(true);
    return NextResponse.json(await getLeadUsage(organizationId), {headers:{"Cache-Control":"private, no-store"}});
  } catch (error) {
    if (error instanceof ChatAccessError) return NextResponse.json({error:"Unauthorized"},{status:error.status});
    console.error("[api/usage]");
    return NextResponse.json({error:"Unable to check usage"},{status:503});
  }
}
