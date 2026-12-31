import { ResourceShell } from "@/components/marketing/resource-shell";
import { publicMeta } from "@/lib/discovery";
import { Pitch } from "./pitch";

const path = "/web-design-outreach-templates";
const title = "Web design outreach templates for email and DMs";
const intro = "Write a first message for a business with no listed website, a hard-to-read mobile page or a missing booking link. Choose a situation and edit the draft for free.";
export const metadata = publicMeta(path, title, intro);

export default function OutreachPage() {
  return <ResourceShell tool path={path} title={title} intro={intro} keyword="Wedding photographers" city="Karachi">
    <Pitch />
    <h2 className="mt-12 text-2xl font-semibold">What makes a cold email feel personal?</h2>
    <p className="mt-3 max-w-3xl leading-7 text-[#b7cbdc]">Name one thing you actually tried. “I couldn’t find your packages” gives a photographer something to answer. “Your website is costing you clients” makes a claim you can’t verify.</p>
    <h2 className="mt-10 text-2xl font-semibold">Example for a wedding photographer</h2>
    <blockquote className="my-5 max-w-3xl border-l-2 border-[#91def8] pl-5 text-lg leading-8">Hi Noor, I found your Karachi wedding gallery while looking at local studios. Do you have a page where couples can compare packages and request a date? I design portfolio sites and can sketch a sample page for free. Would you like to see it?</blockquote>
    <p className="max-w-3xl leading-7 text-[#b7cbdc]">This is a fictional example. Only offer work you can deliver. Use a business contact channel appropriate for enquiries and stop if the recipient declines.</p>
  </ResourceShell>;
}
