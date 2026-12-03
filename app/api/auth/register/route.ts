import { NextResponse } from "next/server";

/**
 * Password signup is intentionally closed until a verified-email delivery and
 * single-use verification-token flow exists. Existing credential users may
 * continue to sign in; new users can register with verified Google OAuth.
 * Do NOT re-enable email/password signup without email ownership verification.
 */
export async function POST() {
  return NextResponse.json(
    { error: "For security, new accounts must use Sign up with Google. Password signup is temporarily unavailable." },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}
