import type { NextRequest } from "next/server";
import { completePasswordSignup, normalizeSignupEmail, validateNewPassword } from "@/lib/auth/password-signup";
import { networkIdentifier, readLimitedJson } from "@/lib/security/requests";
import { signupFailure, signupJson } from "@/lib/auth/signup-response";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    const body = await readLimitedJson(request, 2048) as { email?: unknown; password?: unknown; challenge?: unknown; code?: unknown } | null;
    const email = normalizeSignupEmail(body?.email);
    const password = validateNewPassword(body?.password);
    await completePasswordSignup(email, password, networkIdentifier(request), body?.challenge, body?.code);
    return signupJson({ ok: true }, 201);
  } catch (error) { return signupFailure(error); }
}
