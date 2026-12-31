import { publicMeta, site } from "@/lib/discovery";
import { auth } from "@/auth";
import { getPlatformMetrics } from "@/lib/server/platform-metrics";
import { LandingPage } from "@/components/marketing/landing-page";

export const metadata = {
  ...publicMeta("/", "Free Local Lead Finder for Freelancers & Agencies",
    "Find local businesses by city, filter for missing websites, check phone details and draft a personal pitch. Start with 50 free leads from LeadGen."),
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || "TQvOQ9RDPVl6dH-2AEWnKN5bUMX-14mI5MYvghQMI1I",
  },
};

const appSchema = {
  "@type": "WebApplication", "@id": site + "/#app", name: "LeadGen",
  creator: { "@type": "Person", name: "Mehshaf Kamran", url: site + "/about" },
  image: site + "/share-card",
  featureList: ["Local business search", "Website and phone filters", "AI outreach drafts", "CSV export"],
  url: site, applicationCategory: "BusinessApplication", operatingSystem: "Web",
  description: metadata.description, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

const graph = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": site + "/#website", name: "LeadGen",
      alternateName: ["LeadGen by Mehshaf", "tryleadgen.app"], url: site + "/",
      about: { "@id": site + "/#app" }, inLanguage: "en" },
    appSchema,
  ],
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
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }} />
    <LandingPage isAuthenticated={Boolean(session?.user)} metrics={metrics} />
  </>;
}
