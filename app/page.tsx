import { publicMeta, site } from "@/lib/discovery";
import { auth } from "@/auth";
import { getPlatformMetrics } from "@/lib/server/platform-metrics";
import { LandingPage } from "@/components/marketing/landing-page";

export const metadata = {
  ...publicMeta("/", "Find Local Business Leads for Freelancers and Agencies",
    "Search by city and business type, find businesses with no website listed, check phone numbers and draft personalized outreach for free with LeadGen."),
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || "TQvOQ9RDPVl6dH-2AEWnKN5bUMX-14mI5MYvghQMI1I",
  },
};

const appSchema = {
  "@context": "https://schema.org", "@type": "WebApplication", name: "LeadGen",
  url: site, applicationCategory: "BusinessApplication", operatingSystem: "Web",
  description: metadata.description, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default async function RootPage() {
  const [session, metrics] = await Promise.all([
    auth(),
    getPlatformMetrics().catch(() => {
      // Never claim that a failed read means zero leads.
      console.warn("[homepage] Platform totals temporarily unavailable");
      return null;
    }),
  ]);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }} />
    <LandingPage isAuthenticated={Boolean(session?.user)} metrics={metrics} />
  </>;
}
