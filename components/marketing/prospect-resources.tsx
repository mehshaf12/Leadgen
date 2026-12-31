import Link from "next/link";
import { ArrowUpRight, FileSpreadsheet, MessageSquareText, Search } from "lucide-react";

const resources = [
  { icon: Search, title: "Find businesses without websites", href: "/find-businesses-without-websites", detail: "See which listings need a second look before you offer a site." },
  { icon: MessageSquareText, title: "Write a web design pitch", href: "/web-design-outreach-templates", detail: "Adapt a short email or direct message to the business you found." },
  { icon: FileSpreadsheet, title: "Track your leads in a spreadsheet", href: "/lead-tracking-spreadsheet", detail: "Get a free CSV for Excel or Google Sheets with space for follow-ups." },
];

export function ProspectResources() {
  return <section aria-labelledby="free-resources" className="relative mx-auto max-w-6xl px-6 py-14 sm:px-10 sm:py-24">
    <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#91def8]">Free resources · No sign-up</p>
    <h2 id="free-resources" className="mt-4 mb-9 font-display text-4xl tracking-tight text-[#deeaf4] sm:text-5xl">From a local lead to a first message</h2>
    <div className="grid gap-6 sm:grid-cols-3">
      {resources.map(({ icon: Icon, title, href, detail }) =>
        <Link key={href} href={href} prefetch={false} className="group border-t border-[#7799ad]/40 py-5 hover:border-[#91def8]">
          <span className="flex justify-between text-[#91def8]"><Icon aria-hidden /><ArrowUpRight size={18} aria-hidden /></span>
          <span className="mt-5 block text-xl font-semibold text-[#deeaf4] group-hover:text-[#91def8]">{title}</span>
          <span className="mt-2 block text-base leading-relaxed text-[#adc3d7]">{detail}</span>
        </Link>)}
    </div>
  </section>;
}
