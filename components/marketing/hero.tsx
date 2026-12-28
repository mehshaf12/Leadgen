"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Fingerprint,
  FileSpreadsheet,
  Check,
  MapPin,
  Phone,
} from "lucide-react";
import { mountGlobe } from "./folio/globe";
import { SAMPLES } from "./sample-markets";
import { rememberDraft } from "./search-bridge";

function GlobeHint({ mobile = false }: { mobile?: boolean }) {
  return (
    <div className="globe-hint" aria-hidden="true">
      <svg viewBox="0 0 68 46" fill="none" stroke="currentColor"
        strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path pathLength="1" d="M61 41C64 19 43 5 7 9" />
        <path pathLength="1" d="M17 2Q12 5 6 9Q11 12 16 17" />
      </svg>
      {mobile ? "Swipe to explore" : "Drag to explore"}
    </div>
  );
}

function IntroLinks({
  authenticated,
  mobile = false,
}: {
  authenticated: boolean;
  mobile?: boolean;
}) {
  const tour = (
    <button
      type="button"
      className="tour-trigger"
      id={mobile ? "phone-hint" : "hint"}
      aria-controls="walk"
    >
      <span className="tour-imprint">
        <Fingerprint aria-hidden />
      </span>
      {mobile ? "Touch & hold for a tour" : "Hold for a quick tour"}
    </button>
  );

  return (
    <>
      <div className="hero-links">
        <Link href={authenticated ? "/dashboard" : "/register"}>
          Find businesses
          <ArrowUpRight aria-hidden />
        </Link>
        {mobile ? <a href="#explore">See how it works</a> : tour}
      </div>
      {mobile && tour}
    </>
  );
}

function Walkthrough() {
  const { territory, records } = SAMPLES[0];
  const contacts = records.filter((row) => row.phone);
  const lead = contacts[0];
  return (
    <div hidden id="walk" aria-live="polite">
      <canvas id="street-film" aria-hidden="true" />
      <div className="dusk" />
      <div className="scene-object" aria-hidden="true">
        <div className="atlas-name">
          <MapPin />
          {territory}
        </div>
        <div className="matches">
          <Phone />
          {contacts.length} with phone
        </div>
        <div className="record">
          <strong>{lead.name}</strong>
          <span>
            <Phone />
            {lead.phone}
          </span>
          <span>
            <Check />
            {lead.website ? "Website not listed" : "No website"}
          </span>
        </div>
        <div className="letter">
          <strong>To {lead.name}</strong>
          <div>Hi! I can build your clinic a website with online booking. Want a preview?</div>
        </div>
        <div className="csv">
          <FileSpreadsheet />
          <div>
            <strong>{territory} dentists.csv</strong>
            {contacts.map((row) => (
              <span key={row.id}>{row.name}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="tour-copy">
        <div className="meter">
          <b />
          <div className="reel" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="chapter" aria-atomic="true">
          <h2 />
          <p />
        </div>
        <small>Release to return</small>
      </div>
    </div>
  );
}

export default function Hero({
  isAuthenticated = false,
}: {
  isAuthenticated?: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (root.current) return mountGlobe(root.current);
  }, []);

  return (
    <section
      ref={root}
      id="folio-hero"
      aria-label="LeadGen product introduction"
    >
      <div id="space" aria-hidden="true" />
      <div
        id="planet"
        role="group"
        aria-label="Explore example searches on the globe"
      >
        <canvas id="routes" aria-hidden="true" />
        <button
          type="button"
          id="spin"
          aria-label="Rotate globe. Arrow keys change city. Enter opens the search."
        />
        <a
          id="pin"
          href="/dashboard?location=Lahore&keyword=Dentists"
          aria-label="Find dentists in Lahore"
          onClick={(event) => {
            const query = new URLSearchParams(event.currentTarget.search);
            if (
              !event.metaKey &&
              !event.ctrlKey &&
              !event.shiftKey &&
              !event.altKey
            ) {
              rememberDraft({
                location: query.get("location") ?? "",
                keyword: query.get("keyword") ?? "",
              });
            }
          }}
        >
          <span className="city">
            <span id="city-name">Lahore</span>
            <ArrowUpRight aria-hidden />
          </span>
          <span id="category">Dentists</span>
        </a>
      </div>
      <GlobeHint />
      <div className="folio">
        <h1>
          <span>Find</span>
          <span>businesses</span>
          <span>worth calling.</span>
        </h1>
        <div className="prose">
          <p>
            Search by city and business type, check phone numbers and export
            your shortlist.
            {!isAuthenticated && " Your first 50 leads are free."}
          </p>
          <IntroLinks authenticated={isAuthenticated} />
        </div>
      </div>
      <div className="phone-intro">
        <h1>
          Skip the directory <br />
          hunting.
          <span>
            Jump straight to <br />
            the pitch.
          </span>
        </h1>
        <p>
          Find businesses by category and city, review contact details and
          export your shortlist.
          {!isAuthenticated && " New accounts include 50 free leads in total."}
        </p>
        <IntroLinks authenticated={isAuthenticated} mobile />
        <GlobeHint mobile />
      </div>
      <Walkthrough />
    </section>
  );
}
