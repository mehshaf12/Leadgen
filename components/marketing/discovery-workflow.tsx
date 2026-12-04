"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, useSpring, useMotionValue, useMotionTemplate } from "framer-motion";
import CrystalizedBall from "@/components/marketing/CrystalizedBall";
import { useLiteLanding } from "./use-lite-landing";
import { MobileCinematicFallback } from "./mobile-cinematic-fallback";
import {
  ArrowDownToLine, ArrowRight, Check, ChevronDown,
  Download, Radar, Search, SlidersHorizontal,
} from "lucide-react";

type RecordItem = { id: string; name: string; category: string; city: string; phone: string | null; website: boolean; initials: string };
type Sample = { label: string; territory: string; records: RecordItem[] };

const SAMPLES: Sample[] = [
  {
    label: "Dentists in Lahore", territory: "Lahore",
    records: [
      { id: "d1", name: "Noor Dental Clinic", category: "Dental clinic", city: "Lahore", phone: "0300 1234567", website: true, initials: "ND" },
      { id: "d2", name: "Smile Studio Gulberg", category: "Dental clinic", city: "Lahore", phone: "0321 7654321", website: true, initials: "SS" },
      { id: "d3", name: "Shifa Dental Care", category: "Dental clinic", city: "Lahore", phone: null, website: false, initials: "SD" },
    ],
  },
  {
    label: "Restaurants in Islamabad", territory: "Islamabad",
    records: [
      { id: "r1", name: "Cedar Kitchen", category: "Restaurant", city: "Islamabad", phone: "051 1110001", website: true, initials: "CK" },
      { id: "r2", name: "The Terrace Table", category: "Restaurant", city: "Islamabad", phone: null, website: true, initials: "TT" },
      { id: "r3", name: "North Market Cafe", category: "Cafe", city: "Islamabad", phone: "051 1110003", website: false, initials: "NM" },
    ],
  },
  {
    label: "Salons in Karachi", territory: "Karachi",
    records: [
      { id: "s1", name: "Harbor Beauty Studio", category: "Beauty salon", city: "Karachi", phone: "021 1110001", website: true, initials: "HB" },
      { id: "s2", name: "The Studio Salon", category: "Salon", city: "Karachi", phone: "021 1110002", website: true, initials: "TS" },
      { id: "s3", name: "Velvet Hair Lounge", category: "Beauty salon", city: "Karachi", phone: null, website: false, initials: "VH" },
    ],
  },
];

const STAGES = [
  { title: "Search", caption: "Choose a category and city.", Icon: Search },
  { title: "Qualify", caption: "Keep reachable businesses.", Icon: SlidersHorizontal },
  { title: "Export", caption: "Take records to CSV.", Icon: Download },
] as const;

