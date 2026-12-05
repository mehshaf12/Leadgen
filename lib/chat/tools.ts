import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getLeadUsage } from "@/lib/usage";
import { createProposal } from "./proposals";
import { prioritizeLeads } from "./prioritize";

import { entity } from "./context";

export const toolSchema = z.object({
  name: z.enum(["getUsage", "searchMyLeads", "listFavorites", "getLeadStats", "prioritizeLeads", "navigate", "proposeScrape"]),
  niche: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  minRating: z.number().min(0).max(5).optional(),
  hasPhone: z.boolean().optional(),
  hasWebsite: z.boolean().optional(),
  page: z.number().int().min(1).max(100).optional(),
  limit: z.number().int().min(1).max(20).optional(),
  ids: z.array(z.string().cuid()).max(5).optional(),
  sortBy: z.enum(["recent", "rating_desc"]).optional(),
  destination: z.enum(["dashboard", "favorites", "insights", "account"]).optional(),
  keyword: z.string().trim().min(1).max(120).optional(),
  location: z.string().trim().min(1).max(120).optional(),
  count: z.number().int().min(1).max(20).optional(),
});
export type ChatTool = z.infer<typeof toolSchema>;

export async function runChatTool(tool: ChatTool, scope: { userId: string; organizationId: string }) {
  tool = toolSchema.parse(tool);
  const org = scope.organizationId;
  if (tool.name === "getUsage") return { name: tool.name, result: await getLeadUsage(org) };
  if (tool.name === "navigate") {
    if (!tool.destination) return { name: tool.name, error: "Destination required" };
    const routes = { dashboard: "/dashboard", favorites: "/dashboard/favorites", insights: "/dashboard/insights", account: "/dashboard/account" };
    return { name: tool.name, navigation: routes[tool.destination], result: `Open ${tool.destination}` };
  }
  if (tool.name === "proposeScrape") {
    if (!tool.keyword || !tool.location || !entity(tool.keyword, "niche") || !entity(tool.location, "city") || !tool.count) return { name: tool.name, error: "Both business keyword and location required. Ask one short question." };
    return { name: tool.name, ...await createProposal(scope.userId, org, tool.keyword, tool.location, tool.count ?? 20) };
  }
  if (tool.name === "getLeadStats") {
    const where = { organizationId: org };
    const [total, niches, cities, withoutWebsite, topRated] = await Promise.all([
      prisma.business.count({ where }),
      prisma.business.groupBy({ by: ["category"], where, _count: { _all: true }, orderBy: { _count: { category: "desc" } }, take: 10 }),
      prisma.business.groupBy({ by: ["city"], where, _count: { _all: true }, orderBy: { _count: { city: "desc" } }, take: 10 }),
      prisma.business.count({ where: { ...where, OR: [{ website: null }, { website: "" }] } }),
      prisma.business.findMany({ where, select: { id: true, name: true, category: true, city: true, rating: true }, orderBy: [{ rating: "desc" }, { id: "asc" }], take: 5 }),
    ]);
    return { name: tool.name, result: { total, niches: niches.map(x => ({ category: x.category, count: x._count._all })), cities: cities.map(x => ({ city: x.city, count: x._count._all })), withoutWebsite, topRated } };
  }
  // A user's natural language is not necessarily the same as Google Maps'
  // category labels. Search both category and business name, with a bounded
  // set of common equivalent terms. Never broaden organization ownership.
  function nicheVariants(input: string): string[] {
    const trimmed = input.toLowerCase().trim();
    const basic = trimmed.replace(/\b(shops?|stores?|businesses|companies|services|near me)\b/g, " ").replace(/\s+/g, " ").trim();
    const variants = [trimmed, basic].filter(Boolean);
    if (/\b(plumb(?:er|ers|ing)?)\b/.test(trimmed)) variants.push("plumb", "sanitary");
    if (/\b(dent(?:ist|ists|al))\b/.test(trimmed)) variants.push("dent", "dental");
    if (/\b(restaurants?|cafes?|food)\b/.test(trimmed)) variants.push("restaurant", "cafe");
    if (/\b(computers?|pc|laptops?)\b/.test(trimmed)) variants.push("computer", "laptop");
    if (/\b(electric(?:ian|al|ians)?)\b/.test(trimmed)) variants.push("electric");
    return [...new Set(variants)].slice(0, 6);
  }
  const conditions: Prisma.BusinessWhereInput[] = [];
  if (tool.ids) conditions.push({id:{in:tool.ids}});
  if (tool.niche) conditions.push({ OR: nicheVariants(tool.niche).flatMap(term => [
    { category: { contains: term, mode: "insensitive" as const } },
    { name: { contains: term, mode: "insensitive" as const } },
  ]) });
  if (tool.city) conditions.push({ city: { contains: tool.city, mode: "insensitive" } });
  if (tool.minRating !== undefined) conditions.push({ rating: { gte: tool.minRating } });
  if (tool.hasPhone !== undefined) conditions.push(tool.hasPhone
    ? { phone: { not: null, notIn: [""] } }
    : { OR: [{ phone: null }, { phone: "" }] });
  if (tool.hasWebsite !== undefined) conditions.push(tool.hasWebsite
    ? { website: { not: null, notIn: [""] } }
    : { OR: [{ website: null }, { website: "" }] });
  const where: Prisma.BusinessWhereInput = { organizationId: org, ...(conditions.length ? { AND: conditions } : {}) };
  // Favorites are per USER, not per organization. Business ownership must
  // still match the user's organization even if favorite rows are corrupted.
  if (tool.name === "listFavorites") {
    const favoriteWhere: Prisma.FavoriteWhereInput = {
      userId: scope.userId,
      business: where,
    };
    const page = tool.page ?? 1;
    const pageSize = tool.limit ?? 20;
    const [total, favorites] = await Promise.all([
      prisma.favorite.count({ where: favoriteWhere }),
      prisma.favorite.findMany({ where: favoriteWhere, orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * pageSize, take: pageSize,
        select: { business: { select: { id: true, name: true, category: true, city: true, rating: true, phone: true, website: true } } },
      }),
    ]);
    return { name: tool.name, result: { total, page, pageSize, hasMore: total > page * pageSize, items: favorites.map(f => f.business) } };
  }
  const page = tool.page ?? 1;
  const pageSize = tool.limit ?? 20;
  const count = await prisma.business.count({ where });
  let items;
  let rankingNote: string | undefined;
  if (tool.name === "prioritizeLeads") {
    // Default organizations have 50 leads. For larger admin-adjusted limits,
    // rank a bounded pool instead of querying every row into memory.
    const pool = await prisma.business.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 500,
      select: { id: true, name: true, category: true, city: true, rating: true, phone: true, website: true } });
    items = prioritizeLeads(pool).slice((page - 1) * pageSize, page * pageSize);
    rankingNote = count > 500 ? "Ranking only the latest 500 matching leads (more exist)." : "All matching leads ranked: no website, then highest rating, then phone, then stable ID.";
  } else {
    items = await prisma.business.findMany({ where, orderBy: tool.sortBy === "rating_desc" ? [{ rating: "desc" }, { id: "asc" }] : [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, name: true, category: true, city: true, rating: true, phone: true, website: true } });
  }
  return { name: tool.name, result: { total: count, page, pageSize, hasMore: count > page * pageSize, ranking: rankingNote, items } };
}
