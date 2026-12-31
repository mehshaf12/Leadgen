import Link from "next/link";
import { auth } from "@/auth";
import { AnalyticsChoice } from "@/components/site-analytics";
import { site, guides, slugs } from "@/lib/discovery";
import { NavBar } from "./nav-bar";
import { GuideSearch } from "./guide-search";

type Props = {
  path: string; title: string; intro: string; city: string; keyword: string;
  children: React.ReactNode; tool?: boolean;
};

export async function ResourceShell({ path, title, intro, city, keyword, children, tool }: Props) {
  const signedIn = Boolean((await auth())?.user);
  const schema = {
    "@context": "https://schema.org", "@type": "WebPage", url: site + path,
    name: title, description: intro, inLanguage: "en",
    isPartOf: { "@id": site + "/#website" },
    author: { "@type": "Person", name: "Mehshaf Kamran", url: site + "/about" },
    breadcrumb: { "@type":"BreadcrumbList", itemListElement: [
      { "@type":"ListItem", position:1, name:"LeadGen", item:site+"/" },
      { "@type":"ListItem", position:2, name:title, item:site+path },
    ] },
  };
  const search = <GuideSearch signedIn={signedIn} city={city} keyword={keyword} />;
  return <div className="min-h-screen bg-[#070e1c] text-[#deeaf4]" style={{backgroundImage:"radial-gradient(ellipse 80% 550px at 81% 0%, #123752 0%, transparent 90%)"}}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}} />
    <NavBar isAuthenticated={signedIn} />
    <main className="mx-auto max-w-5xl px-5 pt-36 pb-24 sm:px-10 sm:pt-40">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold uppercase tracking-[.17em] text-[#88dff8]">
        <Link href="/" className="hover:underline">LeadGen</Link> / {tool ? "Free tool" : "Field guide"}
      </nav>
      <h1 className="mt-5 max-w-4xl text-balance font-display text-[2.4rem] leading-[1.12] tracking-tight sm:text-6xl">{title}</h1>
      <p className="mt-5 max-w-3xl text-lg leading-relaxed text-[#b7cbdc]">{intro}</p>
      {!tool && search}
      {children}
      {tool && <><h2 className="mt-14 text-2xl font-semibold">Find businesses for your first list</h2>{search}</>}
      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-white/15 py-6 text-sm text-[#b7cbdc]">
        <Link className="hover:underline" href="/about">Built by Mehshaf Kamran</Link>
        <Link className="text-[#91e2fb] hover:underline sm:ml-auto" href="/#hero-demo">Explore sample leads</Link>
        <Link className="rounded-lg bg-[#bed8e9] px-5 py-3 font-semibold text-[#081427] hover:bg-[#91def8]" href={signedIn ? "/dashboard" : "/register"}>{signedIn ? "Find businesses" : "Create a free account"}</Link>
      </div>
      <nav aria-label="Related guides and tools" className="mt-6 grid gap-4 text-[#c5dbeb] sm:grid-cols-2">
        {[...slugs.map(key => ["/"+key, guides[key].title]), ["/lead-tracking-spreadsheet","Free lead tracking spreadsheet"], ["/web-design-outreach-templates","Web design outreach templates"]]
          .filter(([href]) => href !== path).map(([href,name]) => <Link prefetch={false} key={href} href={href} className="hover:text-[#91def8] hover:underline">{name} ↗</Link>)}
      </nav>
      <AnalyticsChoice />
    </main>
  </div>;
}
