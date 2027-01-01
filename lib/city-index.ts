import cities from "@/lib/world-cities.json";

const key = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const aliases = new Map(Object.entries({
  pindi:"Rawalpindi, Pakistan", dgkhan:"Dera Ghazi Khan, Pakistan", dgk:"Dera Ghazi Khan, Pakistan", isb:"Islamabad, Pakistan",
  khi:"Karachi, Pakistan", lhr:"Lahore, Pakistan", rwp:"Rawalpindi, Pakistan", fsd:"Faisalabad, Pakistan",
  pesh:"Peshawar, Pakistan", mux:"Multan, Pakistan", skt:"Sialkot, Pakistan", bwp:"Bahawalpur, Pakistan",
  nyc:"New York City, United States", newyork:"New York City, United States", dxb:"Dubai, United Arab Emirates",
  auh:"Abu Dhabi, United Arab Emirates", blr:"Bengaluru, India", bangalore:"Bengaluru, India",
  bombay:"Mumbai, India", calcutta:"Kolkata, India", sf:"San Francisco, California, United States",
  washingtondc:"Washington, District of Columbia, United States", kl:"Kuala Lumpur, Malaysia",
  saigon:"Ho Chi Minh City, Vietnam", munchen:"Munich, Germany", lisboa:"Lisbon, Portugal",
}));
const regions = new Map(Object.entries({
  us:"unitedstates",usa:"unitedstates",uk:"unitedkingdom",gb:"unitedkingdom",pk:"pakistan",
  uae:"unitedarabemirates",aus:"australia",ksa:"saudiarabia",nz:"newzealand",
}));
type Place = { name:string; region:string; country:string };
// Sorted offline. Split only the keys at load time, then decode matching rows on demand.
const names = cities.keys.split("|");
function lowerBound(k:string) {
  let lo=0,hi=names.length;
  while(lo<hi) {const mid=(lo+hi)>>1; if(names[mid]<k) lo=mid+1; else hi=mid;}
  return lo;
}
function places(k:string):Place[] {
  const i=lowerBound(k);
  if (names[i]!==k) return [];
  return cities.rows[i].split("~").map(row=>{
    const [name,region,country]=row.split("|");
    return {name,region,country};
  });
}
function label(p: Place) {
  const peers = places(key(p.name));
  return [p.name, peers.some(q=>q.region!==p.region && q.country===p.country) && p.region, p.country].filter(Boolean).join(", ");
}
function matches(k: string, hints: string[]) {
  const valid = (p: Place) => hints.every(h=>h===key(p.region) || h===key(p.country));
  const direct = places(k).filter(valid);
  const alias = aliases.get(k);
  if (!alias) return direct;
  const [name,...extra] = alias.split(", ").map(key);
  const expanded = places(name).filter(p=>valid(p) && extra.every(h=>h===key(p.country)||h===key(p.region)));
  return [...new Set([...direct,...expanded])];
}

// One insertion, deletion, substitution or adjacent transposition.
function near(a:string,b:string) {
  if (Math.abs(a.length-b.length)>1) return false;
  let i=0;
  while (i<a.length && a[i]===b[i]) i++;
  if (a.length!==b.length) return a.length>b.length ? a.slice(i+1)===b.slice(i) : a.slice(i)===b.slice(i+1);
  return a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
}
type Match = { location?:string; options:string[] };
export function lookup(input:string, suggest=false, fuzzy=true): Match {
  const parts=input.trim().split(",").map(s=>s.trim());
  const k=key(parts[0]);
  if (!k || parts.some(p=>!p)) return {options:[]};
  const hints=parts.slice(1).map(key).map(h=>regions.get(h)??h);
  let exact=matches(k,hints);
  if (exact.length>1 && hints.length) {
    const selected=exact.filter(p=>label(p).toLowerCase()===parts.join(", ").toLowerCase());
    if (selected.length===1) exact=selected;
  }
  if (exact.length) return {location:exact.length===1 ? label(exact[0]) : undefined, options:exact.map(label).slice(0,8)};
  // Preserve a neighbourhood only when explicitly scoped to a known city.
  if (parts.length>1 && !places(k).length && !aliases.has(k) && fuzzy) {
    const context=matches(key(parts[1]),hints.slice(1));
    if (context.length) {
      const options=context.map(p=>parts[0]+", "+label(p)).filter(v=>v.length<=120);
      return {location:options.length===1 ? options[0] : undefined,options:options.slice(0,8)};
    }
  }
  if (parts.length===1) {
    const country = /^(.*?)(?:\s+)(pakistan|pk|uk|usa|uae|united states|united kingdom|canada|australia|india)$/i.exec(input.trim());
    if (country) return lookup(country[1]+", "+country[2],suggest,fuzzy);
  }
  const options:string[]=[];
  if (fuzzy && k.length>=5 && k.length<=40 && /^[a-z]+$/.test(k)) {
    for(const n of names) {
      if (!near(k,n)) continue;
      options.push(...matches(n,hints).map(label));
      if (options.length>=8) break;
    }
  }
  if (options.length && !suggest) return {location:options.length===1 ? options[0] : undefined,options:options.slice(0,8)};
  if (suggest && k.length>=2) {
    for(let i=lowerBound(k);i<names.length && names[i].startsWith(k) && options.length<8;i++)
      options.push(...matches(names[i],hints).map(label));
  }
  return {options:[...new Set(options)].slice(0,8)};
}
