export type RankedLead = { id: string; name: string; category: string; city: string; rating: number | null; phone: string | null; website: string | null };
// For website-service outreach; sorting deliberately deterministic.
export function prioritizeLeads<T extends RankedLead>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    Number(Boolean(a.website?.trim())) - Number(Boolean(b.website?.trim())) ||
    (b.rating ?? -1) - (a.rating ?? -1) ||
    Number(Boolean(b.phone?.trim())) - Number(Boolean(a.phone?.trim())) ||
    a.id.localeCompare(b.id)
  );
}
