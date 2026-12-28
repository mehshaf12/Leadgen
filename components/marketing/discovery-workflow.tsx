"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform, useSpring, useMotionValue, useMotionTemplate } from "framer-motion";
import CrystalizedBall from "@/components/marketing/CrystalizedBall";
import { useLiteLanding } from "./use-lite-landing";
import { MobileCinematicFallback } from "./mobile-cinematic-fallback";
import { ArrowDownToLine, ArrowUpRight, RotateCcw } from "lucide-react";

import { SAMPLES } from "./sample-markets";
import { openSearch, rememberDraft } from "./search-bridge";
import { CityPrint } from "./city-print";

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
  const highlight = useMotionTemplate`radial-gradient(circle at ${lightX}% ${lightY}%, rgba(88,212,255,.30), rgba(181,212,255,.12) 18%, transparent 46%)`;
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
          {(!rendererReady || reduced || mobileGlobeFailed) ? (
            rendererReady ? <MobileCinematicFallback kind="globe" reduced={Boolean(reduced)} /> : null
          ) : <CrystalizedBall
            mobileSafe={lite}
            onUnavailable={failMobileGlobe}
            preset="abyss"
            color="#58D4FF"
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
        <g stroke="#90E6FF" strokeWidth="1" strokeLinejoin="round" opacity=".58">
          <path d="M12 115 H55 L89 149 H110 M328 295 H351 L385 327 H428" />
          <path d="M125 42 V28 H166 M274 28 H315 V42 M125 398 V412 H166 M274 412 H315 V398" />
          <path d="M220 19 V35 M211 24 H229 M220 405 V421" opacity=".55" />
        </g>
        <motion.path d="M12 115 H55 L89 149 H110 M328 295 H351 L385 327 H428" stroke="#F1F6FF" strokeWidth="2" strokeDasharray="12 180" initial={false} animate={reduced ? undefined : { strokeDashoffset: [0, -192] }} transition={{ duration: 2.8, repeat: Infinity, ease: "linear" }} />
        <circle cx="110" cy="149" r="3" fill="#58D4FF" /><circle cx="328" cy="295" r="3" fill="#58D4FF" />
      </svg>
      <span aria-hidden className="midnight-corner midnight-corner-tl" />
      <span aria-hidden className="midnight-corner midnight-corner-tr" />
      <span aria-hidden className="midnight-corner midnight-corner-bl" />
      <span aria-hidden className="midnight-corner midnight-corner-br" />
      <motion.span
        aria-hidden
        animate={reduced ? undefined : { opacity: [0.45, 1, 0.45], scale: [0.9, 1.3, 0.9] }}
        transition={{ duration: 3.4, repeat: Infinity }}
        className="pointer-events-none absolute left-[13%] top-[40%] size-1.5 rounded-full bg-[#58D4FF] shadow-[0_0_16px_#90E6FF]"
      />
    </div>
  );
}

