import { notFound } from "next/navigation";

import { auth } from "@/auth";
import { sessionIsAdmin, isAdminEmail } from "@/lib/admin-email";
import { prisma } from "@/lib/prisma";

/** For API routes: returns the session if the caller is the admin, otherwise null. */
export async function requireAdmin() {
  const session = await auth();
  if (!sessionIsAdmin(session) || !session?.user?.id) return null;
  // Recheck the role/disabled flag and configured admin identity at the DB boundary.
  // Session claims alone must never grant cross-tenant administrator power.
  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, disabledAt: true },
    });
    if (!user || user.disabledAt || !isAdminEmail(user.email)) return null;
    return session;
  } catch {
    return null;
  }
}

/**
 * For admin pages: shows the normal 404 page to anyone who isn't the admin.
 * Call it in EVERY admin page, not only the layout. Next.js can render a page
 * and its layout at the same time, so a layout check alone is not enough.
 */
export async function requireAdminPage() {
  const session = await requireAdmin();
  if (!session) notFound();
  return session;
}