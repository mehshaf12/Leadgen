/** Plain business search text, not markup or arbitrary symbols. Unicode names,
 * numbers in addresses, and normal punctuation (I-8, St. John's, R&D) are valid.
 * Keep the typed value intact for IME/paste; reject invalid submissions visibly.
 */
export function searchTextError(value: string): string | null {
  const text = value.trim();
  if (!/\p{L}/u.test(text)) return "Use a business type or location containing letters.";
  if (!/^[\p{L}\p{M}\p{N} .,'’&()\/\-–]+$/u.test(text) || /[.,'’&\/\-–]{2,}/u.test(text)) {
    return "Use letters, numbers and ordinary name or address punctuation only. Remove unsupported symbols.";
  }
  return null;
}

/** Match the existing server-side manual search constraints. */
export function manualSearchError(location: string, keyword: string): string | null {
  if (!location.trim() || !keyword.trim()) return "Enter a location and business type to start a search.";
  if (location.trim().length > 120 || keyword.trim().length > 120) return "Keep the location and business type to 120 characters or fewer.";
  return searchTextError(location) ?? searchTextError(keyword);
}

/** A bounded client request, including response-body reading. Never retries a POST. */
export async function searchJson(url: string, init: RequestInit, timeoutMs: number, parent?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (parent?.aborted) abort();
  else parent?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body = await response.json().catch(error => {
      if (response.ok || controller.signal.aborted) throw error;
      return null;
    });
    return { response, body };
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener("abort", abort);
  }
}

// Expand only a complete city alias. Never rewrite a district or a street address.
export function normalizeSearchCity(value: string) {
  const city = value.trim();
  const match = /^(?:d[. -]*g[. -]*khan|dera +ghazi +khan)(?:(?: *, *| +)(pk|pakistan))?$/i.exec(city);
  if (!match) return city;
  return match[1] ? "Dera Ghazi Khan, Pakistan" : "Dera Ghazi Khan";
}
