"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowUpRight, Check, Copy, Plus } from "lucide-react";
import styles from "./about-me.module.css";

const PROFILE = {
  fullName: "Mehshaf Kamran",
  firstName: "Mehshaf",
  email: "mehshaf13@gmail.com",
  github: "https://github.com/mehshaf12",
  linkedin: "https://linkedin.com/in/mehshaf-kamran-24679a2a0",
};

const SUPPORT = [
  {
    id: "binance",
    label: "Binance",
    network: "Binance UID - Mehshaf Kamran",
    value: "1109001725",
  },
  {
    id: "ethereum",
    label: "USDT",
    network: "Ethereum network (ERC-20)",
    value: "0xf21ebd54f568109efffc95f75f5569aa6e3bc410",
  },
];

const LEAD_REQUEST_DRAFT = `Hi ${PROFILE.firstName},

I'd like to request more leads for my LeadGen account.

Additional leads requested: 
Reason for my request: 

Thank you!`;

function Contact({ requestingLeads, requesterName }: { requestingLeads: boolean; requesterName: string }) {
  const [name, setName] = useState(requesterName);
  const [message, setMessage] = useState(requestingLeads ? LEAD_REQUEST_DRAFT : "");

  const safeName = name.trim().replace(/[\r\n]+/g, " ");
  const subject = requestingLeads
    ? "LeadGen — Request for additional leads"
    : safeName
      ? `Hi ${PROFILE.firstName}, it's ${safeName}`
      : `Hi ${PROFILE.firstName}`;
  const body = requestingLeads && safeName ? `${message}\n\nFrom: ${safeName}` : message;
  const mailto = `mailto:${PROFILE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <details id="contact" open={requestingLeads}>
      <summary>
        {requestingLeads ? "Request more leads" : "Write me a message"}
        <Plus aria-hidden size={19} />
      </summary>
      <div className={styles.editor}>
        <label>
          Your name
          <input autoComplete="name" value={name} onChange={e => setName(e.target.value)} />
        </label>
        <label>
          Message
          <textarea rows={requestingLeads ? 9 : 4} value={message} onChange={e => setMessage(e.target.value)} />
        </label>
        <a href={mailto}>Open email app <ArrowUpRight aria-hidden size={17} /></a>
      </div>
    </details>
  );
}

function CopyValue({ value, label }: { value: string; label: string }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copied");
    } catch {
      setStatus("Select the text to copy");
    }
    window.setTimeout(() => setStatus(""), 2400);
  }
  return (
    <button type="button" onClick={copy} aria-label={status || "Copy " + label} title={"Copy " + label}>
      {status === "Copied" ? <Check size={16} /> : <Copy size={16} />}
      <span role="status">{status}</span>
    </button>
  );
}

export function AboutMe({ requestingLeads = false, requesterName = "" }: { requestingLeads?: boolean; requesterName?: string } = {}) {
  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <div className={styles.portrait}>
          <Image src="/me.jpg" alt={PROFILE.fullName} fill priority sizes="(max-width: 760px) 100vw, (max-width: 1200px) 45vw, 480px" />
        </div>
        <div className={styles.intro}>
          <h1>{PROFILE.firstName} <span>Kamran</span></h1>
          <p>I study software engineering at COMSATS University Islamabad. I built LeadGen for freelancers looking for their next client.</p>
          <p>My final year project is Agora, a secondhand marketplace. I am exploring ways to flag suspicious listings using reverse image search.</p>
          <nav aria-label="Developer profiles">
            <a href={PROFILE.github}>GitHub <ArrowUpRight aria-hidden size={17} /></a>
            <a href={PROFILE.linkedin}>LinkedIn <ArrowUpRight aria-hidden size={17} /></a>
          </nav>
        </div>
        <div className={styles.contact}>
          <div className={styles.email}>
            <a href={"mailto:" + PROFILE.email}>{PROFILE.email}</a>
            <CopyValue value={PROFILE.email} label="email" />
          </div>
          <Contact key={requestingLeads ? "request" : "message"} requestingLeads={requestingLeads} requesterName={requesterName} />
          <details id="support">
            <summary>Support LeadGen <Plus aria-hidden size={19} /></summary>
            {SUPPORT.map(wallet => (
              <div key={wallet.id} className={styles.wallet}>
                <strong>{wallet.label} · {wallet.network}</strong>
                <div><code>{wallet.value}</code><CopyValue label={wallet.label} value={wallet.value} /></div>
              </div>
            ))}
            <small>Crypto transfers are irreversible. Check the network and address before sending.</small>
          </details>
        </div>
      </div>
    </main>
  );
}
