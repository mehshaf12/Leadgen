import { z } from "zod";
import type { Brief } from "@/lib/chat/opener";

export const filtersSchema = z.object({
  city: z.string().trim().min(1).max(90).nullable().optional(),
  niche: z.string().trim().min(1).max(90).nullable().optional(),
  hasWebsite: z.boolean().nullable().optional(),
  hasPhone: z.boolean().nullable().optional(),
  minRating: z.number().min(0).max(5).nullable().optional(),
});
export type Filters = { city?: string; niche?: string; hasWebsite?: boolean; hasPhone?: boolean; minRating?: number };
export type State = {
  pending?: "city" | "scrapeKeyword" | "scrapeLocation" | "scrapeCount" | null;
  action?: "search" | "prioritize" | "favorites" | "scrape" | null;
  filters?: Filters;
  scrape?: { keyword?: string; location?: string; count?: number };
  offerScrape?: boolean;
  proposalId?: string;
  lastResultIds?: string[];
  lastOpener?: Brief & { businessId: string; text: string };
  choosingOpener?: Brief & { names?: string[] };
};
const briefSchema = z.object({
  channel: z.enum(["WhatsApp", "Call", "Email"]), tone: z.enum(["Friendly","Direct","Formal"]),
  language: z.enum(["English","Roman Urdu","Urdu"]), offer: z.string().max(180),
});
export const stateSchema: z.ZodType<State> = z.object({
  pending: z.enum(["city", "scrapeKeyword", "scrapeLocation", "scrapeCount"]).nullable().optional(),
  action: z.enum(["search", "prioritize", "favorites", "scrape"]).nullable().optional(),
  filters: z.object({city:z.string().max(90).optional(), niche:z.string().max(90).optional(), hasWebsite:z.boolean().optional(), hasPhone:z.boolean().optional(), minRating:z.number().min(0).max(5).optional()}).optional(),
  scrape: z.object({keyword:z.string().max(120).optional(),location:z.string().max(120).optional(),count:z.number().int().min(1).max(10).optional()}).optional(),
  offerScrape: z.boolean().optional(),
  proposalId: z.string().cuid().optional(),
  lastOpener: briefSchema.extend({businessId:z.string().max(100),text:z.string().max(900)}).optional(),
  choosingOpener: briefSchema.extend({names:z.array(z.string().max(160)).max(5).optional()}).optional(),
  lastResultIds: z.array(z.string().max(100)).max(20).optional(),
}).strict();

export const actions = [
  "nav_dashboard", "nav_favorites", "nav_insights", "nav_account", "show_leads", "no_website",
  "top_rated", "prioritize", "favorites", "usage", "stats", "choose_city", "prepare_scrape", "draft_opener", "help"
] as const;
export const actionSchema = z.enum(actions);
export const decisionSchema = z.object({
  intent: z.enum(["usage", "search", "favorites", "stats", "prioritize", "navigate", "scrape", "help", "offtopic", "clarify", "cancel", "opener"]),
  businessName: z.string().trim().max(120).nullable().optional(),
  filters: filtersSchema.default({}),
  additionalRead: z.enum(["usage", "stats", "favorites"]).nullable().optional(),
  destination: z.enum(["dashboard", "favorites", "insights", "account"]).nullable().optional(),
  keyword: z.string().trim().max(120).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  count: z.number().int().min(1).max(10).nullable().optional(),
  sortBy: z.enum(["recent", "rating_desc"]).optional(),
  maxResults: z.number().int().min(1).max(5).optional(),
  askForCity: z.boolean().default(false),
  contextMode: z.enum(["new", "refine"]).default("new"),
});
export type Decision = z.infer<typeof decisionSchema>;
export function mergeFilters(old: Filters, delta: z.infer<typeof filtersSchema>): Filters {
  const next: Filters = {...old};
  for (const k of ["city", "niche", "hasWebsite", "hasPhone", "minRating"] as const) {
    if (delta[k] === undefined) continue;
    if (delta[k] === null) delete next[k];
    else (next as Record<string, unknown>)[k] = delta[k];
  }
  return next;
}
export function actionToDecision(action: z.infer<typeof actionSchema>): Decision {
  switch(action) {
    case "nav_dashboard": return {intent:"navigate", destination:"dashboard", filters:{}, askForCity:false,contextMode:"new"};
    case "nav_favorites": return {intent:"navigate", destination:"favorites", filters:{}, askForCity:false,contextMode:"new"};
    case "nav_insights": return {intent:"navigate", destination:"insights", filters:{}, askForCity:false,contextMode:"new"};
    case "nav_account": return {intent:"navigate", destination:"account", filters:{}, askForCity:false,contextMode:"new"};
    case "show_leads": return {intent:"search", filters:{}, askForCity:false,contextMode:"new"};
    case "no_website": return {intent:"search", filters:{hasWebsite:false}, askForCity:false,contextMode:"new"};
    case "top_rated": return {intent:"search", filters:{}, sortBy:"rating_desc", askForCity:false,contextMode:"new"};
    case "prioritize": return {intent:"prioritize", filters:{}, askForCity:false,contextMode:"new"};
    case "favorites": return {intent:"favorites", filters:{}, askForCity:false,contextMode:"new"};
    case "usage": return {intent:"usage", filters:{}, askForCity:false,contextMode:"new"};
    case "stats": return {intent:"stats", filters:{}, askForCity:false,contextMode:"new"};
    case "choose_city": return {intent:"search", filters:{}, askForCity:true,contextMode:"new"};
    case "prepare_scrape": return {intent:"scrape", filters:{}, askForCity:false,contextMode:"new"};
    case "draft_opener": return {intent:"opener", filters:{}, askForCity:false,contextMode:"refine"};
    case "help": return {intent:"help", filters:{}, askForCity:false,contextMode:"new"};
  }
}
