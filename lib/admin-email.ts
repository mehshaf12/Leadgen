import type { Session } from "next-auth";

/**
 * The one account that may open the admin area.
 * Change it by setting ADMIN_EMAIL in your environment.
 */
export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? "")
  .trim()
  .toLowerCase();

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(ADMIN_EMAIL && email && email.trim().toLowerCase() === ADMIN_EMAIL);
}

/**
 * True when this session belongs to the admin AND was created by signing in
 * with Google (auth.ts decides that when the session is created). A password
 * login with the same email is never an admin session.
 */
export function sessionIsAdmin(session: Session | null | undefined): boolean {
  return Boolean((session?.user as { isAdmin?: boolean } | undefined)?.isAdmin);
}