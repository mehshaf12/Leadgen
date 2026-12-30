import GuidePage, { guideMeta } from "@/components/marketing/guide";

const slug = "lead-generation-for-agencies";
export const metadata = guideMeta(slug);

export default function Page() {
  return <GuidePage slug={slug} />;
}
