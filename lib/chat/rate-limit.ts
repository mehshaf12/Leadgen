import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { SecurityRateLimitError, validatedKey } from "@/lib/security/rate-limit";
import { ChatAccessError } from "./access";

export async function checkChatRate(userId: string) {
  const key = validatedKey("chat-global-day", "global", 3000, 86_400_000);
  const now = Date.now();
  const minute = new Date(now - 60_000);
  const day = new Date(now - 86_400_000);
  // Keep the original charge order. A user over limit consumes neither slot;
  // a globally denied request still consumes its user slot. Throw after commit.
  const admission = await prisma.$transaction(async tx => {
    const [row] = await tx.$queryRaw<{ userOk: boolean; globalOk: boolean }[]>`
      WITH usage AS (
        SELECT COUNT(*) FILTER (WHERE "createdAt" >= ${minute}) < 30
          AND COUNT(*) < 300 AS allowed
        FROM "ChatRateEvent"
        WHERE "userId" = ${userId} AND "createdAt" >= ${day}
      ), personal AS (
        INSERT INTO "ChatRateEvent" ("id","userId")
        SELECT ${randomUUID()}, ${userId} FROM usage WHERE allowed RETURNING 1
      ), shared AS (
        INSERT INTO "SecurityRateEvent" ("id","key")
        SELECT ${randomUUID()}, ${key} FROM personal
        WHERE (SELECT COUNT(*) FROM "SecurityRateEvent" WHERE "key" = ${key}
          AND "createdAt" >= ${day}) < 3000 RETURNING 1
      )
      SELECT EXISTS(SELECT FROM personal) AS "userOk", EXISTS(SELECT FROM shared) AS "globalOk"
    `;
    return row;
  }, { isolationLevel: "Serializable", maxWait: 5000, timeout: 10000 });
  if (!admission.userOk) throw new ChatAccessError(429, "Your chat message limit has been reached. Try again later.");
  if (!admission.globalOk) throw new SecurityRateLimitError(86_400);
}
