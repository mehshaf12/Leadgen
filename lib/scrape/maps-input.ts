/** Only qualify cities the agent already recognizes. Keep explicit regions intact. */
const pakistanCities = new Map([
  ["islamabad", "Islamabad"], ["isb", "Islamabad"], ["lahore", "Lahore"], ["lhr", "Lahore"],
  ["karachi", "Karachi"], ["khi", "Karachi"], ["rawalpindi", "Rawalpindi"], ["rwp", "Rawalpindi"],
]);

function pakistanCity(location: string) {
  const city = location.trim().toLowerCase().replace(/,\s*(?:pk|pakistan)$/, "").trim();
  return pakistanCities.get(city);
}

export function mapsInput(keyword: string, location: string, limit: number) {
  if (!keyword.trim() || !location.trim() || !Number.isInteger(limit) || limit < 1 || limit > 20)
    throw new Error("Invalid maps request");
  const city = pakistanCity(location);
  return {
    searchStringsArray: [keyword.trim()],
    locationQuery: city ? city + ", Pakistan" : location.trim(),
    language: "en",
    maxCrawledPlacesPerSearch: limit,
  };
}

export function matchesMapsLocation(lead: { city?: unknown; countryCode?: unknown }, location: string) {
  const city = pakistanCity(location);
  if (!city) return true;
  return typeof lead.countryCode === "string" && lead.countryCode.toUpperCase() === "PK"
    && typeof lead.city === "string" && lead.city.trim().toLowerCase() === city.toLowerCase();
}
