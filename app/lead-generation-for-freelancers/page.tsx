import GuidePage, { guideMeta } from "@/components/marketing/guide";

const slug = "lead-generation-for-freelancers";
export const metadata = guideMeta(slug);

export default function Page() {
  return <GuidePage slug={slug} />;
}
