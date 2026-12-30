import { publicMeta } from "@/lib/discovery";
import { InstallGuide } from "@/components/pwa/install-guide";

export const metadata = publicMeta("/install", "Install the LeadGen web app", "Add LeadGen to your home screen or desktop for easy access to business searches and saved leads.");

export default function InstallPage() {
  return <InstallGuide />;
}
