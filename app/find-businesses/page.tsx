// app/find-businesses/page.tsx
import Link from "next/link";
import { Search } from "lucide-react";

import { auth } from "@/auth";
import { NavBar } from "@/components/marketing/nav-bar";
import { GradientMesh } from "@/components/ui/gradient-mesh";
import { Button } from "@/components/ui/button";

export default async function FindBusinessesPage() {
  const session = await auth();

  return (
    <div className="flex min-h-full flex-col">
      <NavBar isAuthenticated={Boolean(session?.user)} />
      <section className="relative flex flex-1 items-center justify-center overflow-hidden px-6 py-24">
        <GradientMesh />
        <div className="flex max-w-md flex-col items-center text-center">
          <Search className="mb-4 size-8 text-accent-violet" />
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Find Businesses — coming soon
          </h1>
          <p className="mt-3 text-muted-foreground">
            This page will show off what LeadGen can find. For now, create an
            account and try a real search from your dashboard.
          </p>
          <Button asChild className="mt-8">
            <Link href="/register">Get started</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}