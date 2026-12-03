import { requireAdminPage } from "@/lib/admin";
import { isAdminEmail } from "@/lib/admin-email";
import { prisma } from "@/lib/prisma";
import { AccountsTable, type AccountRow } from "./accounts-table";

// Always load fresh numbers.
export const dynamic = "force-dynamic";

export default async function AdminAccountsPage() {
  await requireAdminPage();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      lastLoginAt: true,
      disabledAt: true,
      // Only used to tell "has a password" apart. The hash is never sent to the browser.
      passwordHash: true,
      accounts: { select: { provider: true } },
      organization: {
        select: {
          id: true,
          name: true,
          plan: true,
          leadLimit: true,
          leadsGenerated: true,
          _count: { select: { scrapeJobs: true, businesses: true } },
        },
      },
    },
  });

  const rows: AccountRow[] = users.map((user) => {
    const methods: string[] = [];
    if (user.accounts.some((account) => account.provider === "google")) methods.push("Google");
    if (user.passwordHash) methods.push("Password");

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      disabled: user.disabledAt !== null,
      methods,
      isAdmin: isAdminEmail(user.email),
      organization: {
        id: user.organization.id,
        name: user.organization.name,
        plan: user.organization.plan,
        leadLimit: user.organization.leadLimit,
        leadsGenerated: user.organization.leadsGenerated,
        searches: user.organization._count.scrapeJobs,
        leadsSaved: user.organization._count.businesses,
      },
    };
  });

  return <AccountsTable accounts={rows} />;
}