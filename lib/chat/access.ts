import { auth } from "@/auth";


export class ChatAccessError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function chatAccess(allowAdmin = false) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new ChatAccessError(401, "Your session has expired. Please sign in again.");
  // auth() invokes our JWT callback on every request. That callback reads the
  // current membership, rejects disabled accounts and fails closed on DB errors.
  const { organizationId, role } = session.user;
  if (!organizationId || !role || (!allowAdmin && role === "ADMIN")) {
    throw new ChatAccessError(403, "This account cannot use the assistant.");
  }
  return { userId, organizationId };
}
