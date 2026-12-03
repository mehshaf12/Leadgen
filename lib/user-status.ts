import { prisma } from "@/lib/prisma";

export type UserStatus = {
  exists: boolean;
  disabled: boolean;
  organizationId: string | null;
  role: string | null;
  email: string | null;
};

// Security-sensitive status checks deliberately query the authoritative database.
// A per-process cache would allow a disabled user to keep access on other instances.
export async function getUserStatus(userId: string): Promise<UserStatus> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { disabledAt: true, organizationId: true, role: true, email: true },
  });

  const status: UserStatus = user
    ? {
        exists: true,
        disabled: user.disabledAt !== null,
        organizationId: user.organizationId,
        role: user.role,
        email: user.email,
      }
    : { exists: false, disabled: false, organizationId: null, role: null, email: null };

  return status;
}

/** Forget a user's cached status, so a change (like disabling them) applies right away. */
export function clearUserStatus(userId: string) {
  // No local cache remains. Retained for compatibility with admin calls.
}