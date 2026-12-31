import Link from "next/link";
import { guides, publicMeta, type Guide } from "@/lib/discovery";
import { ResourceShell } from "./resource-shell";
import { FilterExample } from "./filter-example";

export function guideMeta(slug: Guide) {
  return publicMeta("/" + slug, guides[slug].title, guides[slug].description);
}

const fieldNotes = {
  "find-businesses": {
    title: "Which search would you run?",
    labels: ["Search in Karachi", "What to look for"],
    rows: [
      ["Photographers", "A broad mix. Check the category before assuming a studio does weddings."],
      ["Wedding photographers", "Look for full wedding galleries if you’re offering portfolio design."],
      ["Bridal studios", "A different audience. A service menu and trial appointment form may be more useful."],
    ],
    question: "How do I get phone numbers for local businesses?",
    answer: "Switch on Has phone. Open a result to compare the listing with the business’s own contact page. A listed number can belong to a shared reception desk. Ask who handles your topic before pitching.",
    link: "/lead-tracking-spreadsheet", action: "Organize the results in a free spreadsheet",
  },
  "find-businesses-without-websites": {
    title: "Which businesses actually need a website?",
    labels: ["What you find", "What to do next"],
    rows: [
      ["No link in the listing", "Search the exact name with the city. Match the address or phone before treating a result as the same business."],
      ["Only a social profile", "Check the bio and pinned posts for a booking page or portfolio. A social URL in the listing counts as a link in LeadGen."],
      ["A working site under another name", "Remove the lead from your first-site list. If you have a different offer, check that it solves a real problem first."],
    ],
    question: "Can I find businesses without websites for free?",
    answer: "Yes. Try the filter below without an account. For live listings, each new LeadGen account includes 50 free leads in total. The filter works on the results you already have. A blank website field alone cannot prove there’s no site.",
    link: "/web-design-outreach-templates", action: "Personalize a first website offer",
  },
  "lead-generation-for-freelancers": {
    title: "How to qualify a lead before writing a pitch",
    labels: ["Check on your phone", "Decision"],
    rows: [
      ["Prices only appear in old stories", "Offer a single menu the owner can update. Confirm the current menu isn’t already linked."],
      ["The salon already has a menu and booking link", "Skip this prospect for a menu project. Look for the next salon."],
      ["Two branches show different hours", "Ask which branch you’re looking at before suggesting a change."],
    ],
    question: "What if I don’t have a portfolio yet?",
    answer: "Make one example for a fictional salon and mark it as a concept. Show the service list, price and booking action on a phone. Ask whether the owner would like the link before sending it.",
    link: "/web-design-outreach-templates", action: "Draft a low-pressure introduction",
  },
  "lead-generation-for-agencies": {
    title: "What belongs in an agency handoff?",
    labels: ["Spreadsheet field", "Example for a dental campaign"],
    rows: [
      ["Verified observation", "The clinic’s mobile booking button opens a general contact form with no appointment option."],
      ["Offer and owner", "Assign a single account lead to offer a date request form. Check shared phone numbers across branches first."],
      ["Next action", "Record a specific follow-up date if invited. Mark declined leads as do not contact across campaigns."],
    ],
    question: "How can I compare two prospect lists?",
    answer: "Count qualified replies per business contacted over the same time period. For example, 3 interested replies from 20 clinics is 15%. Four from 50 is 8%. The second list produced more conversations, but the first used fewer contacts per reply. Verify with another batch before deciding where to invest.",
    link: "/lead-tracking-spreadsheet", action: "Download a team lead tracker",
  },
  "how-to-find-web-design-clients": {
    title: "A mobile audit for a wedding venue",
    labels: ["Question a couple might ask", "What you could offer"],
    rows: [
      ["Will 250 guests fit?", "If capacities are buried in a brochure, sketch a comparison of rooms by seated guest count."],
      ["What does the dinner package include?", "If the menu is an unreadable image, mock up a mobile package page with clear inclusions."],
      ["Can I check my wedding date?", "If every button goes to a general inbox, suggest a short enquiry form with date, party size and preferred room."],
    ],
    question: "Should I pitch a redesign or a new site?",
    answer: "If the venue already has a working site, send one observation about a task you tried. If you can only find a social page, ask whether there’s a separate site before suggesting a new one. A focused sample is easier to evaluate than a full redesign proposal.",
    link: "/web-design-outreach-templates", action: "Write a pitch for a mobile improvement",
  },
} satisfies Record<Guide, { title:string; labels:string[]; rows:string[][]; question:string; answer:string; link:string; action:string }>;

export default function GuidePage({ slug }: { slug: Guide }) {
  const g = guides[slug], notes = fieldNotes[slug];
  return <ResourceShell path={"/" + slug} title={g.title} intro={g.intro} city={g.city} keyword={g.keyword}>
    {slug === "find-businesses-without-websites" && <FilterExample />}
    <ol className="my-12 grid gap-8 md:grid-cols-3">
      {g.steps.map(([heading, body], i) => <li key={heading}>
        <span className="font-mono text-sm text-[#83d9ed]">0{i + 1}</span>
        <h2 className="my-2 text-xl font-semibold">{heading}</h2>
        <p className="leading-7 text-[#b7cbdc]">{body}</p>
      </li>)}
    </ol>
    <h2 className="mb-5 text-2xl font-semibold">{notes.title}</h2>
    <table className="w-full table-fixed text-left text-[15px] leading-relaxed sm:text-base">
      <thead className="text-[#91def8]"><tr>{notes.labels.map(label => <th key={label} className="pb-3 pr-3 first:w-[36%]">{label}</th>)}</tr></thead>
      <tbody>{notes.rows.map(([field,value]) => <tr className="border-t border-white/15" key={field}>
        <th scope="row" className="py-4 pr-4 align-top font-medium">{field}</th>
        <td className="py-4 text-[#b7cbdc]">{value}</td>
      </tr>)}</tbody>
    </table>
    <aside className="my-10 max-w-3xl border-l-2 border-[#72d5ef] pl-5 text-lg leading-8">{g.tip}</aside>
    <h2 className="mb-3 text-2xl font-semibold">{notes.question}</h2>
    <p className="max-w-3xl leading-7 text-[#b7cbdc]">{notes.answer}</p>
    <Link className="mt-6 inline-block text-[#91def8] hover:underline" href={notes.link}>{notes.action} ↗</Link>
  </ResourceShell>;
}
