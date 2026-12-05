import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin-email";
import { enforceSecurityRateLimit, enforceSecurityRateLimitInTx } from "@/lib/security/rate-limit";

export class SignupError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const UNAVAILABLE_EMAIL = "An account cannot be created with this email. If you already have an account, use your original sign-in method.";

export function normalizeSignupEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^(?!\.)(?!.*\.\.)[a-z0-9_+'\-.]*[a-z0-9_+\-]@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(email)) {
    throw new SignupError(400, "Enter a valid email address.");
  }
  return email;
}
export function validateNewPassword(value: unknown): string {
  // bcrypt accepts at most 72 bytes; reject rather than silently truncating.
  if (typeof value !== "string" || value.length < 8 || Buffer.byteLength(value, "utf8") > 72 || value.includes("\0")) {
    throw new SignupError(400, "Use a password of at least 8 characters and at most 72 UTF-8 bytes.");
  }
  return value;
}

/** Password-only signup: no verification code or external email provider.
 * Email ownership is NOT verified. Existing users and OAuth accounts are never merged.
 */
export async function completePasswordSignup(email: string, password: string, network: string): Promise<void> {
  await enforceSecurityRateLimit("password-signup-network", network, 20, 60 * 60_000);
  await enforceSecurityRateLimit("password-signup-email", email, 5, 60 * 60_000);
  if (isAdminEmail(email)) throw new SignupError(409, UNAVAILABLE_EMAIL);
  const where = { email: { equals: email, mode: "insensitive" as const } };
  const existing = await prisma.user.findFirst({ where, select: { id: true } });
  if (existing) throw new SignupError(409, UNAVAILABLE_EMAIL);
  const passwordHash = await bcrypt.hash(password, 12);
  const name = email.split("@")[0].slice(0, 60);
  const slug = `workspace-${randomUUID()}`;
  try {
    await prisma.$transaction(async tx => {
      // Recheck inside the transaction, and rely on the unique email constraint
      // to prevent concurrent signup or Google OAuth from creating duplicate users.
      if (await tx.user.findFirst({ where, select: { id: true } })) throw new SignupError(409, UNAVAILABLE_EMAIL);
      // Preserve the existing portfolio-wide 5 new accounts/day spend guard.
      // Scope name is kept for compatibility with the existing Google signup counter.
      await enforceSecurityRateLimitInTx(tx, "google-signup-global", "global", 100, 86_400_000);
      await tx.user.create({ data: {
        email, name, passwordHash, emailVerified: null, role: "OWNER",
        organization: { create: { name: `${name}'s organization`, slug } },
      } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new SignupError(409, UNAVAILABLE_EMAIL);
    throw error;
  }
}
