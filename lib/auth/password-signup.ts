import { createHmac, randomInt, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin-email";
import {
  enforceSecurityRateLimitInTx,
  SecurityRateLimitError,
} from "@/lib/security/rate-limit";

import { SignupError } from "./signup-error";
import {
  sendVerificationEmail,
  verificationEmailConfig,
} from "./verification-email";

export { SignupError } from "./signup-error";

const UNAVAILABLE_EMAIL =
  "An account cannot be created with this email. If you already have an account, use your original sign-in method.";

export function normalizeSignupEmail(value: unknown): string {
  const email =
    typeof value === "string" ? value.trim().toLowerCase() : "";

  if (
    email.length > 254 ||
    !/^(?!\.)(?!.*\.\.)[a-z0-9_+'\-.]*[a-z0-9_+\-]@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(email)
  ) {
    throw new SignupError(400, "Enter a valid email address.");
  }

  return email;
}

export function validateNewPassword(value: unknown): string {
  // bcrypt accepts at most 72 bytes; reject rather than silently truncating.
  if (
    typeof value !== "string" ||
    value.length < 8 ||
    Buffer.byteLength(value, "utf8") > 72 ||
    value.includes("\0")
  ) {
    throw new SignupError(
      400,
      "Use a password of at least 8 characters and at most 72 UTF-8 bytes."
    );
  }

  return value;
}

// Use Auth.js's existing VerificationToken table with a private namespace.
// No account, session or database schema changes are needed.
const OTP_PREFIX = "leadgen:password-otp:";
const OTP_TTL_MS = 10 * 60_000;

const INVALID_CODE =
  "Incorrect or expired verification code. Request a new code if needed.";

const txOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  maxWait: 10_000,
  timeout: 30_000,
};

function digest(value: string) {
  const secret = process.env.AUTH_SECRET;

  if (!secret) {
    throw new SignupError(
      503,
      "Email verification is temporarily unavailable."
    );
  }

  return createHmac("sha256", secret)
    .update(value)
    .digest("hex");
}

function otpIdentifier(email: string) {
  return OTP_PREFIX + digest(`leadgen-otp-email:v1:${email}`);
}

function otpToken(
  identifier: string,
  challenge: string,
  code: string
) {
  return digest(
    `leadgen-otp-code:v1:${identifier}:${challenge}:${code}`
  );
}

function emailWhere(email: string) {
  return {
    email: {
      equals: email,
      mode: "insensitive" as const,
    },
  };
}

// Retry confirmed transaction conflicts and one narrowly scoped
// verification acquisition failure before any transaction work begins.
// Never retry ambiguous commits or actual quota exhaustion.
async function signupTransaction<T>(
  operation: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  let acquisitionRetried = false;

  for (let attempt = 0; ; attempt++) {
    let transactionStarted = false;

    try {
      return await prisma.$transaction(async tx => {
        transactionStarted = true;
        return await work(tx);
      }, txOptions);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2028") {
          const detail =
            `${error.message} ${String(error.meta?.error ?? "")}`;

          const acquisitionFailure =
            /unable to start a transaction/i.test(detail);

          console.error(
            "[auth/signup] transaction failed",
            operation,
            error.code,
            acquisitionFailure
              ? "acquisition failure"
              : /expir|timeout|timed out/i.test(detail)
                ? "timeout-related"
                : "other transaction failure"
          );

          // Retry only the verification counter transaction,
          // and only when its callback has never executed.
          if (
            operation === "verification-attempt" &&
            acquisitionFailure &&
            !transactionStarted &&
            !acquisitionRetried &&
            attempt < 2
          ) {
            acquisitionRetried = true;

            console.warn(
              "[auth/signup] retrying verification acquisition"
            );

            await new Promise(resolve =>
              setTimeout(resolve, 250)
            );

            continue;
          }
        }

        // Preserve existing serialization conflict recovery.
        if (error.code === "P2034") {
          if (attempt < 2) {
            await new Promise(resolve =>
              setTimeout(resolve, 80 * (attempt + 1))
            );

            continue;
          }

          console.error(
            "[auth/signup] transaction contention",
            operation,
            "P2034"
          );

          throw new SignupError(
            503,
            "Verification is temporarily busy. Your code may still be valid; please retry."
          );
        }
      }

      throw error;
    }
  }
}

// Unlike the shared wrapper, this signup-only path distinguishes
// database failures from real rate-limit exhaustion.
// No shared limits are changed.
async function signupRate(
  tx: Prisma.TransactionClient,
  scope: string,
  principal: string,
  limit: number,
  windowMs: number
) {
  try {
    await enforceSecurityRateLimitInTx(
      tx,
      scope,
      principal,
      limit,
      windowMs
    );
  } catch (error) {
    if (error instanceof SecurityRateLimitError) {
      console.warn("[auth/signup] rate limit reached", scope);

      error.message =
        scope === "google-signup-global"
          ? "The daily registration limit has been reached. Please try again later."
          : scope.startsWith("otp-verify")
            ? "Too many verification attempts. Please try again later."
            : scope === "otp-send-cooldown"
              ? "Please wait before requesting another code."
              : scope.startsWith("otp-send")
                ? "Too many code requests. Please try again later."
                : "Too many registration attempts. Please try again later.";
    }

    throw error;
  }
}

