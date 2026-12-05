import NextAuth from "next-auth";
import type { Adapter, AdapterUser } from "next-auth/adapters";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin-email";
import { getUserStatus } from "@/lib/user-status";
import { enforceSecurityRateLimit, SecurityRateLimitError } from "@/lib/security/rate-limit";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  password: z.string().min(8).max(128),
});

/* -------------------------------------------------------------------------- */
/*  Adapter                                                                   */
/*  The stock Prisma adapter can't create a user in your schema, because      */
/*  every User needs an Organization and the avatar column is `imageUrl`.     */
/*  So createUser and updateUser are overridden. Everything else is stock.    */
/* -------------------------------------------------------------------------- */

type DbUser = {
  id: string;
  email: string;
  name: string | null;
  imageUrl: string | null;
  emailVerified: Date | null;
};

function toAdapterUser(user: DbUser): AdapterUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.imageUrl,
    emailVerified: user.emailVerified,
  };
}

function makeSlug(base: string) {
  const clean =
    base
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "workspace";
  const suffix = globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 6);
  return `${clean}-${suffix}`;
}

const baseAdapter = PrismaAdapter(prisma);

const adapter: Adapter = {
  ...baseAdapter,

  // PostgreSQL text equality is case-sensitive; OAuth/credentials must not
  // treat differently-cased copies of an email as separate identities.
  async getUserByEmail(email) {
    const user = await prisma.user.findFirst({
      where: { email: { equals: email.trim(), mode: "insensitive" } },
      select: { id: true, email: true, name: true, imageUrl: true, emailVerified: true },
    });
    return user ? toAdapterUser(user) : null;
  },

  // First-time Google user: create their Organization and User together.
  async createUser(data) {
    const displayName = data.name?.trim() || data.email.split("@")[0];

    const user = await prisma.user.create({
      data: {
        name: data.name ?? null,
        email: data.email.trim().toLowerCase(),
        emailVerified: data.emailVerified ?? null,
        imageUrl: data.image ?? null,
        role: "OWNER",
        organization: {
          create: {
            name: `${displayName}'s organization`,
            slug: makeSlug(displayName),
          },
        },
      },
    });

    return toAdapterUser(user);
  },

  async updateUser(data) {
    const { id, name, email, emailVerified, image } = data;

    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(email !== undefined && { email }),
        ...(emailVerified !== undefined && { emailVerified }),
        ...(image !== undefined && { imageUrl: image }),
      },
    });

    return toAdapterUser(user);
  },
};

/* -------------------------------------------------------------------------- */
/*  Auth.js                                                                   */
/* -------------------------------------------------------------------------- */

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter,
  session: {
    // Credentials provider requires JWT session strategy (no DB session row
    // is created for credential logins under Auth.js). Google uses it too.
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
    // Google errors (for example a cancelled sign-in) land on /login?error=...
    error: "/login",
  },
  providers: [
    Google({
      // Reads AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from your environment.
      // Do not merge a verified Google identity into an unverified password
      // account; otherwise pre-registration of another person's email can hijack it.
      allowDangerousEmailAccountLinking: false,
      authorization: { params: { prompt: "select_account" } },
    }),
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials, request) {
        try {
          const parsed = credentialsSchema.safeParse(rawCredentials);
          if (!parsed.success) return null;

          const { email, password } = parsed.data;
          // Always consume a distributed attempt before doing credential verification.
          await enforceSecurityRateLimit("password-login", email, 15, 15 * 60_000);
          // Auxiliary network limit; only trust forwarding headers when the hosting
          // platform strips client-supplied values. Email limit remains primary.
          const network = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
          if (network) await enforceSecurityRateLimit("password-login-network", network, 100, 15 * 60_000);

          const user = await prisma.user.findFirst({
            where: { email: { equals: email, mode: "insensitive" } },
          });

          // Google-only accounts have no passwordHash, so they can't use this form.
          if (!user || !user.passwordHash) return null;

          // Disabled by the admin: no password login.
          if (user.disabledAt) return null;

          const isValidPassword = await bcrypt.compare(
            password,
            user.passwordHash
          );

          if (!isValidPassword) return null;

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            image: user.imageUrl,
          };
        } catch (error) {
          if (!(error instanceof SecurityRateLimitError)) console.error("[auth] authorize() failed");
          return null;
        }
      },
    }),
  ],
  events: {
    // Remembers when each account last signed in (shown in the admin area).
    async signIn({ user }) {
      if (!user?.id) return;
      await prisma.user
        .update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
        .catch(() => {});
    },
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;

      // Only accept Google accounts whose email Google has verified.
      if (profile?.email_verified !== true || !profile.email) return false;

      // Disabled by the admin: no Google login either.
      try {
        const existing = await prisma.user.findFirst({
          where: { email: { equals: profile.email, mode: "insensitive" } },
          select: { disabledAt: true },
        });
        if (existing?.disabledAt) return false;
        if (!existing) {
          // Portfolio spend guard: an attacker with many Google accounts cannot
          // create unlimited 50-lead workspaces in a single day.
          await enforceSecurityRateLimit("google-signup-global", "global", 100, 86_400_000);
        }
      } catch (error) {
        console.error("[auth] signIn() status check failed");
        return false;
      }

      return true;
    },
    async jwt({ token, user, account, profile }) {
      // Right after signing in: remember who this is and HOW they signed in.
      if (user?.id) {
        token.userId = user.id;
        token.provider = account?.provider;
        // Admin = the admin email, signed in through Google. A password login
        // with the same email is never an admin session.
        token.isAdmin = account?.provider === "google" && profile?.email_verified === true && isAdminEmail(profile.email) && isAdminEmail(user.email);
      }

      const userId = token.userId as string | undefined;
      if (!userId) return token;

      // Checked against the database on every request: keeps organizationId
      // and role fresh, and ends the session if the admin disabled the account.
      try {
        const status = await getUserStatus(userId);
        if (!status.exists || status.disabled) return null;
        token.organizationId = status.organizationId;
        token.role = status.role;
        // Recheck admin identity, but never elevate a session that was not
        // established by Google with the configured, verified admin email.
        token.isAdmin = token.isAdmin === true && token.provider === "google" && isAdminEmail(status.email);
      } catch (error) {
        // Fail closed if the database cannot verify that the user is still enabled.
        console.error("[auth] jwt status verification unavailable");
        return null;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.user.organizationId = token.organizationId as string;
        session.user.role = token.role as string;
        (session.user as typeof session.user & { isAdmin?: boolean }).isAdmin =
          Boolean(token.isAdmin);
      }
      return session;
    },
  },
});