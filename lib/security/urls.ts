/** Only browser-safe external HTTP(S) destinations may come from scraped data. */
export function safeExternalUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  const input = value.trim();
  if (!input || /[\u0000-\u001F\u007F]/.test(input)) return null;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}