/**
 * Issue a code, not an account.
 * Existing accounts and the admin email cannot be registered.
 */
export async function issuePasswordSignupCode(
  email: string,
  network: string
): Promise<{
  challenge: string;
  expiresIn: number;
  resendAfter: number;
}> {
  // Fail before consuming quota when the provider is not configured.
  verificationEmailConfig();

  if (isAdminEmail(email)) {
    throw new SignupError(409, UNAVAILABLE_EMAIL);
  }

  const identifier = otpIdentifier(email);
  const challenge = randomUUID();

  const code = randomInt(0, 1_000_000)
    .toString()
    .padStart(6, "0");

  const token = otpToken(identifier, challenge, code);
  const now = new Date();
  const expires = new Date(now.getTime() + OTP_TTL_MS);

  await signupTransaction("issue-code", async tx => {
    if (
      await tx.user.findFirst({
        where: emailWhere(email),
        select: { id: true },
      })
    ) {
      throw new SignupError(409, UNAVAILABLE_EMAIL);
    }

    // These counters limit sending only.
    // Existing login/scrape/signup quotas are unchanged.
    await signupRate(
      tx,
      "otp-send-network",
      network,
      20,
      60 * 60_000
    );

    await signupRate(
      tx,
      "otp-send-email",
      email,
      5,
      60 * 60_000
    );

    await signupRate(
      tx,
      "otp-send-cooldown",
      email,
      1,
      60_000
    );

    await signupRate(
      tx,
      "otp-send-global",
      "global",
      90,
      86_400_000
    );

    await tx.verificationToken.deleteMany({
      where: {
        OR: [
          { identifier },
          {
            identifier: { startsWith: OTP_PREFIX },
            expires: { lte: now },
          },
        ],
      },
    });

    await tx.verificationToken.create({
      data: {
        identifier,
        token,
        expires,
      },
    });
  });

  try {
    await sendVerificationEmail(email, code, challenge);
  } catch (error) {
    // Remove only this challenge, never a newer code
    // or another Auth.js token.
    await prisma.verificationToken
      .deleteMany({
        where: { identifier, token },
      })
      .catch(() => {});

    throw error;
  }

  return {
    challenge,
    expiresIn: 600,
    resendAfter: 60,
  };
}

/**
 * Consume the OTP and create the verified user/workspace
 * in one transaction.
 */
export async function completePasswordSignup(
  email: string,
  password: string,
  network: string,
  challenge: unknown,
  code: unknown
): Promise<void> {
  if (
    typeof challenge !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(challenge) ||
    typeof code !== "string" ||
    !/^\d{6}$/.test(code)
  ) {
    throw new SignupError(
      400,
      "Enter the six-digit verification code sent to your email."
    );
  }

  if (isAdminEmail(email)) {
    throw new SignupError(409, UNAVAILABLE_EMAIL);
  }

  // Consume attempts even when verification fails.
  // Resending cannot reset this counter.
  await signupTransaction("verification-attempt", async tx => {
    await signupRate(
      tx,
      "otp-verify-network",
      network,
      40,
      60 * 60_000
    );

    await signupRate(
      tx,
      "otp-verify-email",
      email,
      5,
      OTP_TTL_MS
    );
  });

  const identifier = otpIdentifier(email);
  const token = otpToken(identifier, challenge, code);
  const where = emailWhere(email);

  if (
    await prisma.user.findFirst({
      where,
      select: { id: true },
    })
  ) {
    throw new SignupError(409, UNAVAILABLE_EMAIL);
  }

  const found = await prisma.verificationToken.findUnique({
    where: { token },
  });

  if (
    !found ||
    found.identifier !== identifier ||
    found.expires.getTime() <= Date.now()
  ) {
    throw new SignupError(400, INVALID_CODE);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const name = email.split("@")[0].slice(0, 60);
  const slug = `workspace-${randomUUID()}`;

  try {
    await signupTransaction("create-account", async tx => {
      if (
        await tx.user.findFirst({
          where,
          select: { id: true },
        })
      ) {
        throw new SignupError(409, UNAVAILABLE_EMAIL);
      }

      const consumed = await tx.verificationToken.deleteMany({
        where: {
          identifier,
          token,
          expires: { gt: new Date() },
        },
      });

      if (consumed.count !== 1) {
        throw new SignupError(400, INVALID_CODE);
      }

      // Preserve the existing shared daily account creation allowance.
      await signupRate(
        tx,
        "password-signup-network",
        network,
        20,
        60 * 60_000
      );

      await signupRate(
        tx,
        "password-signup-email",
        email,
        5,
        60 * 60_000
      );

      await signupRate(
        tx,
        "google-signup-global",
        "global",
        100,
        86_400_000
      );

      await tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          emailVerified: new Date(),
          role: "OWNER",
          organization: {
            create: {
              name: `${name}'s organization`,
              slug,
            },
          },
        },
      });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new SignupError(409, UNAVAILABLE_EMAIL);
    }

    throw error;
  }
}