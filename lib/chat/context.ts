import type { Decision, State } from "./intent";

const cities: Record<string, string> = {
  isb: "Islamabad", islamabad: "Islamabad", rwp: "Rawalpindi", rawalpindi: "Rawalpindi",
  lhr: "Lahore", lahore: "Lahore", lahre: "Lahore", lahor: "Lahore", khi: "Karachi", karachi: "Karachi",
};
const reference = /\b(?:above|earlier|already|previous|those|them|same|mentioned|said|told|before)\b/i;
const chatter = /\b(?:yes|yeah|nope|okay|thanks?|dunno|scrape|cancel|stop|wait|instead|actually|please|sorry|anything|whatever|unknown|city|keyword|credits?|quota|why|what|which|how|you|your|me|my|help|forget|don't|dont|not sure)\b/i;
export function entity(input: string | null | undefined, kind: "city" | "niche") {
  const value = input?.trim().replace(/\s+/g, " ");
  if (!value || value.length > 90 || !/\p{L}/u.test(value) || reference.test(value) || chatter.test(value)
    || /^(?:no|ok|it|there|here|new|businesses|leads|none|idk|n\/a)$/i.test(value)
    || !/^[\p{L}\p{M}\d &’'.,()/-]+$/u.test(value)) return undefined;
  if (kind === "niche" && cities[value.toLowerCase()]) return undefined;
  if (kind === "city" && /\b(?:shops?|dentists?|cafes?|restaurants?|plumbers?|stores?)\b/i.test(value)) return undefined;
  return kind === "city" ? cities[value.toLowerCase()] ?? value : value;
}

// A planner may normalize a known city or singularize a noun. New proposal
// arguments still need evidence in the user's request or validated conversation facts.
export function supportedEntity(value:string, kind:"city"|"niche", message:string, state:State) {
  const normalized=entity(value,kind);
  if (!normalized) return false;
  const remembered=kind==="city" ? [state.filters?.city,state.scrape?.location] : [state.filters?.niche,state.scrape?.keyword];
  if (remembered.some(v=>v && entity(v,kind)?.toLowerCase()===normalized.toLowerCase())) return true;
  const tokens=(s:string)=>(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(word=>
    kind==="city" ? (cities[word] ?? word).toLowerCase() : word.replace(/s$/,""));
  const words=new Set(tokens(message));
  return tokens(normalized).every(word=>words.has(word));
}

function choice(intent: Decision["intent"], fields: Partial<Decision> = {}): Decision {
  return { intent, filters: {}, contextMode: "refine", askForCity: false, ...fields };
}

// Only resolve unambiguous turns locally. Other slot replies go through contextual classification.
export function localDecision(message: string, state: State): Decision | null {
  const s = message.trim().toLowerCase().replace(/[’]/g, "'").replace(/[.!?]+$/, "");
  if (/^(?:cancel(?: it| (?:the )?(?:scrape|proposal|request))?|never ?mind|stop|leave it|forget it|don'?t scrape)(?:[, ]+(?:please|don'?t scrape|cancel it))*$/.test(s)) return choice("cancel");
  if (/^(?:wait[, ]+)?(?:how many (?:credits|lead slots|leads) (?:do i have(?: left)?|are left)|(?:check )?(?:my )?(?:quota|credits|usage))$/.test(s)) return choice("usage");
  if (/^show my favorites$/.test(s)) return choice("favorites", {contextMode:"new"});
  if (/^(?:prepare|start|create) (?:a )?(?:new )?scrape$/.test(s)) return choice("scrape");
  if (/^(?:yes|yeah|sure|ok(?:ay)?)$/.test(s)) return choice(state.offerScrape || state.action === "scrape" ? "scrape" : "clarify");
  if (state.action === "scrape") {
    if ((state.scrape?.keyword || state.filters?.niche) && (state.scrape?.location || state.filters?.city) && /^(?:i )?(?:told (?:u|you) (?:above|already)|same (?:as above|location)|use (?:those|the same)|those)$/.test(s)) return choice("scrape");
    if (/^(?:sorry|what|wdym|huh)$/.test(s) && state.pending) return choice("clarify");
    const cityCount = /^(?:actually |in )?([a-z]+)[,. ]+(?:only |just )?(\d+)(?: leads?)?$/.exec(s);
    if (cityCount && cities[cityCount[1]]) return choice("scrape", { location: cities[cityCount[1]], count: Number(cityCount[2]) });
    const count = /^(?:only |just |make it )?(-?\d+)(?: leads?)?$/.exec(s);
    if (count) return choice("scrape", { count: Number(count[1]) });
    const correction = /^(?:actually |in )?([a-z ]+?) instead(?:,? (?:only |just )?(\d+))?$/.exec(s);
    if (correction && cities[correction[1]]) return choice("scrape", { location: cities[correction[1]], count: correction[2] ? Number(correction[2]) : undefined });
  }
  // A deliberately small allowlist of standalone, common business categories.
  // Natural-language requests outside these exact shapes still go to the planner.
  if (state.action === "scrape" && state.pending === "scrapeKeyword"
    && /^(?:(?:(?:chinese|italian|pakistani|indian|thai|japanese|korean|mexican|seafood|fast food) )?restaurants?|(?:computer|gaming|electronics) shops?|(?:dental|medical) clinics?|dentists?|cafes?|plumbers?|salons?|gyms?)$/.test(s)
    && entity(message, "niche")) return choice("scrape", { keyword: entity(message, "niche") });
  if (cities[s] && (state.pending === "scrapeLocation" || (state.action === "scrape" && state.pending === "scrapeCount"))) return choice("scrape", { location: cities[s] });
  if (cities[s] && state.pending === "city") return choice(state.action === "favorites" || state.action === "prioritize" ? state.action : "search", { filters: { city: cities[s] } });
  const search = /^(?:find|show) ([a-z &'-]+?) in ([a-z ]+)$/.exec(s);
  if (search && cities[search[2]] && /\b(?:shops?|stores?|dentists?|plumbers?|cafes?|restaurants?)$/.test(search[1]) && !/\b(?:without|with|my|favorite|saved|new|best|top|only|and|or|no|rated)\b/.test(search[1]) && entity(search[1], "niche"))
    return choice("search", { contextMode: "new", filters: { niche: search[1], city: cities[search[2]] } });
  return null;
}

