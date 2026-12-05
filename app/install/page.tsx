import type { Metadata } from "next";
import { InstallGuide } from "@/components/pwa/install-guide";

export const metadata: Metadata = {
  title: "Install LeadGen",
  description: "Add LeadGen to your home screen or desktop.",
};

export default function InstallPage() {
  return <InstallGuide />;
}
