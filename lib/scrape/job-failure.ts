export const ambiguousStart = "Provider start unconfirmed. Allowance released. Review provider history.";

export function jobFailureMessage(status: string, message: string | null) {
  if (status !== "FAILED") return null;
  if (message === ambiguousStart) return "Your allowance was released. Ask an administrator to check the provider run before starting this search again.";
  if (message === "Provider search failed. Allowance released." ||
      message === "Provider search failed or was cancelled. Allowance released.") {
    return "The map provider couldn’t finish this search. No leads were charged. Try the full city name and country.";
  }
  if (message?.endsWith("Allowance released.")) return "Search stopped. No leads were charged.";
  return "Search failed. Check recent activity for details.";
}
