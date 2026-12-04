"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLiteLanding } from "./use-lite-landing";
import { AnimatePresence, animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Bot, Check, ChevronRight, Database, Layers, Radar, RefreshCw, Search, ShieldCheck, Sparkles, Terminal } from "lucide-react";

const EASE = [0.16, 1, 0.3, 1] as const;
// Only aggregate values are sent to the public homepage, never individual records.
export type PlatformMetrics = {
  leadsGenerated: number;
  businessesFound: number;
  completedSearches: number;
  withPhone: number;
};

function CountUp({ value, active, reduced, delay }: { value: number; active: boolean; reduced: boolean; delay: number }) {
  const number = useMotionValue(0);
  const [display, setDisplay] = useState(0);
  useMotionValueEvent(number, "change", (v) => setDisplay(Math.round(v)));
  useEffect(() => {
    if (reduced) { number.set(value); setDisplay(value); return; }
    number.set(0);
    setDisplay(0);
    if (!active) return;
    const controls = animate(number, value, { duration: 1.6, delay, ease: EASE });
    return () => controls.stop();
  }, [value, active, reduced, delay, number]);
  return <span aria-hidden="true" className="tabular-nums">{display.toLocaleString("en-US")}</span>;
}

export function ProductMetrics({ metrics: initialMetrics }: { metrics: PlatformMetrics | null }) {
  const [metrics, setMetrics] = useState(initialMetrics);
  const [stale, setStale] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const active = useInView(ref, { amount: .18 });
  useEffect(() => { setMetrics(initialMetrics); }, [initialMetrics]);
  useEffect(() => {
    if (!active) return;
    let disposed = false;
    let controller: AbortController | null = null;
    const refresh = async () => {
      if (disposed || document.visibilityState !== "visible" || controller) return;
      const request = new AbortController(); controller = request;
      try {
        const response = await fetch("/api/platform-metrics", { cache: "no-store", signal: request.signal });
        if (!response.ok) throw new Error("Metrics unavailable");
        const data = await response.json() as PlatformMetrics;
        if (![data.leadsGenerated, data.businessesFound, data.completedSearches, data.withPhone].every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error("Invalid metrics");
        if (!disposed) {
          setMetrics(previous => previous && previous.leadsGenerated === data.leadsGenerated && previous.businessesFound === data.businessesFound && previous.completedSearches === data.completedSearches && previous.withPhone === data.withPhone ? previous : data);
          setStale(false);
        }
      } catch { if (!disposed) setStale(true); }
      finally { controller = null; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 8000);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { disposed = true; controller?.abort(); window.clearInterval(timer); window.removeEventListener("focus", refresh); window.removeEventListener("pageshow", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [active]);
  const prefersReduced = Boolean(useReducedMotion());
  const liteMetrics = useLiteLanding();
  const reduced = prefersReduced || liteMetrics;
  const items = [
    { value: metrics?.leadsGenerated, label: "Leads generated", note: "Recorded results from completed searches", Icon: Layers },
    { value: metrics?.businessesFound, label: "Businesses found", note: "Business records currently saved", Icon: Database },
    { value: metrics?.completedSearches, label: "Searches completed", note: "Completed discovery jobs", Icon: Radar },
    { value: metrics?.withPhone, label: "With phone numbers", note: "Saved records with a listed phone", Icon: Search },
  ];
  return (
    <section ref={ref} aria-label="LeadGen platform statistics" className="cinema-metrics cinema-metrics-live relative isolate overflow-hidden border-y border-[#649ac4]/30 px-4 py-4 sm:px-6 sm:py-6">
      <div aria-hidden="true" className="cinema-metrics-light pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-[1380px]">
        <div className="mb-3 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[.16em] text-[#a5bbce] sm:mb-4 sm:text-[10px]">
          <span className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-[#91e9ff] shadow-[0_0_12px_#91e9ff]" /> Discovery in numbers</span>
          <span className="text-right text-[#92b6d1]">{metrics ? (stale ? "Last available platform totals" : "Platform totals · auto-refreshing") : "Statistics temporarily unavailable"}</span>
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden border border-[#6895b0]/25 bg-[#759cb4]/20 md:grid-cols-4">
          {items.map(({ value, label, note, Icon }, i) => (
            <motion.div key={label} initial={reduced ? false : { opacity: .65, y: 12 }} animate={active || reduced ? { opacity: 1, y: 0 } : { opacity: .65, y: 12 }} transition={{ duration: reduced ? 0 : .65, delay: reduced ? 0 : i * .09, ease: EASE }} className="cinema-metric relative min-w-0 overflow-hidden p-3 sm:p-5">
              <div className="relative flex items-center justify-between gap-2"><span className="font-mono text-[9px] tracking-widest text-[#8caec8]">0{i + 1}</span><Icon aria-hidden className="size-4 text-[#79dfff] sm:size-5" /></div>
              <div className="relative mt-2 min-w-0 break-words font-display text-[clamp(2rem,4vw,4rem)] leading-none text-[#b5efff]" aria-label={value == null ? "Unavailable" : value.toLocaleString("en-US")}>
                {value == null ? "—" : <CountUp value={value} active={active} reduced={reduced} delay={i * .12} />}
              </div>
              <p className="relative mt-2 text-xs font-medium leading-snug text-[#e1f3ff] sm:text-sm">{label}</p>
              <p className="relative mt-1 text-[10px] leading-tight text-[#9cb3c6] sm:text-xs">{note}</p>
              <motion.div aria-hidden="true" className="absolute bottom-0 left-0 h-[2px] w-full origin-left bg-gradient-to-r from-[#8befff] via-[#599cff] to-transparent" initial={false} animate={{ scaleX: active || reduced ? 1 : 0 }} transition={{ duration: reduced ? 0 : 1.2, delay: reduced ? 0 : .12 + i * .12, ease: EASE }} />
              {active && !reduced && <motion.span aria-hidden="true" className="cinema-stat-sweep pointer-events-none absolute inset-0" initial={{ x: "-115%" }} animate={{ x: "115%" }} transition={{ duration: 1.05, delay: i * .12, ease: EASE }} />}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

const SCENARIOS = [
  { label: "Find leads", prompt: "Find dental clinics in my saved Lahore leads that have a phone number.", intent: "Search saved leads", detail: "Lahore · Dental clinics · Has phone", tool: "searchMyLeads", action: "Read matching records", headline: "2 matching example leads", rows: [{ name: "Noor Dental Clinic", meta: "Phone available · Lahore" }, { name: "Smile Studio Gulberg", meta: "Phone available · Lahore" }], note: "Only matching records from your workspace." },
  { label: "Prioritize", prompt: "Which of my leads should I approach first?", intent: "Prioritize existing leads", detail: "Review contact signals and ratings", tool: "prioritizeLeads", action: "Rank available records", headline: "Example outreach shortlist", rows: [{ name: "North Market Cafe", meta: "No website · Phone available" }, { name: "Cedar Kitchen", meta: "Website available · Phone available" }], note: "Ranked suggestions, not guaranteed conversions." },
  { label: "New search", prompt: "Find 5 restaurants in Islamabad.", intent: "Prepare a new scrape", detail: "Restaurants · Islamabad · 5 leads", tool: "proposeScrape", action: "Check quota and prepare proposal", headline: "Ready for your confirmation", rows: [{ name: "Restaurants in Islamabad", meta: "Requested leads: 5" }, { name: "Confirmation required", meta: "No scrape has been started" }], note: "Real searches require your confirmation and available quota." },
] as const;

export function AgentShowcase({ isAuthenticated }: { isAuthenticated: boolean }) {
  const reduced = Boolean(useReducedMotion());
  const lite = useLiteLanding();
  const panel = useRef<HTMLDivElement>(null);
  const visible = useInView(panel, { amount: .24 });
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [step, setStep] = useState(3);
  const mobilePlayedRef = useRef<string | null>(null);
  const scenario = SCENARIOS[scenarioIndex];
  useEffect(() => {
    if (!visible || reduced) { setStep(3); return; }
    // Mobile uses the same conversation stages, not the desktop's costly reveal effects.
    // Run each selected demo once; scrolling out and back must not restart it.
    const key = `${scenarioIndex}-${run}`;
    if (lite && mobilePlayedRef.current === key) { setStep(3); return; }
    setStep(0);
    const timers = [window.setTimeout(() => setStep(1), 420), window.setTimeout(() => setStep(2), 1080), window.setTimeout(() => { if (lite) mobilePlayedRef.current = key; setStep(3); }, 1850)];
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [visible, run, scenarioIndex, reduced, lite]);
  const replay = () => { setStep(reduced || !visible ? 3 : 0); setRun(n => n + 1); };
  return (
    <section id="ai-agent" aria-labelledby="agent-heading" className="cinema-agent relative isolate scroll-mt-24 overflow-hidden px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-16">
      <div aria-hidden="true" className="cinema-agent-ambient pointer-events-none absolute inset-0 -z-10" />
      <div className="relative mx-auto max-w-[1380px] border-t border-[#89b4cc]/30 pt-5 sm:pt-8">
        <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[.19em] text-[#a8c5d9] sm:text-xs"><span className="flex items-center gap-2"><span className="h-[3px] w-7 bg-[#91e9ff]" /> Intelligence layer</span><span className="text-right">Agent / 002</span></div>
        <div className="mt-6 grid items-end gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,.55fr)] lg:gap-12">
          <motion.h2 id="agent-heading" initial={reduced || lite ? false : { opacity: 0, y: 44, filter: "blur(10px)", clipPath: "inset(0 0 100% 0)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)", clipPath: "inset(0 0 0% 0)" }} viewport={{ once: lite, amount: .18 }} transition={{ duration: reduced ? 0 : .85, ease: EASE }} className="font-display text-[clamp(2.5rem,6.1vw,6.5rem)] leading-[1.04] text-[#f0f7ff]">Meet the intelligence<br className="hidden sm:block" /> <span className="midnight-spectrum-ink">behind the search.</span></motion.h2>
          <motion.p initial={reduced || lite ? false : { opacity: 0, x: 26 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: lite, amount: .2 }} transition={{ duration: reduced ? 0 : .65, ease: EASE }} className="max-w-sm text-sm leading-6 text-[#b6c8d7] sm:text-base sm:leading-7">Ask in plain English. LeadGen AI can search your saved leads, prioritize prospects, explain your stats, and prepare a new search for confirmation.</motion.p>
        </div>
        <div className="mt-6 grid items-center gap-5 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(140px,.7fr)_minmax(0,1fr)] lg:gap-6">
          <motion.div initial={reduced || lite ? false : { opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: lite, amount: .25 }} transition={{ duration: reduced ? 0 : .7, ease: EASE }} className="relative z-10 min-w-0">
            <div className="mb-3 flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#9bdff9]"><Sparkles className="size-4" /> Try a conversation</div>
            <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-1 lg:gap-2" aria-label="Choose a sample AI conversation">
              {SCENARIOS.map((item, i) => <motion.button key={item.label} type="button" aria-pressed={scenarioIndex === i} onClick={() => { setScenarioIndex(i); replay(); }} whileTap={reduced ? undefined : { scale: .96 }} className={`cinema-agent-choice relative flex min-h-11 min-w-0 items-center justify-center gap-2 overflow-hidden border px-2 py-2.5 text-center text-[11px] font-medium sm:text-xs lg:justify-start lg:px-4 lg:py-3 lg:text-left lg:text-sm ${scenarioIndex === i ? "border-[#91e9ff]/75 text-[#e9f8ff]" : "border-[#83b4d2]/25 text-[#a9bdcf] hover:border-[#91e9ff]/60"}`}>
                {scenarioIndex === i && <motion.span layoutId={reduced ? undefined : "cinema-agent-choice"} className="absolute inset-0 bg-gradient-to-r from-[#51caff]/20 to-[#5d79ed]/10" transition={{ type: "spring", stiffness: 360, damping: 32 }} />}
                <span className="relative hidden font-mono text-xs text-[#7eb9dc] lg:block">0{i + 1}</span><span className="relative">{item.label}</span><ChevronRight className="relative ml-auto hidden size-4 text-[#91e9ff] lg:block" />
              </motion.button>)}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-[#a6b9c9] sm:text-xs">Interactive demonstration. No real account data, Gemini calls or Apify charges.</p>
            <Link href={isAuthenticated ? "/dashboard" : "/register"} className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#b5efff] hover:text-white sm:text-sm">{isAuthenticated ? "Open your AI workspace" : "Try LeadGen AI"}<ArrowUpRight className="size-4" /></Link>
          </motion.div>
          {/* The section-aware fixed globe is visible through this central aperture. */}
          <div aria-hidden="true" className="cinema-agent-aperture pointer-events-none relative mx-auto hidden aspect-square w-full max-w-[230px] lg:block">
            <span className="absolute left-0 top-0 h-5 w-5 border-l border-t border-[#91e9ff]/65"/><span className="absolute right-0 top-0 h-5 w-5 border-r border-t border-[#91e9ff]/65"/><span className="absolute bottom-0 left-0 h-5 w-5 border-b border-l border-[#91e9ff]/65"/><span className="absolute bottom-0 right-0 h-5 w-5 border-b border-r border-[#91e9ff]/65"/>
            <motion.div initial={false} animate={visible && !reduced ? { rotate: 360 } : { rotate: 0 }} transition={visible && !reduced ? { duration: 24, repeat: Infinity, ease: "linear" } : { duration: 0 }} className="absolute inset-[14%] rounded-full border border-dashed border-[#81ddff]/30" />
            <svg aria-hidden="true" viewBox="0 0 230 230" fill="none" className="absolute inset-0 h-full w-full overflow-visible">
              <motion.path d="M-36 62 H4 L37 95 H62 M168 134 H193 L226 167 H266" stroke="#75d7ff" strokeWidth="1.2" initial={reduced || lite ? false : { pathLength: 0, opacity: 0 }} whileInView={{ pathLength: 1, opacity: .8 }} viewport={{ once: lite, amount: .2 }} transition={{ duration: reduced ? 0 : .9, ease: EASE }} />
              <motion.path d="M-36 62 H4 L37 95 H62 M168 134 H193 L226 167 H266" stroke="#dbfaff" strokeWidth="2.6" strokeDasharray="13 175" animate={visible && !reduced ? { strokeDashoffset: [0,-188] } : { strokeDashoffset: 0 }} transition={visible && !reduced ? { duration: 1.55, repeat: Infinity, ease: "linear" } : { duration: 0 }} />
              <motion.circle cx="62" cy="95" r="3" fill="#b5f5ff" initial={false} animate={visible && !reduced ? { opacity: [.35, 1, .35], r: [2,5,2] } : { opacity: .8, r: 3 }} transition={visible && !reduced ? { duration: 1.4, repeat: Infinity } : { duration: 0 }} />
              <circle cx="168" cy="134" r="3" fill="#b5f5ff" />
              <path d="M115 6 V25 M106 15 H124 M115 205 V224" stroke="#9be9ff" opacity=".6" />
            </svg>
            <motion.span key={step} initial={reduced || lite ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#071321a8] px-2 py-1 font-mono text-[9px] tracking-[.13em] text-[#c2eafa]">{["SIGNAL / INPUT", "SIGNAL / INTENT", "SIGNAL / TOOL", "SIGNAL / READY"][step]}</motion.span>
          </div>
          <div ref={panel} className="min-w-0">
            <motion.div initial={reduced || lite ? false : { opacity: 0, y: 55, scale: .94, clipPath: "inset(20% 0 0 0)" }} whileInView={{ opacity: 1, y: 0, scale: 1, clipPath: "inset(0% 0 0 0)" }} viewport={{ once: lite, amount: .15 }} transition={{ duration: reduced ? 0 : .8, ease: EASE }} className="cinema-agent-console relative min-w-0 overflow-hidden border border-[#75c1f5]/40 p-3 sm:p-5">
              <div aria-hidden="true" className="cinema-console-scan pointer-events-none absolute inset-0" />
              <div className="relative flex items-center justify-between gap-2 border-b border-[#8bc4ea]/25 pb-3">
                <div className="flex min-w-0 items-center gap-2.5"><span className="cinema-agent-icon flex size-9 shrink-0 items-center justify-center border border-[#91e9ff]/45 bg-[#1b4771]/55 text-[#b9f0ff]"><Bot className="size-5" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#e3f5ff]">LeadGen AI</p><p className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-[#a1bdd1]">Interactive preview</p></div></div>
                <motion.button type="button" onClick={replay} whileTap={reduced ? undefined : { rotate: -25, scale: .9 }} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 px-2 text-[11px] text-[#c0eaff] hover:bg-[#91e9ff]/10" aria-label="Replay sample conversation"><RefreshCw className="size-3.5"/> Replay</motion.button>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={lite ? scenarioIndex : `${scenarioIndex}-${run}`} initial={reduced || lite ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduced || lite ? undefined : { opacity: 0, y: -8 }} transition={{ duration: reduced || lite ? 0 : .22 }} className="relative space-y-2.5 pt-3">
                  <div className="ml-4 border border-[#8bcbff]/25 bg-[#1a3453]/80 p-3 sm:ml-8"><span className="font-mono text-[9px] uppercase tracking-wider text-[#91e9ff]">You</span><p className="mt-1 text-xs leading-5 text-[#eef8ff] sm:text-sm">{scenario.prompt}</p></div>
                  <div className="grid grid-cols-2 gap-1.5" aria-label="Demo tool execution">
                    {[{ Icon: Terminal, title: scenario.intent, text: scenario.detail }, { Icon: Database, title: scenario.action, text: scenario.tool }].map((item, i) => <motion.div key={item.title} initial={false} animate={{ opacity: step >= i + 1 ? 1 : .45, y: step >= i + 1 || reduced ? 0 : 5 }} transition={{ duration: reduced ? 0 : .35, ease: EASE }} className={`min-w-0 border p-2 sm:p-3 ${step >= i+1 ? "border-[#8edbff]/40 bg-[#16364c]/65" : "border-[#8edbff]/15 bg-[#0a1828]/60"}`}><item.Icon className="mb-1 size-4 text-[#86dfff]"/><p className="text-[11px] font-medium leading-tight text-[#e0f1ff] sm:text-xs">{item.title}</p><p className="mt-1 break-words text-[10px] leading-tight text-[#a2bdd0]">{item.text}</p></motion.div>)}
                  </div>
                  <div className="min-h-[142px] border-t border-[#8bc4ea]/25 pt-3 sm:min-h-[155px]">
                    <AnimatePresence mode="wait" initial={false}>
                      {step < 3 ? <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-[124px] flex-col justify-center gap-3"><div className="flex items-center gap-2 text-xs text-[#bde9ff]"><Radar className="size-4" /> {step === 0 ? "Interpreting your request…" : step === 1 ? "Selecting a workspace tool…" : "Preparing the sample response…"}</div><div className="h-1 overflow-hidden bg-[#263f58]"><motion.div className="h-full bg-gradient-to-r from-[#79eaff] via-[#6cabff] to-[#a0a2ff]" initial={false} animate={{ width: `${[20, 52, 85, 100][step]}%` }} transition={{ duration: .42 }} /></div><div className="cinema-agent-wave flex h-8 items-end gap-1" aria-hidden>{Array.from({ length: lite ? 8 : 20 }, (_, i) => <motion.span key={i} className="w-1.5 origin-bottom bg-[#81dfff]" animate={reduced ? undefined : { scaleY: [.24, .8 + (i % 3) * .1, .24] }} transition={{ repeat: Infinity, duration: .65, delay: i * .055 }} style={{ height: `${15 + (i % 5) * 4}px` }} />)}</div></motion.div> : <motion.div key="result" role="status" initial={reduced || lite ? false : { opacity: 0, y: 18, filter: "blur(6px)" }} animate={lite ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .48, ease: EASE }}><div className="flex items-center gap-2 text-xs font-semibold text-[#b8f4ff]"><Check className="size-4" />{scenario.headline}</div>{scenario.rows.map((row, i) => <motion.div key={row.name} initial={reduced || lite ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduced ? 0 : i * .09 }} className="mt-2 flex items-center gap-2 border border-[#8bc4ea]/20 bg-[#10263a]/80 p-2"><span className="flex size-6 shrink-0 items-center justify-center border border-[#8bc4ea]/25 font-mono text-[10px] text-[#91e9ff]">0{i+1}</span><div className="min-w-0"><p className="text-xs font-medium text-[#e9f7ff]">{row.name}</p><p className="text-[10px] text-[#a8c0d1]">{row.meta}</p></div></motion.div>)}<p className="mt-2 text-[10px] leading-relaxed text-[#a9becf]">{scenario.note}</p></motion.div>}
                    </AnimatePresence>
                  </div>
                </motion.div>
              </AnimatePresence>
              <div className="relative mt-3 flex items-center justify-between gap-2 border-t border-[#8bc4ea]/25 pt-2.5 font-mono text-[9px] uppercase tracking-wider text-[#9ebdd1]"><span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-[#91e9ff]"/> Sample only</span><span>{step < 3 ? "Processing" : "Response ready"}</span></div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
