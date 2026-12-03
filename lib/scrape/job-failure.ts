export const ambiguousStart = "Provider start unconfirmed. Allowance released. Review provider history.";

export function jobFailureMessage(status: string, message: string | null) {
  if (status !== "FAILED") return null;
  if (message === ambiguousStart) return "Your allowance was released. Ask an administrator to check the provider run before starting this search again.";
  return "The search could not finish. Check your remaining allowance before starting a new search.";
}
