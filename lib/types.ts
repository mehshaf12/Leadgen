export type LeadStatus =
  | "NEW"
  | "CONTACTED"
  | "QUALIFIED"
  | "DISQUALIFIED"
  | "CONVERTED";

export interface EnrichedContactDTO {
  id: string;
  fullName: string;
  jobTitle: string | null;
  seniority: string;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  linkedinUrl: string | null;
  confidence: number;
}

export interface BusinessDTO {
  id: string;
  name: string;
  category: string;
  address: string;
  city: string;
  state: string | null;
  country: string;
  phone: string | null;
  website: string | null;
  email: string | null;
  image: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  reviewCount: number;
  status: LeadStatus;
  notes: string | null;
  source: string;
  createdAt: string;
  isFavorited: boolean;
  enrichedContacts: EnrichedContactDTO[];
}

export interface BusinessListResponse {
  items: BusinessDTO[];
  nextCursor: string | null;
}

export interface FilterState {
  /** Exact saved business city to filter on. Empty means all locations. */
  city?: string;
  minRating: number;
  niches: string[];
  hasWebsite: boolean;
  hasEmail: boolean;
  withoutWebsite?: boolean;
  withoutEmail?: boolean;
  hasPhone?: boolean;
  withoutPhone?: boolean;
}

export const AVAILABLE_NICHES = [
  "Restaurant",
  "Retail",
  "Healthcare",
  "Real Estate",
  "Fitness",
  "Legal Services",
  "Home Services",
  "Automotive",
] as const;
export interface RecentJobDTO {
  id: string;
  location: string;
  keyword: string;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
  resultCount: number;
  createdAt: string;
}

export interface StatsResponse {
  totalLeads: number;
  withWebsite: number;
  withEmail: number;
  withPhone: number;
  avgRating: number;
  recentJobs: RecentJobDTO[];
}