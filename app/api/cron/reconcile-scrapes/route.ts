import { reconcileScrapes } from "@/lib/mock-scraper";
import { maintenanceAuthorized } from "@/lib/security/maintenance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = {"Cache-Control": "no-store"};

export async function GET(request: Request) {
  if (!maintenanceAuthorized(request)) return new Response(null, {status: 404, headers});
  try {
    const processed = await reconcileScrapes();
    return Response.json({processed}, {headers});
  } catch {
    return Response.json({ready: false}, {status: 503, headers});
  }
}
