"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { record } from "@/components/site-analytics";

const scenarios = [
  ["No site listed", "Website enquiry", "Is there a website where I can see your services? I found your listing but may have missed the link.", "I build simple sites that put services and enquiries in one place."],
  ["Mobile layout", "A mobile layout idea", "When I opened your service page on my phone, I had to zoom in to read the details.", "I could sketch a mobile layout with larger text and a clear enquiry button."],
  ["Booking link", "A booking idea", "How do customers request a date? I couldn’t find a booking link on your page.", "I could show you a short form that collects the date and group size in one step."],
];

export function Pitch() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState(true);
  const [scenario, setScenario] = useState(0);
  const [edited, setEdited] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [, subject, observation, offer] = scenarios[scenario];
  const greeting = "Hi " + (name.trim() || "there") + ", ";
  const draft = (email ? "Subject: " + subject + "\n\n" : "") + greeting + observation +
    (email ? "\n\n" : " ") + offer + " Would you like to see a sample?";
  const value = edited ?? draft;
  const chip = "cursor-pointer rounded-full border border-[#54758e] px-4 py-2 text-sm aria-pressed:bg-[#a2def4] aria-pressed:text-[#081427]";
  function reset() { setEdited(null); setStatus(""); }
  return <section aria-label="Customize your message" className="mt-8 grid gap-6 rounded-2xl border border-[#86c7e3]/25 bg-[#0b1c30] p-5 md:grid-cols-[2fr_3fr] sm:p-7">
    <div className="space-y-5">
      <fieldset disabled={edited !== null} className="space-y-5 disabled:opacity-60">
        <legend className="mb-3 font-semibold">Situation</legend>
        <div className="flex flex-wrap gap-2">{scenarios.map(([label], i) =>
          <button key={label} type="button" className={chip} aria-pressed={scenario===i} onClick={()=>{reset();setScenario(i)}}>{label}</button>)}</div>
        <div role="group" aria-label="Message format" className="flex gap-2">{["Email","DM"].map((label,i)=>
          <button key={label} className={chip} aria-pressed={email===(i===0)} onClick={()=>{reset();setEmail(i===0)}}>{label}</button>)}</div>
        <label className="block">Contact or studio name
          <input maxLength={80} value={name} onChange={e=>{reset();setName(e.target.value)}} className="mt-2 block h-12 w-full rounded-lg border border-[#54758e] bg-[#071322] px-3" placeholder="Optional" />
        </label>
      </fieldset>
      <p className="text-sm leading-6 text-[#aac3d6]">Your text stays in this tab. Check every detail before sending it yourself.</p>
    </div>
    <div>
      <label className="block font-semibold">Edit your draft
        <textarea rows={10} className="mt-3 block w-full rounded-lg border border-[#54758e] bg-[#071322] p-4 font-normal leading-6" value={value} onChange={e=>{setEdited(e.target.value);setStatus("")}} />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button disabled={!value.trim()} className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#bce3f3] px-4 py-3 font-semibold text-[#081427] disabled:opacity-50" onClick={async()=>{
          try { await navigator.clipboard.writeText(value); setStatus("Copied"); record("opener_copy"); }
          catch { setStatus("Select the draft and copy it manually."); }
        }}><Copy size={17} aria-hidden />Copy message</button>
        {edited !== null && <button className="cursor-pointer text-sm underline" onClick={reset}>Discard edits to change template</button>}
        <span role="status" className="text-sm text-[#91def8]">{status}</span>
      </div>
    </div>
  </section>;
}
