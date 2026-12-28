"use client";

import { useState, type CSSProperties, type KeyboardEvent } from "react";
import { openSearch } from "./search-bridge";
import { SAMPLES } from "./sample-markets";
import { saveSampleCsv } from "./discovery-workflow";

type Market = (typeof SAMPLES)[number];
type Records = Market["records"];

function Compass({ mode = "right" }: { mode?: "right" | "down" | "left" | "up" }) {
  return <svg aria-hidden="true" className={"atlas-arrow is-" + mode} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12h17M13 5l7 7-7 7" />
  </svg>;
}

export function CityFinder({ index, active, changeCity, inspect }: {
  index: number; active: number; changeCity: (next: number) => void; inspect: (next: number) => void
}) {
  const market = SAMPLES[index];
  const lead = market.records[active];
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".coast-tab"));
    const focused = tabs.indexOf(event.target as HTMLButtonElement);
    if (focused < 0) return;
    const next = event.key === "ArrowRight" ? (focused + 1) % tabs.length
      : event.key === "ArrowLeft" ? (focused - 1 + tabs.length) % tabs.length
      : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    tabs[next].focus({ preventScroll: true });
    if (index !== next) changeCity(next);
  }

  return <section id="explore" className="atlas-street" data-city={index} aria-labelledby="city-head">
    <div className="atlas-sticky">
      <div className="atlas-map">
        <canvas aria-hidden="true" />
        <div className="atlas-markers" role="group" aria-label="Sample businesses">
          {market.records.map((item, i) =>
            <button type="button" className="atlas-pin" key={i} aria-label={item.name}
              onClick={() => inspect(i)} aria-pressed={i === active}>
              <span>{item.initials}</span>
            </button>
          )}
        </div>
      </div>
      <div className="atlas-street-content">
        <div className="atlas-location">
          <div className="coast-caption">Interactive demo</div>
          <h2 id="city-head">Choose a <em>city.</em></h2>
          <div className="atlas-tuner" onKeyDown={navigate} role="group" aria-label="Choose a sample market">
            {SAMPLES.map((sample, n) => <button className="coast-tab" key={sample.territory} type="button"
              aria-pressed={index === n} onClick={() => { if (index !== n) changeCity(n); }}>{sample.territory}</button>)}
          </div>
          <p><span className="coast-swipe">Swipe the map to switch samples.</span><span className="coast-click">These are examples.</span> Search any city in your dashboard.</p>
        </div>
        <div className="atlas-spot">
          <div key={lead.id} className="atlas-identity" aria-live="polite">
            <span className="atlas-monogram" aria-hidden="true">{lead.initials}</span>
            <div>
              <small>{lead.category}</small>
              <h3>{lead.name}</h3>
              <p>{lead.phone ?? "No phone listed"} · {lead.website ? "Website listed" : "No website"}</p>
            </div>
          </div>
          <div className="coast-actions">
            <a href="#hero-demo">Review {market.records.length} leads <Compass mode="down" /></a>
            <button className="coast-solid" type="button" onClick={() => openSearch(market.label.split(" in ")[0])}>Search any city</button>
          </div>
        </div>
      </div>
    </div>
  </section>;
}

export function Dispatch({ market, records }: { market: Market; records: Records }) {
  const [sent, setSent] = useState<string | null>(null);
  const batch = market.territory + ":" + records.map(record => record.id).join(",");
  const n = records.length;
  const filename = market.territory.toLowerCase() + "-sample.csv";
  return <section className="atlas-dispatch" aria-labelledby="pack-heading" id="export">
    <div className="atlas-sticky">
      <div className="atlas-package" aria-hidden="true">
        <div className="atlas-stack">
          <div className="atlas-back"><span>.CSV</span></div>
          {records.map((item, i) => {
            const offset = i - (n - 1) / 2;
            return <div className="atlas-sheet" key={item.id} style={{
              "--direction": offset,
              "--level": n - i,
            } as CSSProperties}>
              <div className="atlas-paper-id">
                <b>{item.initials}</b>
                <div><strong>{item.name}</strong><small>{item.category} · {item.city}</small></div>
              </div>
              <p>{item.phone ?? "No phone listed"}</p>
              <p>{item.website ? "Website listed" : "No website"}</p>
            </div>
          })}
          <div className="atlas-front">
            <svg width="56" height="56" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="3">
              <circle cx="18" cy="18" r="15" strokeDasharray="72 24" />
              <circle cx="18" cy="18" r="9" strokeDasharray="43 15" />
              <path d="M17 19 31 5m-8 0h8v8" />
            </svg>
            <b>{market.territory}</b>
            <div><span>{n} {n === 1 ? "record" : "records"}</span><i /></div>
          </div>
        </div>
      </div>
      <div className="atlas-download">
        <h2 id="pack-heading">{n ? <>Take your <br /><em>list with you.</em></> : <>Make it <br /><em>your list.</em></>}</h2>
        <p>{n ? <>Your {market.territory} sample has {n} {n === 1 ? "business" : "businesses"}. Download the CSV to open it in your spreadsheet or CRM.</> :
          "Select a business in the sample shortlist to put it in this folder."}</p>
        {n > 0 && <button type="button" onClick={() => { saveSampleCsv(records, filename); setSent(batch) }}>
          Download sample CSV <Compass mode="down" />
        </button>}
        <a href="#hero-demo">{n ? "Edit shortlist" : "Choose businesses"} <Compass mode="up" /></a>
        <button type="button" className="coast-real" onClick={() => openSearch(market.label.split(" in ")[0])}>Find real leads in your city</button>
        <small role="status">{sent === batch ? filename + " prepared." : ""}</small>
      </div>
    </div>
  </section>;
}

export function Echoes() {
  return <div className="atlas-echo" aria-hidden="true">
    {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ "--step": i } as CSSProperties} />)}
  </div>;
}

export function Signature() {
  return <div className="atlas-signature" aria-hidden="true">
    {"LeadGen".split("").map((letter, i) => <span key={i} style={{ "--step": i } as CSSProperties}>{letter}</span>)}
  </div>;
}