function csvEscape(value: string) {
  // Keep formula-like values inert if future illustrative records change.
  const safe = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

type SampleRows = (typeof SAMPLES)[number]["records"];
export function saveSampleCsv(selectedRecords: SampleRows, filename="leadgen-illustrative-sample.csv") {
    const rows = [["Business", "Category", "City", "Phone", "Website"], ...selectedRecords.map((item) => [item.name, item.category, item.city, item.phone ?? "", item.website ? "Available" : "Not listed"])];
    const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DiscoveryWorkflow({ sampleIndex, onMarket, inspected, onShortlist }: {
  sampleIndex: number;
  onMarket: (index: number) => void;
  inspected?: number;
  onShortlist?: (records: SampleRows) => void;
}) {
  const [phoneFilter, setPhoneFilter] = useState<"any" | "with" | "without">("any");
  const [websiteFilter, setWebsiteFilter] = useState<"any" | "with" | "without">("any");
  const [selected, setSelected] = useState<string[]>(SAMPLES[sampleIndex].records.map((record) => record.id));
  const [notice, setNotice] = useState<string | null>(null);

  const [previousCity, setPreviousCity] = useState(sampleIndex);
  // Keep the WebGL surface alive when an external map tab changes markets.
  if (previousCity !== sampleIndex) {
    setPreviousCity(sampleIndex);
    setPhoneFilter("any");
    setWebsiteFilter("any");
    setSelected(SAMPLES[sampleIndex].records.map(item => item.id));
    setNotice(null);
  }
  const sample = SAMPLES[sampleIndex];
  const realDraft = { location: sample.territory, keyword: sample.label.split(" in ")[0] };
  const realSearchHref = `/dashboard?${new URLSearchParams(realDraft)}`;
  const results = useMemo(() => sample.records.filter((record) => (phoneFilter === "any" || Boolean(record.phone) === (phoneFilter === "with")) && (websiteFilter === "any" || record.website === (websiteFilter === "with"))), [sample, phoneFilter, websiteFilter]);
  const selectedRecords = useMemo(() => results.filter((record) => selected.includes(record.id)), [results, selected]);

  useEffect(() => { onShortlist?.(selectedRecords); }, [onShortlist, selectedRecords]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 3400);
    return () => clearTimeout(timeout);
  }, [notice]);

  const chooseSample = (next: number) => {
    onMarket(next);
    setNotice(null);
    setPhoneFilter("any");
    setWebsiteFilter("any");
    setSelected(SAMPLES[next].records.map((item) => item.id));
  };

  const downloadCSV = useCallback(() => {
    if (selectedRecords.length === 0) { setNotice("Select at least one sample record before exporting."); return; }
    saveSampleCsv(selectedRecords);
    setNotice("Sample CSV prepared for download.");
  }, [selectedRecords]);

  const filtered = phoneFilter !== "any" || websiteFilter !== "any";
  const count = selectedRecords.length;
  return (
    <section id="hero-demo" className="market" aria-labelledby="market-title">
      <div id="discovery" className="market-layout">
        <div className="market-copy">
          <h2 id="market-title">Who’s worth<br /> <em>calling?</em></h2>
          <p>Select the businesses you want in your CSV.</p>
          <div className="market-index" role="group" aria-label="Sample searches">
            {SAMPLES.map((item, index) => (
              <button key={item.territory} type="button" aria-pressed={index === sampleIndex}
                onClick={() => chooseSample(index)}>
                <span>{item.territory}</span>
                <small>{item.label.split(" in ")[0]}</small>
              </button>
            ))}
          </div>
          <Link className="market-link" href={realSearchHref} onClick={() => rememberDraft(realDraft)}>Open this search in dashboard <ArrowUpRight size={16} aria-hidden /></Link>
          <button className="coast-custom" type="button" onClick={() => openSearch(realDraft.keyword)}>Search another city</button>
        </div>
        <div id="discovery-globe" className="market-art">
          <OrbitalIllustration active={filtered} />
          <CityPrint key={sample.territory} city={sample.territory} />
        </div>
        <div className="paper-stage">
          <div className="market-paper" key={sample.territory}>
            <div className="paper-head">
              <div><span>Sample shortlist</span><h3>{sample.territory}</h3></div>
              <strong aria-live="polite" aria-atomic="true">{count} / {sample.records.length}<small>selected</small></strong>
            </div>
            <div className="paper-filters">
              <select aria-label="Phone availability" value={phoneFilter} onChange={e => setPhoneFilter(e.target.value as typeof phoneFilter)}>
                <option value="any">Any phone</option><option value="with">Has phone</option><option value="without">No phone</option>
              </select>
              <select aria-label="Website availability" value={websiteFilter} onChange={e => setWebsiteFilter(e.target.value as typeof websiteFilter)}>
                <option value="any">Any website</option><option value="with">Has website</option><option value="without">No website</option>
              </select>
              <button type="button" title="Reset shortlist" aria-label="Reset shortlist" onClick={() => chooseSample(sampleIndex)}><RotateCcw size={16} /></button>
            </div>
            <div className="paper-rows">
              {results.map(record => (
                <label key={record.id} data-inspected={inspected !== undefined && sample.records[inspected]?.id === record.id}>
                  <input type="checkbox" checked={selected.includes(record.id)}
                    onChange={() => setSelected(old => old.includes(record.id) ? old.filter(id => id !== record.id) : [...old, record.id])} />
                  <span>{record.name}<small>{record.phone ?? "No phone"} · {record.website ? "Website listed" : "No website"}</small></span>
                </label>
              ))}
              {!results.length && <div className="paper-empty">No matches in this sample.<button type="button" onClick={() => chooseSample(sampleIndex)}>Clear filters</button></div>}
            </div>
            <div className="paper-foot">
              <button type="button" className="sample-export" onClick={downloadCSV} disabled={!count}><ArrowDownToLine size={18} aria-hidden />{count ? "Export sample CSV" : "Select a business"}</button>
              <p role="status">{notice || "Illustrative records · No credits used"}</p>
              <button className="coast-from-list" type="button" onClick={() => openSearch(realDraft.keyword)}>Find real leads in any city</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
