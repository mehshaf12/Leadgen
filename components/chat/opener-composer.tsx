"use client";

import { useEffect, useRef, useState } from "react";
import { channels, tones, languages, defaultBrief, type Brief, type DraftRequest, type Opener } from "@/lib/chat/opener";

type Props = {
  lead: { id: string; name: string };
  initial?: Opener;
  defaults?: Brief;
  compact?: boolean;
  onRequest?: (request: DraftRequest, name: string) => void;
  chatBusy?: boolean;
};

export function OpenerComposer({ lead, initial, defaults, compact = false, onRequest, chatBusy }: Props) {
  const [open, setOpen] = useState(Boolean(initial));
  const [custom, setCustom] = useState(!initial);
  const [brief, setBrief] = useState<Brief>(() => {
    const { channel, language, tone, offer } = initial ?? defaults ?? defaultBrief;
    return { channel, language, tone, offer };
  });
  const [draft, setDraft] = useState<Opener | undefined>(initial);
  const [prior, setPrior] = useState<Opener | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef<AbortController | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);
  useEffect(() => {
    if (!open || !busy) return;
    panel.current?.scrollIntoView({block: "nearest", behavior: "instant"});
  }, [open, busy]);

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
  }

  async function generate() {
    if (pending.current || chatBusy) return;
    const request = { ...brief, businessId: lead.id, previous: draft?.text || "" };
    if (onRequest) {
      onRequest(request, lead.name);
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setNotice("");
    const timeout = window.setTimeout(() => controller.abort(), 32_000);
    try {
      const res = await fetch("/api/chat/opener", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(request),
      });
      const data = await res.json().catch(() => null);
      if (controller.signal.aborted || pending.current !== controller) return;
      if (!res.ok || data?.draft?.businessId !== lead.id || !data.draft.text?.trim()) {
        setError(data?.error || "Couldn’t create a draft. Try again.");
        return;
      }
      setPrior(draft);
      setDraft(data.draft);
      setCustom(false);
    } catch {
      if (pending.current === controller) setError(controller.signal.aborted ? "Drafting timed out. Try again." : "Check your connection and try again.");
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) { pending.current = null; setBusy(false); }
    }
  }

  async function copy() {
    if (!draft?.text.trim()) return;
    try {
      await navigator.clipboard.writeText(draft.text.trim());
      setNotice("Copied to clipboard.");
    } catch {
      editor.current?.focus();
      editor.current?.select();
      setNotice("Text selected. Use your device’s Copy command.");
    }
  }

  const changed = draft && (draft.offer !== brief.offer.trim() || draft.channel !== brief.channel ||
    draft.tone !== brief.tone || draft.language !== brief.language);
  return <div ref={panel} className={"opener" + (compact ? " opener-inline" : "")} data-open={open}>
    <button type="button" className="opener-toggle" aria-expanded={open}
      onClick={() => { if (open) cancel(); setOpen(!open); }}>
      <svg viewBox="0 0 24 24" fill="none" width="21" height="21" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h4L20 8l-4-4L4 16v4Zm9-13 4 4M3 6h6M6 3v6m8 11h7"/>
      </svg>
      <span>Draft opener</span>
      {!compact && <small>LeadGen AI</small>}
      <span aria-hidden="true">{open ? "−" : "+"}</span>
    </button>
    {open && <div className="opener-content">
      <div className="opener-to"><span>For <strong>{lead.name}</strong></span>
        {draft && <button type="button" disabled={busy} onClick={() => setCustom(!custom)}>{custom ? "Hide options" : "Customize"}</button>}
      </div>
      {custom && <fieldset disabled={busy} className="opener-settings">
        <legend>Channel</legend>
        <div className="opener-channels">
          {channels.map(channel => <button key={channel} type="button" aria-pressed={brief.channel === channel}
            onClick={() => setBrief({ ...brief, channel })}>{channel}</button>)}
        </div>
        <div className="opener-selects">
          <label>Tone<select value={brief.tone} onChange={e => setBrief({ ...brief, tone: e.target.value as Brief["tone"] })}>
            {tones.map(tone => <option key={tone}>{tone}</option>)}
          </select></label>
          <label>Language<select value={brief.language} onChange={e => setBrief({ ...brief, language: e.target.value as Brief["language"] })}>
            {languages.map(language => <option key={language}>{language}</option>)}
          </select></label>
        </div>
        <label>Your offer <span>Optional</span>
          <input maxLength={180} value={brief.offer} placeholder="e.g. A mobile booking page"
            onChange={e => setBrief({ ...brief, offer: e.target.value })} />
        </label>
        {!draft && <p>Leave it blank for a first question based on the listing.</p>}
      </fieldset>}
      {draft && <div className="opener-letter">
        <div className="opener-meta"><strong>{draft.channel}</strong> · {draft.tone} · {draft.language}</div>
        <textarea dir="auto" ref={editor} aria-label="Edit opener" value={draft.text} maxLength={900} readOnly={busy}
          rows={draft.channel === "Email" ? 8 : 5}
          onChange={e => { setNotice(""); setDraft({ ...draft, text: e.target.value }); }} />
        <div className="opener-source">{draft.source === "ai" ? "AI draft" : "Template · AI unavailable"} · Edit before use</div>
      </div>}
      {error && <p role="alert" className="opener-error">{error}</p>}
      <div className="opener-actions">
        {busy ? <button type="button" onClick={cancel} className="opener-wait">Drafting… <span>Cancel</span></button> : <>
          {draft && <button type="button" className="opener-primary" disabled={!draft.text.trim()} onClick={copy}>Copy opener</button>}
          <button type="button" className={draft ? "opener-again" : "opener-primary"} disabled={chatBusy} onClick={generate}>
            {draft ? changed ? "Apply changes" : "Try another" : "Write opener"}
          </button>
        </>}
      </div>
      {prior && !busy && <button type="button" className="opener-undo" onClick={() => {
        setPrior(draft); setDraft(prior);
        const {channel, tone, language, offer} = prior;
        setBrief({channel, tone, language, offer}); setNotice(""); setError("");
      }}>↶ Switch to previous version</button>}
      <p role="status" className="opener-hint">{busy ? "Writing for " + lead.name + "…" : notice || (onRequest ? "Drafts stay in this chat. Nothing is sent." : "Draft only. Nothing is sent.")}</p>
    </div>}
  </div>;
}

