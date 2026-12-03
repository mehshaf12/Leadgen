import { prisma } from "@/lib/prisma";
import { maintenanceAuthorized } from "@/lib/security/maintenance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = {"Cache-Control": "no-store"};

export async function GET(request: Request) {
  if (!maintenanceAuthorized(request)) return new Response(null, {status: 404, headers});
  try {
    const overdue = await prisma.scrapeJob.count({where: {status: {in: ["PENDING","RUNNING"]}, nextAttemptAt: {lt: new Date(Date.now()-300_000)}}});
    return Response.json({ready: overdue === 0, overdue}, {status: overdue ? 503 : 200, headers});
  } catch {
    return Response.json({ready: false}, {status: 503, headers});
  }
}
