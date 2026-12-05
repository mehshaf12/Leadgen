"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Download, Monitor, Smartphone, Wifi } from "lucide-react";
import { requestPwaInstall, usePwaInstall } from "./pwa-runtime";
import styles from "./install-guide.module.css";

type Device = "desktop" | "android" | "ios";

const devices: { id: Device; label: string; browser: string; steps: { title: string; detail: string }[] }[] = [
  { id: "desktop", label: "Desktop", browser: "Chrome · Edge · Safari on supported Macs", steps: [
    { title: "Open LeadGen in your browser", detail: "Use Chrome or Edge. On a supported Mac, Safari works too." },
    { title: "Find the install option", detail: "Click the install icon in the address bar or look for Install / Apps in the browser menu. In Safari, choose File → Add to Dock." },
    { title: "Launch from your desktop", detail: "Confirm the installation and open LeadGen from your app launcher, Start menu or Dock." },
  ] },
  { id: "android", label: "Android", browser: "Chrome for Android", steps: [
    { title: "Open this page in Chrome", detail: "If you arrived from a social media app, open the link in your regular browser." },
    { title: "Open the three-dot menu", detail: "Choose Install app or Add to Home screen, depending on your browser version." },
    { title: "Confirm and open LeadGen", detail: "Tap Install or Add. Look for the LeadGen icon on your home screen." },
  ] },
  { id: "ios", label: "iPhone / iPad", browser: "Safari for iOS and iPadOS", steps: [
    { title: "Open this page in Safari", detail: "Use Safari instead of an in-app browser." },
    { title: "Tap Share", detail: "Look for the square with an upward arrow. If it is not visible, open the More menu, then Share." },
    { title: "Add to Home Screen", detail: "Choose Add to Home Screen, enable Open as Web App if offered, then tap Add." },
  ] },
];

function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}
const subscribeDevice = () => () => {};
const serverDevice = (): Device => "desktop";

export function InstallGuide() {
  const { prompt, installed } = usePwaInstall();
  const detected = useSyncExternalStore(subscribeDevice, detectDevice, serverDevice);
  const [selected, setSelected] = useState<Device | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const device = selected ?? detected;
  const guide = devices.find(item => item.id === device)!;

  async function install() {
    if (pending || !prompt) return;
    setPending(true);
    try {
      const result = await requestPwaInstall();
      setMessage(result === "accepted" ? "Installation accepted. Find LeadGen in your app launcher or home screen." :
        result === "dismissed" ? "Installation dismissed. You can still follow the steps below." :
        "The automatic prompt is unavailable. Follow the browser steps below.");
    } finally { setPending(false); }
  }

  return (
    <main className={styles.shell}>
      <div className={styles.container}>
        <header className={styles.header}>
          <Link href="/" prefetch={false} className={styles.back}><ArrowLeft aria-hidden="true" /> Back to LeadGen</Link>
          <span className={styles.headerLabel}>LEADGEN / INSTALL</span>
        </header>
        <div className={styles.workspace}>
          <section className={styles.intro} aria-labelledby="install-title">
            <p className={styles.eyebrow}><span /> THE LEADGEN APP</p>
            <h1 id="install-title">Your workspace.<br /> <em>One tap away.</em></h1>
            <p className={styles.description}>Install LeadGen on your phone or desktop for a dedicated app window and faster access to your leads. Same account, same workspace.</p>
            <div className={styles.actions}>
              {installed ? <Link href="/" prefetch={false} className={styles.primary}><Check aria-hidden="true" /> Open LeadGen <ArrowRight aria-hidden="true" /></Link> :
                pending || prompt ? <button className={styles.primary} type="button" onClick={install} disabled={pending}><Download aria-hidden="true" /> {pending ? "Opening installer…" : "Install LeadGen"} <ArrowRight aria-hidden="true" /></button> :
                  <a className={styles.primary} href="#installation-steps"><Download aria-hidden="true" /> How to install <ArrowRight aria-hidden="true" /></a>}
              <span className={styles.actionNote}>{installed ? "App mode detected or installation confirmed." : "Free to install. No app store required."}</span>
            </div>
            {message && <p role="status" className={styles.status}>{message}</p>}
            <div className={styles.preview} aria-hidden="true">
              <div className={styles.previewTop}><span>LEADGEN</span><span>APP LAUNCHER</span></div>
              <div className={styles.previewCenter}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/pwa/icon-192.png" width={80} height={80} alt="" className={styles.icon} />
                <div><strong>LeadGen</strong><span>Find businesses. Build your pipeline.</span></div>
              </div>
              <div className={styles.previewBottom}><span><Check /> Your existing account</span><span>WEB APP</span></div>
            </div>
          </section>
          <section id="installation-steps" className={styles.guide} aria-labelledby="guide-title" tabIndex={-1}>
            <div className={styles.guideHeader}><span className={styles.guideIndex}>QUICK SETUP</span><span>3 steps</span></div>
            <h2 id="guide-title">Install on your device</h2>
            <p className={styles.guideDescription}>Choose your device to see the right instructions.</p>
            <div className={styles.deviceSwitch} role="group" aria-label="Choose a device">
              {devices.map(item => {
                const Icon = item.id === "desktop" ? Monitor : Smartphone;
                return <button key={item.id} type="button" aria-pressed={device === item.id} onClick={() => setSelected(item.id)}><Icon aria-hidden="true" />{item.label}</button>;
              })}
            </div>
            <p className={styles.browserLabel}>{guide.browser}</p>
            <ol className={styles.steps}>
              {guide.steps.map((step, index) => <li key={step.title}><span className={styles.number} aria-hidden="true">0{index + 1}</span><div><h3>{step.title}</h3><p>{step.detail}</p></div></li>)}
            </ol>
            <p className={styles.help}>Don&rsquo;t see an install option? Open LeadGen in a supported browser outside any in-app browser. You can always continue using the website normally.</p>
          </section>
        </div>
        <footer className={styles.footer}>
          <div><Wifi aria-hidden="true" /><p>Internet is required for account access, lead generation and AI search.</p></div>
          <Link href="/dashboard" prefetch={false}>Go to workspace <ArrowRight aria-hidden="true" /></Link>
        </footer>
      </div>
    </main>
  );
}
