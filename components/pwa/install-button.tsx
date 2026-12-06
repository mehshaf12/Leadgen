"use client";

import { useId, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { requestPwaInstall } from "./pwa-runtime";
import styles from "./install-button.module.css";

export function installDevice(ua: string, touches: number) {
  if (/iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touches > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}
const steps = {
  ios: ["Open LeadGen in Safari.", "Tap Share (the square with an arrow).", "Choose Add to Home Screen, enable Open as Web App if offered, then Add."],
  android: ["Open LeadGen in Chrome, outside any in-app browser.", "Open the three-dot menu.", "Choose Install app or Add to Home screen, then confirm."],
  desktop: ["Open LeadGen in Chrome or Edge.", "Look for Install app in the address bar or browser menu.", "Confirm installation. On supported Macs, Safari offers File → Add to Dock."],
};

export function InstallAppButton({ onClick }: { onClick: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const titleId = useId();
  const [pending, setPending] = useState(false);
  const [device, setDevice] = useState<keyof typeof steps>("desktop");
  const [message, setMessage] = useState("");

  async function install() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    onClick();
    try {
      // Call immediately inside the user's click; do not await anything first.
      const result = await requestPwaInstall();
      if (result === "unavailable") {
        setDevice(installDevice(navigator.userAgent, navigator.maxTouchPoints));
        const panel = dialog.current;
        if (panel && !panel.open) panel.showModal();
      } else if (result === "accepted") {
        setMessage("Installation accepted. Open LeadGen from your app launcher.");
      } else {
        setMessage("Installation dismissed.");
      }
    } finally { busy.current = false; setPending(false); }
  }

  return <>
    <button type="button" onClick={install} disabled={pending} aria-label="Install LeadGen app" title="Install LeadGen app" className={styles.button}>
      <Download aria-hidden="true" className={styles.icon} />
      <span className={styles.sheen} aria-hidden="true" />
    </button>
    <span className="sr-only" role="status">{message}</span>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className={styles.content}>
        <button type="button" className={styles.close} aria-label="Close installation instructions" onClick={() => dialog.current?.close()}><X size={20}/></button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pwa/icon-192.png" alt="" width={52} height={52} className={styles.appIcon}/>
        <p className={styles.kicker}>LEADGEN · INSTALL</p>
        <h2 id={titleId}>Make LeadGen your app.</h2>
        <p className={styles.description}>Your browser needs you to finish installation manually. No new account required.</p>
        <div className={styles.devices} role="group" aria-label="Choose your device">
          {([ ["desktop", "Desktop"], ["android", "Android"], ["ios", "iPhone / iPad"] ] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={device === id} onClick={() => setDevice(id)}>{label}</button>)}
        </div>
        <ol className={styles.steps}>{steps[device].map((step,i) => <li key={step}><span aria-hidden="true">0{i+1}</span><p>{step}</p></li>)}</ol>
        <button type="button" className={styles.done} onClick={() => dialog.current?.close()}>Done</button>
      </div>
    </dialog>
  </>;
}
