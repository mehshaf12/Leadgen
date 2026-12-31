import Link from "next/link";
import { ResourceShell } from "@/components/marketing/resource-shell";
import { publicMeta } from "@/lib/discovery";
import { Downloads } from "./downloads";

const path = "/lead-tracking-spreadsheet";
const title = "Free lead tracking spreadsheet for Excel and Google Sheets";
const intro = "Track who to contact, what you noticed and when to follow up. Download a blank CSV or see how three fictional leads move from research to a reply. No account needed.";
export const metadata = publicMeta(path, title, intro);

export default function TrackerPage() {
  return <ResourceShell tool path={path} title={title} intro={intro} city="Dubai" keyword="Dental clinics">
    <Downloads />
    <h2 className="mt-12 mb-3 text-2xl font-semibold">How to use the lead tracker</h2>
    <ol className="ml-5 max-w-3xl list-decimal space-y-4 leading-7 text-[#b7cbdc] marker:text-[#91def8]">
      <li>Import the CSV into Excel or Google Sheets. Set phone numbers to text to preserve country codes and leading zeros. Save a working copy as a spreadsheet before adding filters or formatting.</li>
      <li>Already have a LeadGen export? Paste the data under the matching headers from name through createdAt. The seven extra columns on the right are for your own notes.</li>
      <li>Check duplicates by website and phone. For businesses that share a reception desk, compare street addresses before merging rows.</li>
      <li>Assign one owner per lead. Filter by owner, exclude closed and do-not-contact records, then sort by nextActionDate with the earliest first.</li>
    </ol>
    <h2 className="mt-10 mb-3 text-2xl font-semibold">Which leads need attention today?</h2>
    <p className="max-w-3xl leading-7 text-[#b7cbdc]">With the original column order, put this in V2 and fill down. It flags open leads due today or earlier. Keep dates in column U as spreadsheet dates, and leave the field blank when no follow-up is planned.</p>
    <code className="my-5 block break-all rounded-lg bg-[#102339] p-4 text-sm text-[#a4e6ff]">{"=IF(AND(ISNUMBER(U2),U2<=TODAY(),Q2<>\"Closed\",Q2<>\"Do not contact\"),\"Due\",\"\")"}</code>
    <Link className="text-[#91def8] hover:underline" href="/lead-generation-for-agencies">See how to hand off leads to a teammate ↗</Link>
  </ResourceShell>;
}
