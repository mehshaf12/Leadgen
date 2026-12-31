import type { Metadata } from "next";

export const site = "https://tryleadgen.app";
export const guides = {
  "find-businesses": {
    label: "Business search",
    title: "Local business finder by city and category",
    description: "Search a city for a specific type of business, compare phone and website availability, and export a shortlist of local leads with LeadGen.",
    intro: "Start with a service and a city. Searching for wedding photographers in Karachi gives you a more focused list than searching for photographers across Pakistan.",
    city: "Karachi", keyword: "Wedding photographers",
    steps: [
      ["Choose a market", "Enter a city and a business type separately or describe both in AI search. If you work in person, start with a city you can visit."],
      ["Check the match", "Open each listing and check its category and location. A studio that only sells camera equipment is a poor fit for a wedding portfolio project."],
      ["Make a call list", "Choose Has phone, select the studios you want to contact and export a CSV. Check the listed number against the studio’s own public profile first."],
    ],
    tip: "Looking for a narrower niche? Try bridal studios in the same city and compare the results before broadening your search.",
  },
  "find-businesses-without-websites": {
    label: "No website filter",
    title: "How to find businesses without websites",
    description: "Use LeadGen’s No website filter to find local businesses with no site listed, verify the results and plan a relevant web design pitch.",
    intro: "An empty website field is a starting point. Before offering to build a site, check whether the business already has one under a different name.",
    city: "Islamabad", keyword: "Interior designers",
    steps: [
      ["Search one city", "Try interior designers in Islamabad. In your results, turn on No website. Add Has phone if you plan to call."],
      ["Verify the gap", "Look up the business name and city together. Check social profiles for a portfolio link. A social page in the website field can also keep a listing out of this filter."],
      ["Make a specific offer", "If a studio mainly posts on social media, suggest a portfolio organized by room with a consultation request form. Ask before sending a mockup."],
    ],
    tip: "Sample opener · “Would it help if clients could browse your kitchen and living room projects separately? I can sketch a portfolio layout if you’d like to see one.”",
  },
  "lead-generation-for-freelancers": {
    label: "For freelancers",
    title: "Lead generation for freelancers",
    description: "Find freelance prospects by niche, check their contact details and draft a personal first message with LeadGen. See a practical example for local salons.",
    intro: "Choose one service you can deliver this week. For a designer offering a mobile price list, a salon with menus scattered across posts is a useful place to start.",
    city: "Lahore", keyword: "Salons",
    steps: [
      ["Pick a specific service", "Search salons in Lahore. Open each public listing and see whether a new customer can find a current price list or booking link on a phone."],
      ["Save the strongest fits", "Star the salons where you spotted a genuine problem. Keep a note of what you checked so you can explain why you reached out."],
      ["Write the first message", "Open Draft opener, choose a channel and describe your offer. Review the AI draft, remove any assumptions and copy the message to your preferred app."],
    ],
    tip: "Sample opener · “Could I send you a sample mobile menu that puts services, prices and a booking button on one screen?”",
  },
  "lead-generation-for-agencies": {
    label: "For agencies",
    title: "Local lead generation for agencies",
    description: "Build focused prospect lists for your agency, compare local businesses across markets and export selected leads to CSV for your team.",
    intro: "Build a list around a single campaign. For a dental clinic booking project, the key question is how easily a new patient can request an appointment.",
    city: "Dubai", keyword: "Dental clinics",
    steps: [
      ["Define the campaign", "Search dental clinics in Dubai. Review each clinic’s public booking process on mobile and note where a patient might get stuck."],
      ["Split the shortlist", "Use No website to check clinics that may need a first site. Review existing sites separately for booking improvements. Verify each finding before assigning it."],
      ["Hand off the list", "Select the relevant clinics and export a CSV. In your spreadsheet, remove duplicates by phone or domain and add an owner, a verified observation and a follow-up date."],
    ],
    tip: "Compare campaigns by qualified replies per contact. A small list with a well-defined offer can be more useful than a large export.",
  },
  "how-to-find-web-design-clients": {
    label: "Web design clients",
    title: "How to find web design clients",
    description: "Find web design prospects in a local niche, review their websites on mobile and turn one specific observation into a useful first pitch.",
    intro: "A business can have a beautiful site and still lose enquiries. Try completing a real customer task on a phone before you decide what to offer.",
    city: "Karachi", keyword: "Wedding venues",
    steps: [
      ["Pick a customer task", "Search for wedding venues in Karachi. Imagine a couple trying to check guest capacity, see photos and ask about an available date."],
      ["Review the mobile experience", "Open a venue’s listed website. Can you find a capacity figure and a way to ask about dates? Stop before submitting any enquiry."],
      ["Pitch one improvement", "If the details are hard to find, offer a small mobile layout that groups capacity, packages and the enquiry button. Ask if the venue would like a preview."],
    ],
    tip: "Already found a venue with a clear booking flow? Move on. A useful shortlist starts with a specific reason to contact each business.",
  },
};
export type Guide = keyof typeof guides;
export const slugs = Object.keys(guides) as Guide[];
export const publicPaths = ["/", "/about", "/install", "/lead-tracking-spreadsheet", "/web-design-outreach-templates", ...slugs.map(slug => "/" + slug)];

export function publicMeta(path: string, heading: string, description: string): Metadata {
  const title = path === "/" ? "LeadGen | " + heading : heading + " | LeadGen";
  const url = new URL(path, site).href;
  const image = site + "/share-card";
  return {
    title, description, alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { type: "website", siteName: "LeadGen", url, title, description,
      images: [{ url: image, width: 1200, height: 630, alt: "LeadGen - Find local businesses worth calling" }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
