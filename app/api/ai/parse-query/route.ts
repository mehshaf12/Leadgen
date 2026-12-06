import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";

import { chatAccess, ChatAccessError } from "@/lib/chat/access";
import { readLimitedJson, RequestSecurityError } from "@/lib/security/requests";
import { enforceSecurityRateLimit, SecurityRateLimitError } from "@/lib/security/rate-limit";
import { getLeadUsage, type LeadUsage } from "@/lib/usage";
import { performanceTrace } from "@/lib/server/performance-trace";
import { searchTextError, manualSearchError } from "@/lib/search-client";

const requestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, "Type a few more words, like “restaurants in Lahore”.")
    .max(200, "That search is too long. Keep it under 200 characters."),
});

// The fastest/cheapest current Gemini model — built specifically for
// high-frequency, low-latency extraction tasks like this one, rather than
// the general-purpose "flash" models. If this model ID ever 404s (Google
// renames these periodically), fall back to "gemini-3.8-flash", which is
// confirmed working on this project's API key.
const GEMINI_MODEL = "gemini-3.5-flash-lite";

/** How long to wait for Gemini before giving up. */
const GEMINI_TIMEOUT_MS = 12_000;
/** Matches the scrape route's schema, which allows at most 120 characters. */
const MAX_FIELD_LENGTH = 120;
/** At most this many AI searches per minute for one account. */
const AI_CALLS_PER_MINUTE = 10;

const SYSTEM_PROMPT = `You extract a business search intent from a short user query.

- "location" can be a city, region, neighborhood, housing society, or colloquial local area (e.g., "Lahore", "New York", "Hostel City", "DHA"). 
- CRITICAL: If the user provides a hyper-local neighborhood (like "Hostel City" or "Bahria Town"), you MUST extract it as the location, not as part of the keyword.
- If you know the broader city context for a highly specific local area, append it to help mapping services (e.g., return "Hostel City, Islamabad" instead of just "Hostel City").
- "keyword" is the kind of business or niche being searched for — this can be ANY category, not just common ones.
- If either piece is genuinely missing from the query, return null for that field.
- Do not invent a location or keyword that isn't implied by the query.
- For gibberish, unrelated questions, greetings, or requests that are not business searches, return null for both fields. Do not force arbitrary words into either field.

Examples:
"restaurants in lahore" -> {"location": "Lahore", "keyword": "restaurants"}
"computer shops in hostel city" -> {"location": "Hostel City, Islamabad", "keyword": "computer shops"}
"find gyms near DHA phase 2" -> {"location": "DHA Phase 2", "keyword": "gyms"}
"dentists" -> {"location": null, "keyword": "dentists"}
"asdfghjkl" -> {"location": null, "keyword": null}
"hello, how are you?" -> {"location": null, "keyword": null}`;

// Constrains Gemini to always return exactly this shape — far more
// reliable than relying on prompt instructions alone, which is what was
// causing inconsistent results across different query types.
const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    location: { type: Type.STRING, nullable: true },
    keyword: { type: Type.STRING, nullable: true },
  },
  required: ["location", "keyword"],
};

/** Strips accidental markdown code fences, in case the model adds them anyway. */
function cleanJsonText(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
}

/** Removes control characters and extra spaces, and caps the length. */
function tidy(value: unknown): string {
  if (typeof value !== "string") return "";
  return (
    value
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_FIELD_LENGTH)
  );
}

/** One place to build every error response, so they all have the same shape. */
function fail(
  error: string,
  status: number,
  code: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {}
) {
  return NextResponse.json(
    { error, code, ...extra },
    { status, headers: { "Cache-Control": "no-store", ...headers } }
  );
}

class AiTimeoutError extends Error {
  constructor() {
    super("The AI request timed out.");
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AiTimeoutError()), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Turns whatever Gemini threw into a clear message and the right HTTP status. */
function describeGeminiError(error: unknown) {
  
  if (error instanceof AiTimeoutError) return { status: 504, code: "AI_TIMEOUT", message: "AI search took too long. Retry or use manual search." };
  const rawStatus = (error as { status?: unknown } | null)?.status;
  const status = typeof rawStatus === "number" ? rawStatus : undefined;
  const text = error instanceof Error ? error.message.toLowerCase() : "";

  if (status === 429 || text.includes("quota") || text.includes("resource_exhausted") || text.includes("rate limit")) {
    return {
      status: 429,
      code: "AI_BUSY",
      message: "AI search is busy right now. Try again in a minute, or use manual search.",
    };
  }
  if (status === 401 || status === 403 || text.includes("api key") || text.includes("permission")) {
    return {
      status: 500,
      code: "AI_CONFIG",
      message: "AI search isn't set up correctly. Use manual search for now.",
    };
  }
  if (status === 404 || text.includes("not found")) {
    return {
      status: 502,
      code: "AI_MODEL",
      message: "The AI model isn't available right now. Use manual search for now.",
    };
  }
  if (status === 500 || status === 503 || text.includes("unavailable") || text.includes("overloaded")) {
    return {
      status: 503,
      code: "AI_UNAVAILABLE",
      message: "AI search is temporarily unavailable. Use manual search for now.",
    };
  }
  return {
    status: 502,
    code: "AI_FAILED",
    message: "AI search is unavailable right now. Use manual search for now.",
  };
}

export async function POST(request: NextRequest) {
  const trace = performanceTrace("parse_query");
  let outcome: "success" | "failed" | "not_completed" = "not_completed";
  try {
    // Auth identity and status come from the database; quota must be shared across instances.
    const { userId, organizationId } = await chatAccess(true);
    trace.mark("auth");
    // 3. The request must be valid JSON with a usable query.
    let body: unknown;
    try {
      body = await readLimitedJson(request, 4_096);
    } catch (error) {
      if (error instanceof RequestSecurityError) return fail(error.message, error.status, "INVALID_REQUEST");
      return fail("That request couldn't be read. Please try again.", 400, "INVALID_REQUEST");
    }

    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid request.", 400, "INVALID_QUERY");
    }
    const { query } = parsed.data;
    if (!/\p{L}/u.test(query)) return fail("Enter a business type and location, for example restaurants in Islamabad.", 422, "NOTHING_FOUND");
    const queryError = searchTextError(query);
    if (queryError) return fail(queryError + " Try restaurants in Islamabad.", 422, "INVALID_QUERY");
    trace.mark("validation");

    // 4. The AI key must be configured.
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("[api/ai/parse-query] GEMINI_API_KEY is not set.");
      return fail("AI search isn't set up yet. Use manual search for now.", 500, "AI_CONFIG");
    }

