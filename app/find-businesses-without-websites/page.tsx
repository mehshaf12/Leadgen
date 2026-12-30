import GuidePage, { guideMeta } from "@/components/marketing/guide";

const slug = "find-businesses-without-websites";
export const metadata = guideMeta(slug);

export default function Page() {
  return <GuidePage slug={slug} />;
}
