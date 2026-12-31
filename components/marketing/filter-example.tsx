"use client";

import { useState } from "react";

const examples = [
  { name: "Cedar Room Studio", link: "", phone: true },
  { name: "Form & Tile", link: "Social profile", phone: true },
  { name: "Space Nine", link: "", phone: false },
  { name: "Olive House", link: "Website", phone: true },
];

export function FilterExample() {
  const [noSite, filterSite] = useState(false);
  const [phone, filterPhone] = useState(false);
  const results = examples.filter(row => (!noSite || !row.link) && (!phone || row.phone));
  const chip = "cursor-pointer rounded-full border border-[#567188] px-4 py-2 text-sm aria-pressed:border-[#99defb] aria-pressed:bg-[#a2def4] aria-pressed:text-[#081427]";
  return <section className="my-10">
    <h2 className="text-2xl font-semibold">Try the No website filter</h2>
    <p className="mt-2 text-[#b7cbdc]">These four fictional listings show why a social link changes your results.</p>
    <div className="my-4 flex flex-wrap items-center gap-2">
      <button type="button" className={chip} aria-pressed={noSite} onClick={()=>filterSite(!noSite)}>No website</button>
      <button type="button" className={chip} aria-pressed={phone} onClick={()=>filterPhone(!phone)}>Has phone</button>
      <span aria-live="polite" className="ml-auto text-sm">{results.length} of 4</span>
    </div>
    <ul>{results.map(r => <li key={r.name} className="grid grid-cols-2 gap-1 border-t border-white/15 py-3 text-sm sm:grid-cols-3 sm:text-base">
      <strong className="col-span-2 sm:col-span-1">{r.name}</strong>
      <span className="text-[#a5d8eb]">{r.link || "Website not listed"}</span>
      <span className="text-right">{r.phone ? "Phone listed" : "No phone listed"}</span>
    </li>)}</ul>
  </section>;
}
