import type { NextRequest } from "next/server";
import { issuePasswordSignupCode, normalizeSignupEmail, validateNewPassword } from "@/lib/auth/password-signup";
import { networkIdentifier, readLimitedJson } from "@/lib/security/requests";
import { signupFailure, signupJson } from "@/lib/auth/signup-response";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    const body = await readLimitedJson(request, 2048) as { email?: unknown; password?: unknown } | null;
    const email = normalizeSignupEmail(body?.email);
    validateNewPassword(body?.password);
    const issued = await issuePasswordSignupCode(email, networkIdentifier(request));
    return signupJson(issued, 202);
  } catch (error) { return signupFailure(error); }
}
