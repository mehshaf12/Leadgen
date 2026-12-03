import type { Prisma } from "@prisma/client";

/**
 * Builds the Prisma `where` clause for business queries from URL search
 * params. Shared by /api/businesses (paginated list) and
 * /api/businesses/export (full CSV dump) so filter behavior can never
 * drift between the two.
 */
export function buildBusinessWhere(
  organizationId: string,
  searchParams: URLSearchParams
): Prisma.BusinessWhereInput {
  const where: Prisma.BusinessWhereInput = { organizationId };

  const city = searchParams.get("city")?.trim();
  if (city && city.length <= 120) {
    where.city = { equals: city, mode: "insensitive" };
  }

  const minRating = searchParams.get("minRating");
  if (minRating) {
    const parsedRating = Number(minRating);
    if (Number.isFinite(parsedRating) && parsedRating >= 0 && parsedRating <= 5) {
      where.rating = { gte: parsedRating };
    }
  }

  const niches = searchParams.get("niches");
  if (niches) {
    const nicheList = niches.split(",").map(n => n.trim()).filter(n => n.length > 0 && n.length <= 80).slice(0, 10);
    if (nicheList.length > 0) {
      where.OR = nicheList.map((niche) => ({
        category: { contains: niche, mode: "insensitive" as const },
      }));
    }
  }

  const contactConditions: Prisma.BusinessWhereInput[] = [];
  for (const [field, positive, negative] of [
    ["website", "hasWebsite", "withoutWebsite"],
    ["email", "hasEmail", "withoutEmail"],
    ["phone", "hasPhone", "withoutPhone"],
  ] as const) {
    if (searchParams.get(positive) === "true") {
      contactConditions.push({ AND: [{ [field]: { not: null } }, { [field]: { not: "" } }] });
    }
    if (searchParams.get(negative) === "true") {
      contactConditions.push({ OR: [{ [field]: null }, { [field]: "" }] });
    }
  }
  if (contactConditions.length) where.AND = contactConditions;

  return where;
}