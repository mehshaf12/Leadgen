// Recovery is read-only: exact correlation, no replay of ambiguous requests.
export function hasSavedTurn(history: readonly { role: string; requestId?: string }[], requestId: string): boolean {
  return history.some(m => m.role === "user" && m.requestId === requestId)
    && history.some(m => m.role === "assistant" && m.requestId === requestId);
}
export async function fetchSavedTurn(url: string, parent: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (parent.aborted) abort();
  else parent.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 3000);
  try { return await fetch(url, { method: "GET", cache: "no-store", signal: controller.signal }); }
  finally { clearTimeout(timeout); parent.removeEventListener("abort", abort); }
}
