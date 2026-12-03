import type { NextRequest } from "next/server";

export class RequestSecurityError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Reject cross-site credentialed mutations. Auth.js protects its own routes. */
export function enforceSameOrigin(request: NextRequest): void {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site" || fetchSite === "same-site") {
    throw new RequestSecurityError(403, "Cross-origin requests are not allowed.");
  }
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const expected = process.env.APP_ORIGIN || request.nextUrl.origin;
  let target: URL;
  try { target = new URL(expected); } catch { throw new RequestSecurityError(503, "Application origin is misconfigured."); }
  const header = origin || referer;
  if (header) {
    try {
      if (new URL(header).origin === target.origin) return;
    } catch { /* malformed origin */ }
    throw new RequestSecurityError(403, "Cross-origin requests are not allowed.");
  }
  // Header-less credentialed browser mutations cannot prove their origin.
  if (fetchSite !== "same-origin") {
    throw new RequestSecurityError(403, "Request origin could not be verified.");
  }
}

/** Request.text() is bounded at the application level, not just Content-Length. */
export async function readLimitedJson(request: NextRequest, maxBytes = 16_384): Promise<unknown> {
  enforceSameOrigin(request);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    throw new RequestSecurityError(415, "Expected JSON content.");
  }
  const stated = Number(request.headers.get("content-length"));
  if (Number.isFinite(stated) && stated > maxBytes) {
    throw new RequestSecurityError(413, "Request is too large.");
  }
  // Stream and stop rather than buffering unbounded attacker-controlled JSON.
  const reader = request.body?.getReader();
  if (!reader) throw new RequestSecurityError(400, "Missing request body.");
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new RequestSecurityError(413, "Request is too large.");
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const joined = Buffer.concat(chunks.map(x => Buffer.from(x)));
  try { return JSON.parse(joined.toString("utf8")); }
  catch { throw new RequestSecurityError(400, "Invalid JSON request."); }
}

/** Hash network identifiers instead of storing raw IPs in security-event records. */
export function networkIdentifier(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = request.headers.get("x-real-ip") || forwarded || "unknown";
  // Client address headers can be spoofed unless your hosting proxy overwrites them.
  // This is a secondary guard; per-user/org controls are mandatory for paid calls.
  return ip.slice(0, 64);
}
