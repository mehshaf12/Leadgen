import Link from "next/link";
import { ArrowUpRight, MapPin, Search } from "lucide-react";
import { auth } from "@/auth";
import { NavBar } from "./nav-bar";
import { guides, slugs, publicMeta, type Guide } from "@/lib/discovery";

export function guideMeta(slug: Guide) {
  return publicMeta("/" + slug, guides[slug].title, guides[slug].description);
}

export default async function GuidePage({ slug }: { slug: Guide }) {
  const signedIn = Boolean((await auth())?.user);
  const g = guides[slug];
  const params = new URLSearchParams({ location: g.city, keyword: g.keyword });
  return (
    <div className="min-h-screen bg-[#070e1c] text-[#deeaf4]" style={{backgroundImage:"radial-gradient(ellipse at 78% 8%, #10334b 0%, transparent 45%)"}}>
      <NavBar isAuthenticated={signedIn} />
      <main className="mx-auto max-w-5xl px-6 pt-36 pb-20 sm:px-10 sm:pt-44">
        <p className="text-xs font-semibold tracking-[.2em] text-[#80dcf6] uppercase">LeadGen / Field guide</p>
        <h1 className="mt-5 max-w-3xl text-balance font-display text-4xl leading-tight tracking-tight sm:text-6xl">{g.title}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#b7cbdc]">{g.intro}</p>
        <div className="mt-9 flex flex-wrap items-center gap-4 border-y border-white/15 py-5">
          <span className="flex items-center gap-2"><Search size={18} aria-hidden />{g.keyword}</span>
          <span className="flex items-center gap-2 text-[#85def5]"><MapPin size={17} aria-hidden />{g.city}</span>
          <Link href={signedIn ? "/dashboard?" + params : "/#hero-demo"} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#c1d6e6] px-5 font-semibold text-[#081427] hover:bg-[#91def8] sm:ml-auto">
            {signedIn ? "Review this search" : "Try the free demo"} <ArrowUpRight size={17} aria-hidden />
          </Link>
        </div>
        <ol className="mt-10 grid gap-9 md:grid-cols-3">
          {g.steps.map(([heading, body], i) => <li key={heading}>
            <span className="font-mono text-sm text-[#83d9ed]">0{i + 1}</span>
            <h2 className="my-2 text-xl font-semibold">{heading}</h2>
            <p className="leading-7 text-[#b7cbdc]">{body}</p>
          </li>)}
        </ol>
        <aside className="my-10 max-w-3xl border-l-2 border-[#72d5ef] pl-5 text-lg leading-8">{g.tip}</aside>
        <Link className="inline-flex items-center gap-2 text-[#90e1fa] hover:underline" href={signedIn ? "/dashboard" : "/register"}>{signedIn ? "Find businesses" : "Create a free account"} <ArrowUpRight size={17} aria-hidden /></Link>
        <nav aria-label="Related guides" className="mt-14 flex flex-wrap gap-x-6 gap-y-4 border-t border-white/15 pt-7 text-sm">
          {slugs.filter(key => key !== slug).map(key => <Link key={key} className="hover:underline" href={"/" + key}>{guides[key].label}</Link>)}
        </nav>
      </main>
    </div>
  );
}
