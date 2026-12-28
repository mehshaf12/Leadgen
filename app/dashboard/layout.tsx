import { redirect } from "next/navigation";

import { FavoriteProvider } from "@/components/ui/favorite-button";
import { auth } from "@/auth";
import { NavBar } from "@/components/marketing/nav-bar";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { GradientMesh } from "@/components/ui/gradient-mesh";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="dashboard-scope relative flex h-[100dvh] min-h-0 w-full flex-col overflow-hidden bg-background">
      <GradientMesh className="opacity-40" />
      <NavBar isAuthenticated user={session.user} />

      <FavoriteProvider key={session.user.id}>
        <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden pt-[72px] sm:pt-[76px]">
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">{children}</div>
        </div>
      </FavoriteProvider>
      <ChatWidget />
    </div>
  );
}