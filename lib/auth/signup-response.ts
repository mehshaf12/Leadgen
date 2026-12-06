import { NextResponse } from "next/server";
import { SignupError } from "@/lib/auth/password-signup";
import { RequestSecurityError } from "@/lib/security/requests";
import { SecurityRateLimitError } from "@/lib/security/rate-limit";

export function signupJson(data: object, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function signupFailure(error: unknown) {
  if (
    error instanceof SignupError ||
    error instanceof RequestSecurityError
  ) {
    return signupJson({ error: error.message }, error.status);
  }

  if (error instanceof SecurityRateLimitError) {
    return NextResponse.json(
      { error: error.message },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(error.retryAfterSeconds),
        },
      }
    );
  }
  console.error(
    "[auth/signup] request failed",
    error instanceof Error ? error.name : "UnknownError",
    "code:",
    (error as { code?: string } | null | undefined)?.code ?? "N/A"
  );

  return signupJson(
    {
      error: "Registration is temporarily unavailable. Try again later.",
    },
    503
  );
}