    // 5. Lead limit. Checked BEFORE Gemini is called, so an account that is
    //    out of leads never costs you an AI request. If the check itself
    //    fails (for example a database cold start), stop rather than spend.
    let usage: LeadUsage;
    try {
      usage = await getLeadUsage(organizationId);
      trace.mark("usage");
    } catch (error) {
      console.error("[api/ai/parse-query] usage check failed");
      return fail("Couldn't check your lead limit. Please try again in a moment.", 503, "USAGE_CHECK_FAILED");
    }

    if (usage.reached) {
      return fail(
        `You've used all ${usage.limit} leads on your account.`,
        403,
        "LEAD_LIMIT_REACHED",
        { usage }
      );
    }

    // Only real, valid, quota-eligible Gemini calls consume shared AI budgets.
    await enforceSecurityRateLimit("gemini-parse", organizationId, AI_CALLS_PER_MINUTE, 60_000);
    await enforceSecurityRateLimit("gemini-user-day", userId, 60, 86_400_000);
    await enforceSecurityRateLimit("gemini-global-day", "global", 200, 86_400_000);


    trace.mark("rate_limits");
    // 6. Ask Gemini, with a time limit.
    const ai = new GoogleGenAI({ apiKey });

    let rawText: string | undefined;
    try {
      const response = await trace.measure("gemini", () => withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: query,
          config: {
            systemInstruction: SYSTEM_PROMPT,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
            temperature: 0,
          },
        }),
        GEMINI_TIMEOUT_MS
      ));
      rawText = response.text;
    } catch (error) {
      outcome = "failed";
      const { message, status, code } = describeGeminiError(error);
      console.error("[api/ai/parse-query] Gemini unavailable", code, status);
      return fail(message, status, code);
    }

    if (!rawText) {
      return fail("The AI didn't answer. Try again, or use manual search.", 502, "AI_EMPTY");
    }

    // 7. Read the answer.
    let extracted: { location?: unknown; keyword?: unknown };
    try {
      extracted = JSON.parse(cleanJsonText(rawText));
    } catch {
      console.error("[api/ai/parse-query] failed to parse model output");
      return fail("AI search returned an unreadable answer. Retry or use manual search.", 502, "AI_UNREADABLE");
    }

    if (!extracted || typeof extracted !== "object" ||
        !(extracted.location === null || typeof extracted.location === "string") ||
        !(extracted.keyword === null || typeof extracted.keyword === "string")) {
      return fail("AI search returned an incomplete answer. Retry or use manual search.", 502, "AI_UNREADABLE");
    }
    const location = tidy(extracted?.location);
    const keyword = tidy(extracted?.keyword);

    if (!location && !keyword) {
      return fail(
        "Couldn't find a business type and location. Try something like “restaurants in Islamabad”.",
        422,
        "NOTHING_FOUND"
      );
    }

    // Incomplete intent must not trigger a paid scrape.
    if (!location) return fail("Which city or area should we search? Try restaurants in Islamabad.", 422, "MISSING_LOCATION");
    if (!keyword) return fail("What type of businesses should we search for? Try restaurants in Islamabad.", 422, "MISSING_KEYWORD");
    if (typeof extracted.location !== "string" || typeof extracted.keyword !== "string" || manualSearchError(extracted.location, extracted.keyword)) return fail("Enter a valid business type and location, such as restaurants in Islamabad.", 422, "INVALID_QUERY");
    const missing: string[] = [];

    trace.mark("format");
    outcome = "success";
    return NextResponse.json(
      { location, keyword, missing, leadsRemaining: usage.remaining },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    outcome = "failed";
    if (error instanceof ChatAccessError) return fail(error.message, error.status, "UNAUTHORIZED");
    if (error instanceof SecurityRateLimitError) return fail("AI search limit reached. Try again later.", 429, "RATE_LIMITED", {}, {"Retry-After": String(error.retryAfterSeconds)});
    console.error("[api/ai/parse-query] unexpected error");
    return fail("Something went wrong. Please try again, or use manual search.", 500, "UNEXPECTED");
  } finally {
    trace.finish(outcome);
  }
}