function OrbitalIllustration({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  const sceneRef = useRef<HTMLDivElement>(null);
  const lite = useLiteLanding();
  const [rendererReady, setRendererReady] = useState(false);
  const [mobileGlobeFailed, setMobileGlobeFailed] = useState(false);
  useEffect(() => { setRendererReady(true); }, []);
  const failMobileGlobe = useCallback(() => setMobileGlobeFailed(true), []);
  const { scrollYProgress } = useScroll({
    target: sceneRef,
    offset: ["start end", "end start"],
  });
  // The globe scales from its own centre, not from the top of the page.
  // It responds to natural scrolling without a sticky/scroll-jacking wrapper.
  const zoomTarget = useTransform(scrollYProgress, [0, 0.34, 0.57, 1], [0.78, 1, 1.055, 1.055]);
  const zoom = useSpring(zoomTarget, { stiffness: 95, damping: 28, mass: 0.6 });
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(50);
  const lightX = useSpring(pointerX, { stiffness: 180, damping: 23 });
  const lightY = useSpring(pointerY, { stiffness: 180, damping: 23 });
  const highlight = useMotionTemplate`radial-gradient(circle at ${lightX}% ${lightY}%, rgba(119,232,255,.30), rgba(67,155,255,.12) 18%, transparent 46%)`;
  const [hovered, setHovered] = useState(false);

  return (
    <div
      ref={sceneRef}
      role="img"
      aria-label="Illustrative luminous particle globe representing the business discovery market"
      className={`midnight-orb-scene ${active ? "cyan-orb-active" : ""} relative mx-auto aspect-square w-full max-w-[250px] sm:max-w-[350px] lg:max-w-[440px] cursor-crosshair`}
      onPointerMove={(event) => {
        if (reduced || event.pointerType === "touch") return;
        const rect = event.currentTarget.getBoundingClientRect();
        setHovered(true);
        pointerX.set((event.clientX - rect.left) / Math.max(rect.width, 1) * 100);
        pointerY.set((event.clientY - rect.top) / Math.max(rect.height, 1) * 100);
      }}
      onPointerLeave={() => { setHovered(false); pointerX.set(50); pointerY.set(50); }}
    >
      {/* One real particle globe, no opaque CSS circle in front of a second one. */}
      <motion.div
        className="midnight-orb-anchor pointer-events-none absolute inset-0 origin-center"
        style={{ scale: reduced || lite ? 1 : zoom }}
      >
        <div className="midnight-orb-aura absolute inset-[5%] rounded-full" />
        <div className="midnight-orb-iris absolute inset-[10%] rounded-full" />
        <div className="midnight-orb-core absolute inset-0">
          {lite && (!rendererReady || reduced || mobileGlobeFailed) ? (
            rendererReady ? <MobileCinematicFallback kind="globe" reduced={Boolean(reduced)} /> : null
          ) : <CrystalizedBall
            mobileSafe={lite}
            onUnavailable={lite ? failMobileGlobe : undefined}
            preset="abyss"
            color="#41D9FF"
            theme="dark"
            size={0.79}
            particleCount={lite ? 2800 : 12500}
            dustSpeed={lite ? 0.55 : 1.05}
            speed={lite ? 0.65 : 1.1}
            interactive={!reduced && !lite}
            hoverStrength={1}
            twinkle={0.85}
            depth={0.85}
            paused={Boolean(reduced)}
            intro={!lite}
            glow={lite ? .75 : .82}
            flares={lite ? .55 : .72}
            haze={0.42}
            className="h-full w-full"
          />}
        </div>
        <motion.div aria-hidden="true" className="cyan-orb-highlight absolute inset-[11%] rounded-full" style={{ background: highlight }} animate={{ opacity: hovered && !reduced && !lite ? 1 : 0 }} transition={{ duration: .24 }} />
        <div className="midnight-orb-orbit absolute inset-[9%] rounded-full" />
        <div className="midnight-orb-orbit-reverse absolute inset-[20%] rounded-full" />
        {active && <div className="midnight-orb-searching absolute inset-[10%] rounded-full" />}
      </motion.div>
      <svg aria-hidden="true" viewBox="0 0 440 440" className="cyan-orb-lines pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none">
        <g stroke="#80DEFF" strokeWidth="1" strokeLinejoin="round" opacity=".58">
          <path d="M12 115 H55 L89 149 H110 M328 295 H351 L385 327 H428" />
          <path d="M125 42 V28 H166 M274 28 H315 V42 M125 398 V412 H166 M274 412 H315 V398" />
          <path d="M220 19 V35 M211 24 H229 M220 405 V421" opacity=".55" />
        </g>
        <motion.path d="M12 115 H55 L89 149 H110 M328 295 H351 L385 327 H428" stroke="#C7F7FF" strokeWidth="2" strokeDasharray="12 180" initial={false} animate={reduced ? undefined : { strokeDashoffset: [0, -192] }} transition={{ duration: 2.8, repeat: Infinity, ease: "linear" }} />
        <circle cx="110" cy="149" r="3" fill="#B5F3FF" /><circle cx="328" cy="295" r="3" fill="#B5F3FF" />
        <text x="20" y="105" fill="#9AC8DD" fontSize="8" letterSpacing="2">01 / SCAN</text>
        <text x="421" y="342" textAnchor="end" fill="#9AC8DD" fontSize="8" letterSpacing="2">02 / MATCH</text>
      </svg>
      <span aria-hidden className="midnight-corner midnight-corner-tl" />
      <span aria-hidden className="midnight-corner midnight-corner-tr" />
      <span aria-hidden className="midnight-corner midnight-corner-bl" />
      <span aria-hidden className="midnight-corner midnight-corner-br" />
      <motion.span
        aria-hidden
        animate={reduced ? undefined : { opacity: [0.45, 1, 0.45], scale: [0.9, 1.3, 0.9] }}
        transition={{ duration: 3.4, repeat: Infinity }}
        className="pointer-events-none absolute left-[13%] top-[40%] size-1.5 rounded-full bg-[#B6E6FF] shadow-[0_0_16px_#78CCFF]"
      />
      <span className="midnight-orb-caption pointer-events-none absolute bottom-[2%] left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 font-mono text-[9px] tracking-[0.22em] text-[#A4C6DA]">
        MARKET VISUAL · DEMO DATA
      </span>
    </div>
  );
}

function csvEscape(value: string) {
  // Keep formula-like values inert if future illustrative records change.
  const safe = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function DiscoveryWorkflow() {
  const prefersReduced = useReducedMotion();
  const lite = useLiteLanding();
  const reduceMotion = prefersReduced || lite;
  const [sampleIndex, setSampleIndex] = useState(0);
  const [stage, setStage] = useState(0);
  const [searching, setSearching] = useState(false);
  const [phoneFilter, setPhoneFilter] = useState<"any" | "with" | "without">("any");
  const [websiteFilter, setWebsiteFilter] = useState<"any" | "with" | "without">("any");
  const [selected, setSelected] = useState<string[]>(SAMPLES[0].records.map((record) => record.id));
  const [notice, setNotice] = useState<string | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sample = SAMPLES[sampleIndex];
  const realDraft = { location: sample.territory, keyword: sample.label.split(" in ")[0] };
  const realSearchHref = `/dashboard?${new URLSearchParams(realDraft)}`;
  const results = useMemo(() => sample.records.filter((record) => (phoneFilter === "any" || Boolean(record.phone) === (phoneFilter === "with")) && (websiteFilter === "any" || record.website === (websiteFilter === "with"))), [sample, phoneFilter, websiteFilter]);
  const selectedRecords = useMemo(() => results.filter((record) => selected.includes(record.id)), [results, selected]);

  useEffect(() => () => { if (searchTimer.current) clearTimeout(searchTimer.current); }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 3400);
    return () => clearTimeout(timeout);
  }, [notice]);

  const chooseSample = (next: number) => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    setSampleIndex(next);
    setSearching(false);
    setStage(0);
    setPhoneFilter("any");
    setWebsiteFilter("any");
    setSelected(SAMPLES[next].records.map((item) => item.id));
  };

  const runSearch = () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    setStage(0);
    setSearching(true);
    setNotice(null);
    searchTimer.current = setTimeout(() => { setSearching(false); setNotice("Sample search complete — these are illustrative records, not live Google Maps results."); }, reduceMotion ? 100 : 1400);
  };

  const navigateStage = (next: number) => {
    setStage(next);
    if (next > 0 && searching) { if (searchTimer.current) clearTimeout(searchTimer.current); setSearching(false); }
  };

  const downloadCSV = useCallback(() => {
    if (selectedRecords.length === 0) { setNotice("Select at least one sample record before exporting."); return; }
    const rows = [["Business", "Category", "City", "Phone", "Website"], ...selectedRecords.map((item) => [item.name, item.category, item.city, item.phone ?? "", item.website ? "Available" : "Not listed"])];
    const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "leadgen-illustrative-sample.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Illustrative CSV downloaded. No paid scraping was performed.");
  }, [selectedRecords]);

  return (
    <section id="hero-demo" className="midnight-discovery relative isolate scroll-mt-24 overflow-hidden px-4 pb-10 pt-10 sm:px-6 lg:px-10 lg:pb-14 lg:pt-24" aria-labelledby="midnight-discovery-title">
      <div aria-hidden="true" className="midnight-discovery-backdrop pointer-events-none absolute inset-0 -z-10" />
      <div id="discovery" className="pointer-events-none absolute -top-20" />
      <div className="relative mx-auto w-full max-w-[1380px] border-t border-[#6F8A9B]/25 pt-5">
        <div className="mb-6 flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#A5B2BA] sm:text-xs">
          <span className="inline-flex items-center gap-3"><span className="h-[3px] w-8 bg-[#91E9FF]" /> Business discovery</span>
          <span className="hidden sm:block">Interactive sample / 001</span>
          <span className="sm:hidden">Sample / 001</span>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_290px] lg:items-end">
          <motion.h2 id="midnight-discovery-title" initial={reduceMotion ? false : { opacity: 0, y: 58, filter: "blur(12px)", clipPath: "inset(0 0 100% 0)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)", clipPath: "inset(0 0 0% 0)" }} viewport={{ once: false, amount: 0.2 }} transition={{ duration: 0.8, ease: [0.18, 1, 0.27, 1] }} className="font-display text-[clamp(2.1rem,5.2vw,5.6rem)] leading-[1.04] text-[#E9EFF2]">
            From a market to <span className="midnight-spectrum-ink">a shortlist.</span>
          </motion.h2>
          <p className="max-w-[290px] text-sm leading-6 text-[#9FABB4] sm:text-base">Follow one search from a city and category to the businesses worth a call.</p>
        </div>

        <div className="mt-5 grid items-center gap-3 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.13fr)_minmax(0,1fr)] lg:gap-8">
          <div className="relative z-10 flex flex-col justify-center gap-3 lg:gap-5 lg:min-h-[340px]">
            <div>
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9CACB6]">Search territory</p>
              <AnimatePresence mode="wait" initial={false}>
                <motion.p key={sample.territory} initial={{ opacity: 0, y: 15, filter: reduceMotion ? undefined : "blur(5px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -10 }} className="font-display text-[clamp(2.9rem,5.2vw,5rem)] leading-none text-[#F1F5F7]">{sample.territory}<span className="text-[#91E9FF]">.</span></motion.p>
              </AnimatePresence>
            </div>
            <div className="w-full max-w-[420px]">
              <label htmlFor="midnight-sample-query" className="mb-3 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#9CACB6]">Sample query</label>
              <div className="relative">
                <select id="midnight-sample-query" value={sampleIndex} onChange={(event) => chooseSample(Number(event.target.value))} className="w-full appearance-none rounded-none border border-[#617785]/60 bg-[#112227] px-4 py-3.5 pr-10 text-sm font-medium text-[#EDF2F5] outline-none transition-[border-color,box-shadow] duration-300 focus-visible:border-[#91E9FF] focus-visible:shadow-[0_0_0_3px_#91E9FF33] sm:text-base">
                  {SAMPLES.map((item, i) => <option key={item.label} value={i}>{item.label}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-[#91E9FF]" />
              </div>
              <motion.button type="button" whileHover={reduceMotion ? undefined : { x: 5 }} whileTap={{ scale: 0.98 }} onClick={runSearch} disabled={searching} className="mt-4 inline-flex items-center gap-3 text-sm font-semibold text-[#91E9FF] outline-none transition-colors hover:text-[#DDEFF8] focus-visible:underline disabled:opacity-70 sm:text-base">
                {searching ? "Scanning sample market" : "Run sample search"} <ArrowRight className="size-4" />
              </motion.button>
              <p className="mt-3 text-[11px] leading-5 text-[#85949E]">Interactive illustration · No live scrape or API charges</p>
              <Link href={realSearchHref} onClick={() => {
                try { sessionStorage.setItem("leadgen:search-draft", JSON.stringify(realDraft)); } catch { /* URL still carries the draft. */ }
              }} className="midnight-primary-button mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 px-4 text-sm font-semibold sm:w-auto">
                <Radar className="size-4" /> Find real businesses <ArrowRight className="size-4" />
              </Link>
              <p className="mt-2 text-[11px] leading-5 text-[#9FB3BE]">Open the live workspace. Review and run the search there.</p>
            </div>
          </div>

          <div id="discovery-globe" className="relative z-[1] mx-auto w-full max-w-[440px] lg:max-w-none">
            <OrbitalIllustration active={searching} />
          </div>

          <motion.div initial={reduceMotion ? false : { opacity: 0, x: 35, scale: .96 }} whileInView={{ opacity: 1, x: 0, scale: 1 }} viewport={{ once: lite, amount: .18 }} transition={{ type: "spring", stiffness: 170, damping: 24 }} className="cyan-reveal-panel midnight-manifest relative z-10 flex min-h-[270px] flex-col border border-[#677F8D]/45 bg-[#09161F]/90 p-4 shadow-[0_18px_70px_#020B1055] sm:p-5 lg:min-h-[330px]">
            <div className="mb-3 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.15em] text-[#AFC2CC]">
              <span>{stage === 0 ? "Discovery manifest" : stage === 1 ? "Contact qualification" : "Export manifest"}</span>
              <span>CSV / DEMO</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-[#89A6B5]/25 pb-4">
              <div className="flex items-center gap-4">
                <AnimatePresence mode="wait">
                  <motion.span key={`${stage}-${selectedRecords.length}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="font-display text-5xl leading-none text-[#91E9FF] sm:text-6xl">{String(selectedRecords.length).padStart(2,"0")}</motion.span>
                </AnimatePresence>
                <p className="max-w-[110px] text-sm leading-[1.2] text-[#E8EDF0]">selected<br />businesses</p>
              </div>
              <motion.div animate={reduceMotion ? undefined : { x: [0, 4, 0] }} transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 1.4 }}><ArrowRight className="size-7 text-[#91E9FF]" /></motion.div>
            </div>
            <div className="relative flex-1 py-2">
              <AnimatePresence mode="wait" initial={false}>
                {searching ? (
                  <motion.div key="searching" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col justify-center gap-4">
                    <Radar className="size-7 animate-pulse text-[#91E9FF]" />
                    <p className="text-sm text-[#B3C9D5]">Inspecting an illustrative market...</p>
                    <div className="midnight-scan-bar h-[3px] overflow-hidden bg-[#334859]" />
                  </motion.div>
                ) : (
                  <motion.div key={`${sample.label}-${stage}`} initial={{ opacity: 0, y: reduceMotion ? 0 : 9 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.24 }} className="divide-y divide-[#A5BDCA]/20">
                    {results.map((item) => (
                      <label key={item.id} className="group flex cursor-pointer items-center gap-3 py-2.5 text-[#E5ECF0] transition-colors hover:text-[#B8E1F7]">
                        <input type="checkbox" checked={selected.includes(item.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} className="size-4 shrink-0 accent-[#91E9FF]" />
                        <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{item.name}</span><span className="mt-0.5 block text-[11px] text-[#9FB3BE]">{item.phone ?? "No listed number"}</span></span>
                        {selected.includes(item.id) && <Check className="size-3.5 shrink-0 text-[#91E9FF]" />}
                      </label>
                    ))}
                    {results.length === 0 && <p className="py-6 text-sm text-[#B0BEC6]">No example records match this filter.</p>}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-[#89A6B5]/20 pt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#9CADB7]">
              <span>Illustrative records</span><span>{sample.territory}</span>
            </div>
          </motion.div>
        </div>

        <div role="tablist" aria-label="Explore demo workflow stages" className="midnight-workflow-tabs mt-5 grid grid-cols-3 border border-[#6A8292]/35">
          {STAGES.map(({ title, caption, Icon }, index) => (
            <motion.button key={title} type="button" role="tab" aria-selected={stage === index} onClick={() => navigateStage(index)} whileTap={{ scale: 0.985 }} className={`group relative flex min-w-0 items-center gap-2.5 overflow-hidden px-3 py-4 text-left outline-none transition-colors duration-300 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#91E9FF] sm:gap-4 sm:px-6 sm:py-5 ${index > 0 ? "border-l border-[#6A8292]/35" : ""} ${stage === index ? "bg-[#152129]" : "bg-[#0B151C] hover:bg-[#0F1A23]"}`}>
              {stage === index && <motion.span layoutId="midnight-workflow-active" transition={{ type: "spring", stiffness: 400, damping: 32 }} className="absolute inset-x-0 top-0 h-1 bg-[#91E9FF]" />}
              <Icon className={`size-4 shrink-0 sm:size-5 ${stage === index ? "text-[#91E9FF]" : "text-[#7DA5BD]"}`} />
              <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-[#EEF3F5] sm:text-lg">{title}</span><span className="mt-1 hidden text-xs text-[#ACB9C0] sm:block">{caption}</span></span>
              <span className="hidden font-mono text-[10px] text-[#9FAEB6] md:block">0{index+1}</span>
            </motion.button>
          ))}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {stage === 1 && (
            <motion.div key="qualify" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#566976]/30 px-1 py-5">
                <p className="text-xs text-[#B6C3CB]">{results.length} of {sample.records.length} records match the current filter</p>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-[#E6EDF1]">Phone
                    <select value={phoneFilter} onChange={(e) => setPhoneFilter(e.target.value as typeof phoneFilter)} className="rounded-md border border-[#617785]/60 bg-[#112227] px-3 py-2 text-sm text-[#EDF2F5]">
                      <option value="any">Any</option><option value="with">With phone</option><option value="without">Without phone</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-[#E6EDF1]">Website
                    <select value={websiteFilter} onChange={(e) => setWebsiteFilter(e.target.value as typeof websiteFilter)} className="rounded-md border border-[#617785]/60 bg-[#112227] px-3 py-2 text-sm text-[#EDF2F5]">
                      <option value="any">Any</option><option value="with">With website</option><option value="without">Without website</option>
                    </select>
                  </label>
                </div>
              </div>
            </motion.div>
          )}
          {stage === 2 && (
            <motion.div key="export" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#566976]/30 px-1 py-5">
                <div><p className="text-sm font-medium text-[#E9EFF2]">{selectedRecords.length} selected records</p><p className="mt-1 text-xs text-[#A8B6BD]">Download a working sample CSV, not real leads.</p></div>
                <motion.button type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={downloadCSV} className="inline-flex min-h-10 items-center gap-2 bg-[#91E9FF] px-4 py-2 text-xs font-semibold text-[#06141C] transition-colors hover:bg-[#D9EEF8]"><ArrowDownToLine className="size-4" /> Export sample CSV</motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>


      </div>
      <AnimatePresence>{notice && <motion.div role="status" aria-live="polite" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="fixed bottom-5 left-1/2 z-[100] w-[calc(100%-2rem)] max-w-[470px] -translate-x-1/2 border border-[#9AC4DC]/45 bg-[#0C1821] px-4 py-3 text-xs text-[#D7EAF4] shadow-[0_12px_50px_#01090dcc]">{notice}</motion.div>}</AnimatePresence>
    </section>
  );
}
