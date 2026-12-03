import { auth } from "@/auth";
import { getPlatformMetrics } from "@/lib/server/platform-metrics";
import { LandingPage } from "@/components/marketing/landing-page";

export default async function RootPage() {
  const [session, metrics] = await Promise.all([
    auth(),
    getPlatformMetrics().catch(() => {
      // Never claim that a failed read means zero leads.
      console.warn("[homepage] Platform totals temporarily unavailable");
      return null;
    }),
  ]);
  return <LandingPage isAuthenticated={Boolean(session?.user)} metrics={metrics} />;
}
