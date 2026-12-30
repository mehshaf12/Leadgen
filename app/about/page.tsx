import { publicMeta } from "@/lib/discovery";

import { auth } from "@/auth";
import { NavBar } from "@/components/marketing/nav-bar";
import { AboutMe } from "@/components/marketing/about-me";

export const metadata = publicMeta("/about", "About Mehshaf Kamran, creator of LeadGen", "Meet Mehshaf Kamran, the software engineering student who built LeadGen to help freelancers and agencies find local business leads.");

export default async function AboutPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[] }>;
}) {
  const [session, params] = await Promise.all([auth(), searchParams]);
  const requestingLeads = params.request === "more-leads";

  return (
    <>
      {/* The same navbar as the homepage */}
      <NavBar isAuthenticated={Boolean(session?.user)} />
      <AboutMe
        requestingLeads={requestingLeads}
        requesterName={requestingLeads ? session?.user?.name ?? "" : ""}
      />
    </>
  );
}