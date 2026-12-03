import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class SecurityRateLimitError extends Error {
  constructor(public retryAfterSeconds = 60) { super("Too many requests. Please try again later."); }
}

export function validatedKey(scope: string, principal: string, maxAttempts: number, windowMs: number) {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || !Number.isFinite(windowMs) || windowMs <= 0) {
    throw new Error("Invalid rate configuration");
  }
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required for rate-limit identifiers");
  return createHmac("sha256", secret).update(`${scope}:${principal}`).digest("hex");
}

/**
 * Consume one shared quota slot using the SAME transaction as a protected action.
 * Failed/rolled-back actions must not burn globally shared spend capacity.
 */
export async function enforceSecurityRateLimitInTx(
  tx: Prisma.TransactionClient,
  scope: string, principal: string, maxAttempts: number, windowMs: number,
): Promise<void> {
  const key = validatedKey(scope, principal, maxAttempts, windowMs);
  const since = new Date(Date.now() - windowMs);
  const recent = await tx.securityRateEvent.count({ where: { key, createdAt: { gte: since } } });
  if (recent >= maxAttempts) throw new SecurityRateLimitError(Math.ceil(windowMs / 1000));
  await tx.securityRateEvent.create({ data: { key } });
}

/** Shared, database-backed counters for non-transactional requests. Fail closed. */
export async function enforceSecurityRateLimit(
  scope: string, principal: string, maxAttempts: number, windowMs: number,
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      await enforceSecurityRateLimitInTx(tx, scope, principal, maxAttempts, windowMs);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5000, timeout: 10000 });
  } catch (error) {
    if (error instanceof SecurityRateLimitError) throw error;
    console.error("[security/rate] store unavailable", error instanceof Error ? error.name : "unknown");
    throw new SecurityRateLimitError(30);
  }
}
