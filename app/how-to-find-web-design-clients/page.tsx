import GuidePage, { guideMeta } from "@/components/marketing/guide";

const slug = "how-to-find-web-design-clients";
export const metadata = guideMeta(slug);

export default function Page() {
  return <GuidePage slug={slug} />;
}
