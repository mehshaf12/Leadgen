"use client";

import { ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { rememberDraft } from "./search-bridge";
import { record } from "@/components/site-analytics";

export function GuideSearch({ signedIn, city, keyword }: { signedIn: boolean; city: string; keyword: string }) {
  const router = useRouter();
  return <form action={signedIn ? "/dashboard" : "/register"} method="get"
    className="my-8 rounded-2xl border border-[#86c7e3]/25 bg-[#0b1c30] p-4 sm:p-6"
    onSubmit={event => {
      const form = event.currentTarget;
      const value = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value.trim();
      const draft = { keyword: value("keyword"), location: value("location") };
      if (!draft.keyword || !draft.location) { event.preventDefault(); return; }
      rememberDraft(draft);
      record("guide_search");
      // Keep visitors' searches out of analytics, account URLs and referrers.
      if (!signedIn) {
        event.preventDefault();
        router.push("/register");
      }
    }}>
    <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      {([["keyword", "Business type", keyword], ["location", "City or area", city]] as const).map(([name,label,value]) =>
        <label key={name} className="min-w-0 text-sm text-[#b7cbdc]">{label}
          <input required pattern=".*\S.*" title="Enter a search term" maxLength={120} name={name} defaultValue={value}
            className="mt-1 block h-12 w-full rounded-lg border border-[#46708a] bg-[#071322] px-3 text-base text-[#e0edf5] focus:outline-2 focus:outline-[#94ddff]" />
        </label>)}
      <button type="submit" className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-3 rounded-lg bg-[#bce3f3] px-5 font-semibold text-[#081427] transition-colors hover:bg-[#90def8]">
        {signedIn ? "Review search" : "Start free"} <ArrowUpRight size={17} aria-hidden />
      </button>
    </div>
    <p className="mt-3 text-sm leading-5 text-[#aac3d6]">{signedIn ? "Review the details in your dashboard before using any leads." : "New accounts get 50 free leads total. Review your search after signup before using any."}</p>
  </form>;
}
