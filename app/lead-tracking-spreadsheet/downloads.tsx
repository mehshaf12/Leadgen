"use client";

import { Download } from "lucide-react";
import { record } from "@/components/site-analytics";

export function Downloads() {
  return <section className="mt-7">
    <div className="flex flex-wrap gap-3">
      {[["lead-tracker.csv","Download blank CSV"],["lead-tracker-example.csv","Download with examples"]].map(([file,label]) =>
        <a key={file} download href={"/"+file} onClick={()=>record("template_download")}
          className="flex items-center gap-3 rounded-xl border border-[#82b8d7]/50 px-5 py-3 font-semibold first:bg-[#bce3f3] first:text-[#081427] hover:border-[#98eaff]">
          <Download size={17} aria-hidden />{label}
        </a>)}
    </div>
    <h2 className="mt-12 text-2xl font-semibold">Inside the example spreadsheet</h2>
    <div className="mt-5 divide-y divide-[#36516a] border-y border-[#36516a]">
      {[["Cedar Room Studio","Research","Check the portfolio link"],
        ["Harbor Dental","Replied","Send the requested sketch"],
        ["Maple Salon","Do not contact","No further outreach"]].map(([name,stage,task]) =>
        <div key={name} className="grid gap-1 py-4 sm:grid-cols-3">
          <strong>{name}</strong><span className="text-[#91def8]">{stage}</span><span className="text-[#bdd1e3]">{task}</span>
        </div>)}
    </div>
  </section>;
}
