"use client";

import { openSearch } from "./search-bridge";
import { useEffect, useRef, useState } from "react";
import { useLiteLanding } from "./use-lite-landing";
import { animate, useInView, useMotionValue, useMotionValueEvent, useReducedMotion } from "framer-motion";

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
    const controls = animate(number, value, { duration: .85, delay, ease: EASE });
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
    { value: metrics?.leadsGenerated, label: "Leads generated" },
    { value: metrics?.businessesFound, label: "Businesses found" },
    { value: metrics?.completedSearches, label: "Searches completed" },
    { value: metrics?.withPhone, label: "With phone numbers" },
  ];
  return (
    <section ref={ref} className="platform-totals" aria-label="LeadGen platform statistics">
      {metrics && <div>
        <p>{stale ? "Last known totals" : "Across LeadGen"}</p>
        <dl>{items.map(({ value, label }, i) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value !== undefined && <>
              <span className="sr-only">{value.toLocaleString("en-US")}</span>
              <CountUp value={value} active={active} reduced={reduced} delay={i * .06} />
            </>}</dd>
          </div>
        ))}</dl>
      </div>}
    </section>
  );
}

type Market = (typeof import("./sample-markets").SAMPLES)[number];

function CopyOpener({text}:{text:string}) {
  const [label, setLabel] = useState("Copy opener");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setLabel("Copied"); }
    catch { setLabel("Select the text above to copy"); }
  }
  return <button type="button" onClick={copy}>{label}</button>;
}
function conversations(market?: Market, focus = 0) {
  const city = market?.territory ?? "Lahore";
  const category = market?.label.split(" in ")[0].toLowerCase() ?? "dentists";
  const rows = market?.records ?? [];
  const callable = rows.filter(row => row.phone);
  const ranked = [...callable].sort((a,b) => Number(a.website) - Number(b.website));
  const target = rows[focus] ?? rows[0];
  const name = target?.name ?? "your business";
  const angle = target?.website
    ? "I had an idea for making it easier for people to book through your website. Could I send a quick sketch?"
    : "I couldn’t find a website on your listing. How do you prefer new customers to get in touch?";
  const pitch = "Hi, is this " + name + " in " + city + "? " + angle;
  return [
    { label: "Find numbers", prompt: "Which " + category + " in " + city + " can I call?",
      headline: callable.length + " phone numbers on file", rows: callable.map(row=>({ name: row.name, meta: row.phone + " · " + row.city })),
      note: rows.length - callable.length + " listing has no phone number." },
    { label: "Prioritize", prompt: "I build websites. Who should I call first?",
      headline: ranked.some(row=>!row.website) ? "Start with " + ranked[0].name : "Offer a website review",
      rows: ranked.map(row=>({name: row.name, meta: row.website ? "Website listed · Ask about mobile bookings" : "Phone listed · No website on file"})),
      note: "Ranked by phone availability, then by missing website." },
    { label: "Draft opener", prompt: "Write an opener for " + name + ".",
      headline: target?.phone ? "Try this on the call" : "Save this for a first message", rows: [], pitch,
      note: target?.phone ? "Personalize the wording before calling." : "This listing has no phone number." },
    { label: "Plan a search", prompt: "Help me find more businesses like these.",
      headline: "Your next search", rows: [{ name: city, meta: "Location · Editable" },{ name:market?.label.split(" in ")[0] ?? "Dentists", meta:"Business type · Editable" }],
      note:"Review the details in your dashboard. No search has started." }
  ];
}

type AssistantViewProps = {
  market?: Market; focus: number; index: number; step: number; run: number;
  choose: (i:number)=>void; selectLead: (i:number)=>void;
};

function renderAssistant({market, focus, index, step, run, choose, selectLead}: AssistantViewProps) {
  const scenarios = conversations(market, focus);
  const current = scenarios[index];
  const city = market?.territory ?? "Lahore";
  return <div className="coast-ai-layout">
    <div className="coast-questions">
      <div className="coast-caption">Leadgen AI</div>
      <h2 id="agent-heading" className="agent-title">Who should I <em>call?</em></h2>
      <p>Choose a question about the {city} listings.</p>
      <div className="coast-prompts" role="group" aria-label="Sample questions">
        {scenarios.map((item,i)=><button type="button" key={item.label} aria-pressed={index===i} onClick={()=>choose(i)}>
          {item.label}
        </button>)}
      </div>
    </div>
    <div className="coast-thread">
      <div className="coast-head">
        <strong>LeadGen AI</strong>
      </div>
      {index===2 && <div className="coast-recipients" role="group" aria-label="Choose a business">
        {market?.records.map((row,i)=><button type="button" key={row.id} aria-label={row.name} title={row.name} aria-pressed={focus===i} onClick={()=>selectLead(i)}>{row.initials}</button>)}
      </div>}
      <div className="coast-answer" key={run} role="status" aria-live="polite" aria-busy={step<3}>
        <p className="coast-message">{current.prompt}</p>
        {step<2 && <div className="coast-thinking"><i/><i/><i/>{step===0?"Reading the question":"Reviewing sample details"}</div>}
        {step>=2 && <div className="coast-response">
          <h3>{current.headline}</h3>
          {current.rows.map((row,i)=><div className="coast-result" key={row.name}><b>0{i+1}</b><div>{row.name}<small>{row.meta}</small></div></div>)}
          {current.pitch && <blockquote>{current.pitch}</blockquote>}
          {step===3 && <small>{current.note}</small>}
        </div>}
      </div>
      <div className="coast-next">
        {index < 2 && <button onClick={()=>choose(index+1)} type="button">{index===0?"Who should I call first?":"Write an opening line"} →</button>}
        {index===2 && step===3 && <CopyOpener key={run} text={current.pitch ?? ""} />}
        <button type="button" onClick={()=>openSearch(market?.label.split(" in ")[0] ?? "", index===3 ? city : "")}>Search in dashboard</button>
      </div>
    </div>
  </div>;
}
export function AgentShowcase({ market, inspected = 0 }: { isAuthenticated: boolean; inspected?: number; market?: Market }) {

  const reduced = Boolean(useReducedMotion());
  const lite = useLiteLanding();
  const panel = useRef<HTMLDivElement>(null);
  const visible = useInView(panel, { amount: .24 });
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [step, setStep] = useState(3);
  const mobilePlayedRef = useRef<string | null>(null);
  const [lead, setLead] = useState<number | null>(null);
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
  const startAnswer = () => { setStep(reduced || !visible ? 3 : 0); setRun(n => n + 1); };

  const choose = (n: number) => {
    if (scenarioIndex === 1 && n === 2) {
      const best = market?.records.findIndex(row => row.phone && !row.website) ?? -1;
      setLead(best >= 0 ? best : null);
    }
    setScenarioIndex(n);
    startAnswer();
  };
  return <section id="ai-agent" className="coast-ai" aria-labelledby="agent-heading">
    <div ref={panel}>{renderAssistant({market, focus: lead ?? inspected, index:scenarioIndex, run, step, choose,
      selectLead: n => {setLead(n); startAnswer();} })}</div>
  </section>;
}
