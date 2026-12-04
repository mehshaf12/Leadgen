"use client";

import { useMemo, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  Code2,
  Copy,
  ExternalLink,
  Heart,
  Layers3,
  Mail,
  MapPin,
  MousePointer2,
  RefreshCw,
  Send,
  Sparkles,
  Terminal,
  Wallet,
} from "lucide-react";

/* ========================================================================== */
/*  YOUR DETAILS: edit these values                                           */
/* ========================================================================== */

const PROFILE = {
  fullName: "Mehshaf Kamran",
  firstName: "Mehshaf",
  email: "mehshaf13@gmail.com",
  github: "https://github.com/mehshaf12",
  linkedin: "https://linkedin.com/in/mehshaf-kamran-24679a2a0",
  // Put your picture at public/me.jpg. If the file is missing, a monogram shows instead.
  photo: "/me.jpg" as string | null,
  // Moves the crop. "50% 20%" keeps faces in frame. Try "50% 0%" or "50% 40%" if needed.
  photoPosition: "50% 20%",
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

const STATUSES = [
  "Mining data at GAO TEK INC",
  "Building LeadGen",
  "Working on Agora, my final year project",
  "Open to freelance work",
];

const FACTS: [string, string][] = [
  ["Based in", "Islamabad, Pakistan"],
  ["Studying", "Software Engineering · COMSATS"],
  ["Right now", "Data Mining Intern · GAO TEK INC"],
  ["Graduating", "2027"],
];

const CERTIFICATES = [
  "Google Cloud DevOps Engineer",
  "AWS Cloud Solutions Architect",
  "IBM AI Developer",
];

const JOURNEY = [
  {
    when: "JUN 2026 — NOW",
    title: "Data Mining Intern",
    where: "GAO TEK INC · Remote, New York",
    marker: "01",
    points: [
      "Extract, clean, and analyse complex datasets to find trends.",
      "Work with a remote team to keep data pipelines tidy and trustworthy.",
    ],
  },
  {
    when: "JUL — SEP 2025",
    title: "React Developer Intern",
    where: "Rated Sol Tech · Dera Ghazi Khan",
    marker: "02",
    points: [
      "Worked on live MERN projects across the front end and back end.",
      "Connected third-party REST APIs to show real-time data.",
      "Debugged issues and tuned performance with the team.",
    ],
  },
  {
    when: "2023 — 2027",
    title: "BS Software Engineering",
    where: "COMSATS University Islamabad",
    marker: "03",
    points: [
      "Coursework includes OOP, Data Structures, DBMS, Machine Learning, and Software Design and Architecture.",
      "Learning by building projects beyond the classroom.",
    ],
  },
];

const PROJECTS = [
  {
    name: "LeadGen",
    number: "01",
    type: "PRODUCT · YOU'RE ON IT",
    blurb:
      "A B2B lead discovery and enrichment platform. Find businesses by location and niche, enrich company data, filter prospects, and export a cleaner list to work from.",
    tags: ["Next.js", "TypeScript", "Prisma", "Tailwind", "Framer Motion", "Three.js"],
    featured: true,
    accent: "violet",
  },
  {
    name: "Agora",
    number: "02",
    type: "FINAL YEAR PROJECT",
    blurb:
      "A second-hand marketplace concept with simulated escrow (SafePay) and AI-assisted scam detection, including reverse image search and chat moderation.",
    tags: ["MERN", "Firebase", "AI/ML"],
    accent: "cyan",
  },
  {
    name: "House Price Prediction",
    number: "03",
    type: "MACHINE LEARNING",
    blurb:
      "An end-to-end model comparison pipeline using Zameen.com data for Islamabad, evaluating six regression models.",
    tags: ["Python", "Scikit-learn", "Google Colab"],
    accent: "violet",
  },
  {
    name: "AI Dataset Management System",
    number: "04",
    type: "FULL-STACK WEB APP",
    blurb:
      "A dataset hub to upload, organise, search, and download AI/ML datasets, with authentication and a role-based admin panel.",
    tags: ["Flask", "MySQL", "Python", "Bootstrap"],
    accent: "cyan",
  },
  {
    name: "Real-Time News App",
    number: "05",
    type: "API PROJECT",
    blurb:
      "A news aggregator that fetches global headlines and organises them by topic for quick scanning.",
    tags: ["React", "REST APIs"],
    accent: "violet",
  },
];

const ALL_TAGS = Array.from(new Set(PROJECTS.flatMap((project) => project.tags)));
const TICKER = [
  "NEXT.JS",
  "TYPESCRIPT",
  "REACT",
  "NODE.JS",
  "PYTHON",
  "PRISMA",
  "MACHINE LEARNING",
  "THREE.JS",
];

/* ========================================================================== */
/*  Small building blocks                                                     */
/* ========================================================================== */

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-cyan";
const BTN_PRIMARY = `group inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-black transition duration-300 hover:-translate-y-0.5 hover:bg-white/90 ${FOCUS}`;
const BTN_GHOST = `group inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3.5 text-sm font-medium text-white/80 transition duration-300 hover:-translate-y-0.5 hover:bg-white/[0.09] hover:text-white ${FOCUS}`;
const CARD = "rounded-2xl border border-border bg-card/80";

// One shared style block: CSS animations run on the compositor, so the ticker and
// the floating chips cost almost nothing, and they stop for reduced-motion users.
const PAGE_CSS = `
@keyframes about-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@keyframes about-float-a { 0%,100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-7px) rotate(2deg); } }
@keyframes about-float-b { 0%,100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(6px) rotate(-2deg); } }
.about-marquee { animation: about-marquee 34s linear infinite; }
.about-float-a { animation: about-float-a 6s ease-in-out infinite; }
.about-float-b { animation: about-float-b 5s ease-in-out 0.6s infinite; }
@media (prefers-reduced-motion: reduce) {
  .about-marquee, .about-float-a, .about-float-b { animation: none; }
}

/* About page only: eliminate forced heights and excess vertical space on phones.
   Keep the existing desktop layout, typography, animation and content unchanged. */
@media (max-width: 767px) {
  .about-compact-page .about-hero {
    min-height: 0; gap: 16px; padding: 92px 16px 22px;
    grid-template-columns: minmax(0,1fr); align-items: start;
  }
  .about-compact-page .about-hero-kicker { margin-bottom: 12px; padding: 5px 9px; font-size: 10px; letter-spacing: .1em; }
  .about-compact-page .about-hero h1 { font-size: clamp(38px, 10.8vw, 62px); line-height: .98; overflow-wrap: anywhere; }
  .about-compact-page .about-hero-copy { margin-top: 12px; font-size: 14px; line-height: 1.55; }
  .about-compact-page .about-hero-actions { margin-top: 14px; gap: 6px; }
  .about-compact-page .about-hero-actions a { padding: 8px 10px; font-size: 12px; gap: 5px; min-height: 44px; }
  .about-compact-page .about-hero-actions svg { width: 14px; height: 14px; flex-shrink: 0; }
  .about-compact-page .about-hero-meta { margin-top: 13px; column-gap: 12px; row-gap: 5px; font-size: 11px; }
  .about-compact-page .about-hero-meta > span { gap: 5px; }
  .about-compact-page .about-hero-footer { display: none; }
  .about-compact-page .about-id { max-width: 100%; }
  .about-compact-page .about-id-halo { inset: -5px; border-radius: 18px; }
  .about-compact-page .about-id-card { display: grid; grid-template-columns: 84px minmax(0,1fr); gap: 8px 10px; padding: 11px; border-radius: 16px; }
  .about-compact-page .about-id-label { grid-column: 1/-1; padding: 0; font-size: 9px; letter-spacing: .12em; }
  .about-compact-page .about-id-photo { width: 100%; height: auto; min-height: 0; aspect-ratio: 4/5; border-radius: 9px; align-self: start; }
  .about-compact-page .about-id-photo .font-display { font-size: 48px; }
  .about-compact-page .about-id-location, .about-compact-page .about-float-a, .about-compact-page .about-float-b { display: none; }
  .about-compact-page .about-id-info { min-width: 0; padding: 0; }
  .about-compact-page .about-id-info > div:first-child { gap: 4px; }
  .about-compact-page .about-id-info > div:first-child > div { min-width: 0; }
  .about-compact-page .about-id-info .font-display { font-size: 23px; line-height: 1.05; overflow-wrap: anywhere; }
  .about-compact-page .about-id-info > div:first-child p + p { margin-top: 4px; font-size: 11px; line-height: 1.4; }
  .about-compact-page .about-id-info > div:first-child > span { margin: 0; padding: 3px 5px; font-size: 10px; }
  .about-compact-page .about-id-status { margin-top: 8px; padding-top: 7px; gap: 5px; }
  .about-compact-page .about-id-status p { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; font-size: 11px; line-height: 1.35; }
  .about-compact-page .about-id-status p:first-child { font-size: 9px; }
  .about-compact-page .about-id-status button { width: 36px; height: 44px; border-radius: 9px; }
  .about-compact-page .about-ticker { padding-block: 9px; }
  .about-compact-page .about-marquee > * { padding-right: 20px; gap: 8px; font-size: 10px; }
  .about-compact-page .about-section { padding: 28px 16px; scroll-margin-top: 78px; }
  .about-compact-page .about-section-heading { margin-bottom: 14px; padding-bottom: 12px; gap: 8px; }
  .about-compact-page .about-eyebrow { margin-bottom: 9px; gap: 7px; font-size: 10px; }
  .about-compact-page .about-eyebrow > span:nth-child(2) { width: 19px; }
  .about-compact-page .about-section-heading h2 { font-size: clamp(30px, 8.4vw, 45px); line-height: 1.02; }
  .about-compact-page .about-section-heading p { line-height: 1.5; font-size: 13px; }
  .about-compact-page .about-story-grid, .about-compact-page .about-contact-grid, .about-compact-page .about-journey-grid { gap: 10px; }
  .about-compact-page .about-story-card, .about-compact-page .about-contact-card, .about-compact-page .about-contact-form, .about-compact-page .about-support-card { padding: 14px; border-radius: 14px; }
  .about-compact-page .about-story-card > span { margin-bottom: 10px; width: 34px; height: 34px; }
  .about-compact-page .about-story-card h3, .about-compact-page .about-journey-grid .font-display, .about-compact-page .about-contact-card .font-display, .about-compact-page .about-support h2 { font-size: 25px; line-height: 1.08; }
  .about-compact-page .about-story-card h3 + div { margin-top: 10px; font-size: 13px; line-height: 1.55; }
  .about-compact-page .about-story-card h3 + div > p + p { margin-top: 8px; }
  .about-compact-page .about-story-card > div:last-child { margin-top: 12px; gap: 5px; }
  .about-compact-page .about-tag { padding: 3px 7px; font-size: 10px; max-width: 100%; }
  .about-compact-page .about-fact-grid { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 7px; }
  .about-compact-page .about-fact { padding: 10px; gap: 4px; border-radius: 12px; }
  .about-compact-page .about-fact > div { min-width: 0; }
  .about-compact-page .about-fact p:first-child { margin-bottom: 5px; font-size: 10px; letter-spacing: .09em; }
  .about-compact-page .about-fact p:last-child { font-size: 12px; line-height: 1.4; overflow-wrap: anywhere; }
  .about-compact-page .about-fact > span { font-size: 10px; }
  .about-compact-page .about-mindset-wrap { grid-column: 1/-1; }
  .about-compact-page .about-mindset { padding: 11px; border-radius: 12px; }
  .about-compact-page .about-mindset > p { margin-top: 6px; font-size: 23px; }
  .about-compact-page .about-mindset br { display: none; }
  .about-compact-page .about-journey-grid > div:first-child p + p { margin-top: 5px; font-size: 13px; line-height: 1.5; }
  .about-compact-page .about-journey-list { gap: 7px; }
  .about-compact-page .about-journey-button { padding: 11px; gap: 9px; }
  .about-compact-page .about-journey-button > span:first-child { width: 33px; height: 33px; }
  .about-compact-page .about-journey-button .font-display { font-size: 21px; line-height: 1.12; }
  .about-compact-page .about-journey-button .truncate { white-space: normal; overflow: visible; text-overflow: clip; font-size: 11px; }
  .about-compact-page .about-journey-points { padding: 10px 12px; gap: 7px; font-size: 13px; line-height: 1.5; }
  .about-compact-page .about-project-filter { margin-bottom: 10px; padding: 10px; gap: 8px; border-radius: 12px; }
  .about-compact-page .about-filter-tags { gap: 5px; }
  .about-compact-page .about-filter-tags button { padding: 4px 8px; min-height: 32px; font-size: 11px; }
  .about-compact-page .about-project-grid { gap: 9px; grid-template-columns: minmax(0,1fr); }
  .about-compact-page .about-project-card { padding: 12px; min-height: 0; }
  .about-compact-page .about-project-card > div:first-child { gap: 6px; }
  .about-compact-page .about-project-card > div:first-child > div { gap: 6px; min-width: 0; flex-wrap: wrap; }
  .about-compact-page .about-project-card h3 { font-size: clamp(24px, 6.5vw, 32px); line-height: 1.08; overflow-wrap: anywhere; }
  .about-compact-page .about-project-content { margin-top: 11px; gap: 10px; min-width: 0; }
  .about-compact-page .about-project-content p { margin-top: 7px; font-size: 13px; line-height: 1.5; }
  .about-compact-page .about-project-tags { margin-top: 10px; padding-top: 9px; gap: 5px; }
  .about-compact-page .about-project-preview { padding: 9px; display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; }
  .about-compact-page .about-project-preview > div:first-child { grid-column: 1/-1; margin-bottom: 0; gap: 5px; }
  .about-compact-page .about-project-preview > div:nth-child(2), .about-compact-page .about-project-preview > div:nth-child(3), .about-compact-page .about-project-preview > div:nth-child(4) { margin: 0; padding: 0; border: 0; min-width: 0; }
  .about-compact-page .about-project-preview > div:nth-child(3) > div, .about-compact-page .about-project-preview > div:nth-child(4) > div { gap: 4px; }
  .about-compact-page .about-project-preview > div:nth-child(2) { gap: 4px; }
  .about-compact-page .about-project-preview .size-8, .about-compact-page .about-project-preview .size-9 { width: 24px; height: 24px; flex-shrink: 0; }
  .about-compact-page .about-project-preview > div:last-child { grid-column: 1/-1; margin-top: 0; gap: 5px; }
  .about-compact-page .about-project-preview > div:last-child > span { padding: 3px 6px; }
  .about-compact-page .about-contact-card .size-12 { width: 34px; height: 34px; margin-bottom: 10px; }
  .about-compact-page .about-contact-card p { line-height: 1.5; }
  .about-compact-page .about-contact-card p + p { margin-top: 7px; font-size: 13px; }
  .about-compact-page .about-contact-card > div:last-child { margin-top: 12px; }
  .about-compact-page .about-contact-card > div:last-child > div:last-child { margin-top: 8px; gap: 6px; }
  .about-compact-page .about-contact-card a { padding: 9px 12px; min-height: 44px; }
  .about-compact-page .about-contact-form > div:first-child { margin-bottom: 11px; gap: 6px; }
  .about-compact-page .about-contact-form > div:last-child { gap: 11px; }
  .about-compact-page .about-contact-form input, .about-compact-page .about-contact-form textarea { padding: 10px 12px; font-size: 16px; min-width: 0; }
  .about-compact-page .about-contact-form textarea { height: 96px; min-height: 76px; }
  .about-compact-page .about-contact-form a { padding: 11px 12px; min-height: 44px; }
  .about-compact-page .about-support { padding: 0 16px 22px; scroll-margin-top: 78px; }
  .about-compact-page .about-support-card > div:nth-child(2) { flex-direction: column; align-items: stretch; gap: 11px; }
  .about-compact-page .about-support-card p { font-size: 13px; line-height: 1.5; margin-top: 6px; }
  .about-compact-page .about-support-card button { min-height: 44px; }
  .about-compact-page #support-options > div { padding-top: 12px; gap: 8px; }
  .about-compact-page #support-options > div > div { padding: 11px; }
  .about-compact-page .about-footer { padding: 6px 16px 18px; }
  .about-compact-page .about-footer > div { padding-top: 12px; gap: 10px; }
  .about-compact-page .about-footer a { gap: 7px; }
  .about-compact-page .about-footer > div > div { gap: 12px; }
}
@media (max-width: 350px) {
  .about-compact-page .about-id-card { grid-template-columns: 68px minmax(0,1fr); }
  .about-compact-page .about-id-info .font-display { font-size: 21px; }
  .about-compact-page .about-project-preview > div:first-child span { font-size: 9px; letter-spacing: .07em; }
}
`;

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: reduce ? 0 : 0.65, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Eyebrow({ children, index }: { children: ReactNode; index?: string }) {
  return (
    <div className="about-eyebrow mb-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
      {index && <span className="font-mono text-accent-cyan">{index}</span>}
      <span className="h-px w-7 bg-accent-cyan/70" />
      <span>{children}</span>
    </div>
  );
}

function Section({
  id,
  index,
  kicker,
  title,
  note,
  children,
}: {
  id: string;
  index: string;
  kicker: string;
  title: ReactNode;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="about-section relative mx-auto max-w-7xl scroll-mt-28 px-5 py-20 sm:px-8 sm:py-28 lg:px-12"
    >
      <Reveal>
        <div className="about-section-heading mb-10 grid gap-5 border-b border-border pb-8 md:grid-cols-[1fr_0.55fr] md:items-end md:gap-12">
          <div>
            <Eyebrow index={index}>{kicker}</Eyebrow>
            <h2 className="max-w-3xl text-balance font-display text-5xl leading-[1.02] text-foreground sm:text-6xl md:text-7xl">
              {title}
            </h2>
          </div>
          {note && (
            <p className="max-w-md text-sm leading-7 text-muted-foreground md:justify-self-end">
              {note}
            </p>
          )}
        </div>
      </Reveal>
      {children}
    </section>
  );
}

function Tag({ children, active = false }: { children: ReactNode; active?: boolean }) {
  return (
    <span
      className={`about-tag inline-flex items-center rounded-full border px-3 py-1.5 text-[11px] transition-colors duration-200 ${
        active
          ? "border-accent-violet/60 bg-accent-violet/20 text-foreground"
          : "border-border text-muted-foreground"
      }`}
    >
      {children}
    </span>
  );
}

function Backdrop() {
  // Scroll progress bar. useScroll drives it without re-rendering React on every scroll event.
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.3 });

  return (
    <>
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] origin-left"
        style={{ scaleX, background: "var(--gradient-signature)" }}
      />
      {/* Static layers only: no blur filters, nothing repainting while you scroll. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-[0.5]"
          style={{
            backgroundImage:
              "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
            backgroundSize: "72px 72px",
            maskImage: "linear-gradient(to bottom, black, transparent 80%)",
            WebkitMaskImage: "linear-gradient(to bottom, black, transparent 80%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(45% 38% at 10% 8%, color-mix(in oklch, var(--accent-violet) 18%, transparent), transparent), radial-gradient(40% 36% at 92% 42%, color-mix(in oklch, var(--accent-cyan) 12%, transparent), transparent), radial-gradient(40% 34% at 40% 100%, color-mix(in oklch, var(--accent-violet) 10%, transparent), transparent)",
          }}
        />
      </div>
    </>
  );
}

/* ========================================================================== */
/*  Hero + interactive identity card                                          */
/* ========================================================================== */

function IdBadge() {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [8, -8]), { stiffness: 180, damping: 22 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-10, 10]), { stiffness: 180, damping: 22 });
  const gx = useTransform(mx, [-0.5, 0.5], [0, 100]);
  const gy = useTransform(my, [-0.5, 0.5], [0, 100]);
  const glare = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255,255,255,0.17), transparent 48%)`;
  const glareOpacity = useSpring(0, { stiffness: 120, damping: 20 });
  const [status, setStatus] = useState(0);
  const [photoOk, setPhotoOk] = useState(true);
  const showPhoto = Boolean(PROFILE.photo) && photoOk;

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reduce || event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    mx.set((event.clientX - rect.left) / rect.width - 0.5);
    my.set((event.clientY - rect.top) / rect.height - 0.5);
    glareOpacity.set(1);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
    glareOpacity.set(0);

  };

  return (
    <div className="about-id relative mx-auto w-full max-w-[23rem]" style={{ perspective: 1200 }}>
      <div
        aria-hidden
        className="about-id-halo absolute -inset-5 rounded-[2.5rem]"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in oklch, var(--accent-violet) 22%, transparent), transparent 55%, color-mix(in oklch, var(--accent-cyan) 16%, transparent))",
        }}
      />
      <motion.div
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={reduce ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="about-id-card relative overflow-hidden rounded-3xl border border-white/15 bg-card p-4 shadow-[0_40px_100px_-45px_rgba(0,0,0,0.95)]"
      >
        <motion.div
          aria-hidden
          style={{ background: glare, opacity: glareOpacity }}
          className="pointer-events-none absolute inset-0 z-20"
        />

        <div className="about-id-label flex items-center justify-between px-2 pb-4 text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          <span>Independent builder</span>
          <span className="font-mono">ID / 001</span>
        </div>

        {/* Photo */}
        <div className="about-id-photo relative aspect-[4/4.3] overflow-hidden rounded-xl border border-border bg-muted">
          {showPhoto ? (
            <>
              <Image
                src={PROFILE.photo as string}
                alt={`Portrait of ${PROFILE.fullName}`}
                fill
                priority
                sizes="(max-width: 767px) 92px, (min-width: 1024px) 368px, 90vw"
                className="object-cover"
                style={{ objectPosition: PROFILE.photoPosition }}
                onError={() => setPhotoOk(false)}
              />
              <div
                aria-hidden
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, color-mix(in oklch, var(--background) 80%, transparent), transparent 42%)",
                }}
              />
            </>
          ) : (
            <>
              <div
                aria-hidden
                className="absolute inset-0 opacity-60"
                style={{
                  background:
                    "radial-gradient(circle at 50% 30%, color-mix(in oklch, var(--accent-cyan) 30%, transparent), transparent 40%), linear-gradient(145deg, color-mix(in oklch, var(--accent-violet) 30%, transparent), transparent 55%)",
                }}
              />
              <div className="relative z-10 flex h-full items-center justify-center">
                <span className="font-display text-[9rem] leading-none text-foreground">
                  M<span className="text-accent-cyan">.</span>
                </span>
              </div>
            </>
          )}

          <div className="about-id-location absolute bottom-3 left-3 right-3 z-10 flex items-end justify-between rounded-xl border border-border bg-background/75 px-3 py-2.5">
            <span className="text-[10px] leading-4 text-muted-foreground">
              PAKISTAN
              <br />
              <b className="font-medium text-foreground">ISLAMABAD · PK</b>
            </span>
            <span className="flex items-center gap-1.5 text-[10px] text-accent-cyan">
              <span className="size-1.5 animate-pulse rounded-full bg-accent-cyan" /> ONLINE-ish
            </span>
          </div>
        </div>

        <div className="about-id-info px-2 pb-1 pt-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-display text-4xl leading-none text-foreground">{PROFILE.fullName}</p>
              <p className="mt-2 text-xs text-muted-foreground">Software Engineering · COMSATS</p>
            </div>
            <span className="mt-1 rounded-lg border border-accent-cyan/25 bg-accent-cyan/10 px-2 py-1 font-mono text-[10px] text-accent-cyan">
              2027
            </span>
          </div>

          <div className="about-id-status mt-5 flex items-center justify-between gap-4 border-t border-border pt-4">
            <div className="min-w-0">
              <p className="mb-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Currently
              </p>
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={status}
                  initial={{ opacity: 0, y: 7 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -7 }}
                  transition={{ duration: 0.2 }}
                  className="truncate text-xs text-foreground/85"
                >
                  {STATUSES[status]}
                </motion.p>
              </AnimatePresence>
            </div>
            <button
              type="button"
              onClick={() => setStatus((value) => (value + 1) % STATUSES.length)}
              aria-label="Show another status"
              className={`flex size-9 shrink-0 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:rotate-45 hover:border-accent-violet/50 hover:text-foreground ${FOCUS}`}
            >
              <RefreshCw className="size-4" />
            </button>
          </div>
        </div>
      </motion.div>

      <div className="about-float-a absolute -right-3 top-10 hidden items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 shadow-xl sm:flex">
        <span className="flex size-7 items-center justify-center rounded-lg bg-accent-violet/15 text-accent-violet">
          <Terminal className="size-3.5" />
        </span>
        <span className="text-[11px] text-foreground/80">
          make it work :(<span className="text-accent-cyan"></span>
        </span>
      </div>
      <div className="about-float-b absolute -bottom-4 -left-4 hidden items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 shadow-xl sm:flex">
        <span className="size-2 rounded-full bg-success shadow-[0_0_14px_var(--success)]" />
        <span className="text-[11px] text-foreground/80">I've got an idea</span>
      </div>
    </div>
  );
}

function Hero() {
  const reduce = useReducedMotion();
  return (
    <section className="about-hero relative mx-auto grid min-h-[92svh] max-w-7xl items-center gap-16 px-5 pb-28 pt-32 sm:px-8 sm:pt-36 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10 lg:px-12">
      <div className="relative z-10">
        <Reveal>
          <div className="about-hero-kicker mb-8 inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3.5 py-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-cyan opacity-50" />
              <span className="relative inline-flex size-2 rounded-full bg-accent-cyan" />
            </span>
            Software engineer <span className="text-foreground/25">/</span> Islamabad, PK
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <h1 className="max-w-4xl font-display text-[clamp(4.5rem,11vw,9.5rem)] leading-[0.92] text-foreground">
            Hi, I&apos;m
            <br />
            <span className="text-gradient relative inline-block pb-2">
              {PROFILE.firstName}.
              <motion.span
                aria-hidden
                className="absolute bottom-0 left-1 h-[3px] rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, var(--accent-cyan), var(--accent-violet), transparent)",
                }}
                initial={{ width: 0 }}
                animate={{ width: "72%" }}
                transition={{ duration: reduce ? 0 : 1.1, delay: 0.5 }}
              />
            </span>
          </h1>
        </Reveal>

        <Reveal delay={0.12}>
          <p className="about-hero-copy mt-8 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg sm:leading-9">
            I build full-stack web apps, explore data, and turn rough ideas into things people can
            actually use. Less tutorial collecting. More shipping, breaking, learning, and shipping
            again.
          </p>
        </Reveal>

        <Reveal delay={0.18}>
          <div className="about-hero-actions mt-9 flex flex-wrap gap-3">
            <a href="#projects" className={BTN_PRIMARY}>
              Explore my work
              <ArrowDown className="size-4 transition-transform group-hover:translate-y-1" />
            </a>
            <a href="#contact" className={BTN_GHOST}>
              Get in touch
              <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
            <a href="#support" className={BTN_GHOST}>
              Support
              <Heart className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </div>
        </Reveal>

        <Reveal delay={0.24}>
          <div className="about-hero-meta mt-12 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <MapPin className="size-3.5 text-accent-cyan" /> Islamabad, Pakistan
            </span>
            <span className="flex items-center gap-2">
              <BriefcaseBusiness className="size-3.5 text-accent-cyan" /> Data Mining Intern
            </span>
            <span className="flex items-center gap-2">
              <MousePointer2 className="size-3.5 text-accent-cyan" /> Curious by default
            </span>
          </div>
        </Reveal>
      </div>

      <Reveal delay={0.12} className="relative z-10 lg:justify-self-end">
        <IdBadge />
      </Reveal>

      <div
        aria-hidden
        className="about-hero-footer pointer-events-none absolute bottom-8 left-5 right-5 flex items-center justify-between border-t border-border pt-4 text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60 sm:left-8 sm:right-8 lg:left-12 lg:right-12"
      >
        <span>Scroll to explore</span>
        <span className="flex items-center gap-2">
          A work in progress <span className="block h-px w-8 bg-border" /> 2026
        </span>
      </div>
    </section>
  );
}

function TechTicker() {
  return (
    <div className="about-ticker relative z-10 overflow-hidden border-y border-border bg-card/40 py-5">
      {/* Two identical copies with equal padding: moving by exactly -50% loops with no jump. */}
      <div className="about-marquee flex w-max">
        {[...TICKER, ...TICKER].map((tech, index) => (
          <span
            key={`${tech}-${index}`}
            className="flex items-center gap-4 pr-10 font-mono text-[11px] tracking-[0.2em] text-muted-foreground sm:pr-14"
          >
            <span className="size-1.5 rounded-full bg-accent-cyan/70" />
            {tech}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ========================================================================== */
/*  About                                                                      */
/* ========================================================================== */

function Story() {
  return (
    <Section
      id="about"
      index="01"
      kicker="A little context"
      title={
        <>
          Curious mind.
          <br />
          <span className="text-foreground/40">Builder hands.</span>
        </>
      }
      note="I’m a software engineering student who learns best by building things that are a little beyond my current skill level."
    >
      <div className="about-story-grid grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Reveal className={`${CARD} about-story-card relative overflow-hidden p-6 sm:p-9`}>
          <div aria-hidden className="absolute -right-16 -top-16 size-56 rounded-full border border-border" />
          <div aria-hidden className="absolute -right-7 -top-7 size-36 rounded-full border border-border" />
          <span className="mb-7 inline-flex size-11 items-center justify-center rounded-xl border border-accent-cyan/25 bg-accent-cyan/10 text-accent-cyan">
            <Code2 className="size-5" />
          </span>
          <h3 className="max-w-lg font-display text-4xl leading-[1.05] text-foreground sm:text-5xl">
            I like the messy middle between an idea and a working product.
          </h3>
          <div className="mt-7 space-y-4 text-sm leading-7 text-muted-foreground">
            <p>
              I’m studying Software Engineering at COMSATS University Islamabad, graduating in 2027.
              Most of my time goes into full-stack web development with the MERN stack and Next.js,
              with machine learning and data mining on the side.
            </p>
            <p>
              Since June 2026, I’ve been a remote data mining intern at GAO TEK INC. Before that, I
              spent summer 2025 as a React developer intern at Rated Sol Tech, working on live MERN
              projects.
            </p>
            <p>
              Outside class, I take freelance work in document formatting, design, and video editing.
              I’m interested in products where engineering, usability, and a real-world problem meet.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            {CERTIFICATES.map((certificate) => (
              <Tag key={certificate}>{certificate}</Tag>
            ))}
          </div>
        </Reveal>

        <div className="about-fact-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {FACTS.map(([label, value], index) => (
            <Reveal key={label} delay={index * 0.05}>
              <motion.div
                whileHover={{ x: 4 }}
                className="about-fact group flex h-full items-start justify-between gap-5 rounded-2xl border border-border bg-card/60 p-5 transition-colors hover:border-accent-violet/40 hover:bg-card"
              >
                <div>
                  <p className="mb-2 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                    {label}
                  </p>
                  <p className="max-w-sm text-sm leading-6 text-foreground/90">{value}</p>
                </div>
                <span className="mt-0.5 font-mono text-xs text-accent-cyan/50 transition-colors group-hover:text-accent-cyan">
                  0{index + 1}
                </span>
              </motion.div>
            </Reveal>
          ))}

          <Reveal delay={0.2} className="about-mindset-wrap">
            <div
              className="about-mindset relative overflow-hidden rounded-2xl border border-accent-violet/25 p-5"
              style={{
                background:
                  "linear-gradient(135deg, color-mix(in oklch, var(--accent-violet) 16%, transparent), color-mix(in oklch, var(--accent-cyan) 6%, transparent))",
              }}
            >
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-accent-violet/15 text-accent-violet">
                  <Layers3 className="size-4" />
                </span>
                <span className="text-xs font-medium text-foreground/85">Current mindset</span>
              </div>
              <p className="mt-4 font-display text-3xl leading-tight text-foreground">
                Learn it.
                <br />{" "}
                Build it. <span className="text-gradient">Ship it.</span>
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  Journey                                                                    */
/* ========================================================================== */

function Journey() {
  const [open, setOpen] = useState(0);
  return (
    <Section
      id="journey"
      index="02"
      kicker="The timeline"
      title={
        <>
          Still early.
          <br />
          <span className="text-foreground/40">Already building.</span>
        </>
      }
      note="Each stop has taught me something useful. The goal isn't to look finished; it's to keep getting better at the work."
    >
      <div className="about-journey-grid grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
        <Reveal className="flex flex-col justify-between">
          <div>
            <p className="max-w-sm font-display text-4xl leading-[1.05] text-foreground sm:text-5xl">
              Every project is a new level unlocked.
            </p>
            <p className="mt-4 max-w-sm text-sm leading-7 text-muted-foreground">
              Tap a milestone to open the details. No fake origin story, just the actual path so
              far.
            </p>
          </div>
          <div className="mt-9 hidden max-w-xs rounded-2xl border border-dashed border-border p-5 lg:block">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Next checkpoint
            </p>
            <div className="mt-4 flex items-center gap-2">
              <span className="size-2 rounded-full bg-accent-cyan" />
              <span className="text-sm text-foreground/85">Finish stronger products</span>
            </div>
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
              <motion.div
                initial={{ width: "0%" }}
                whileInView={{ width: "62%" }}
                viewport={{ once: true }}
                transition={{ duration: 1 }}
                className="h-full rounded-full"
                style={{ background: "var(--gradient-signature)" }}
              />
            </div>
            <p className="mt-2 text-right font-mono text-[10px] text-muted-foreground">
              IN PROGRESS
            </p>
          </div>
        </Reveal>

        <div className="about-journey-list flex flex-col gap-3">
          {JOURNEY.map((item, index) => {
            const isOpen = open === index;
            return (
              <Reveal key={item.title} delay={index * 0.06}>
                <div
                  className={`overflow-hidden rounded-2xl border transition-colors duration-300 ${
                    isOpen
                      ? "border-accent-violet/40 bg-card"
                      : "border-border bg-card/50 hover:border-accent-violet/25"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? -1 : index)}
                    aria-expanded={isOpen}
                    className={`about-journey-button flex w-full items-center gap-4 p-5 text-left sm:p-6 ${FOCUS}`}
                  >
                    <span
                      className={`flex size-11 shrink-0 items-center justify-center rounded-xl border font-mono text-xs transition-colors ${
                        isOpen
                          ? "border-accent-violet/40 bg-accent-violet/15 text-accent-violet"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {item.marker}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-medium tracking-[0.18em] text-muted-foreground">
                        {item.when}
                      </span>
                      <span className="mt-1 block font-display text-2xl text-foreground sm:text-3xl">
                        {item.title}
                      </span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {item.where}
                      </span>
                    </span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-muted-foreground transition-transform duration-300 ${
                        isOpen ? "rotate-180 text-accent-violet" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <ul className="about-journey-points flex flex-col gap-3 border-t border-border px-6 py-5 text-sm leading-6 text-muted-foreground sm:pl-[4.9rem]">
                          {item.points.map((point) => (
                            <li key={point} className="flex items-start gap-3">
                              <Check className="mt-1 size-3.5 shrink-0 text-accent-cyan" />
                              {point}
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  Projects                                                                   */
/* ========================================================================== */

const ACCENT_BG: Record<string, string> = {
  violet: "from-accent-violet/20 via-accent-violet/[0.04] to-transparent",
  cyan: "from-accent-cyan/20 via-accent-cyan/[0.04] to-transparent",
};

function Projects() {
  // Click a tag to filter. Hovering a tag only dims the other cards, so the grid
  // never jumps around under your cursor.
  const [pinned, setPinned] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const previewTag = hovered ?? pinned;
  const visibleProjects = useMemo(
    () => PROJECTS.filter((project) => !pinned || project.tags.includes(pinned)),
    [pinned],
  );

  return (
    <Section
      id="projects"
      index="03"
      kicker="Selected builds"
      title={
        <>
          Proof of work.
          <br />
          <span className="text-foreground/40">Not just ideas.</span>
        </>
      }
      note="A mix of products, coursework, and experiments. Tap a tech tag to filter the grid and see where I’ve used it."
    >
      <Reveal>
        <div className="about-project-filter mb-7 flex flex-col gap-4 rounded-2xl border border-border bg-card/60 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-accent-violet/15 text-accent-violet">
              <Layers3 className="size-4" />
            </span>
            <div>
              <p className="text-xs font-medium text-foreground">Stack explorer</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {pinned ? `Showing projects that use ${pinned}` : "Tap a technology to filter"}
              </p>
            </div>
          </div>
          <div className="about-filter-tags flex flex-wrap gap-2">
            {ALL_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={pinned === tag}
                onClick={() => setPinned(pinned === tag ? null : tag)}
                onPointerEnter={() => setHovered(tag)}
                onPointerLeave={() => setHovered(null)}
                className={`rounded-full border px-3 py-1.5 text-[11px] transition-colors ${FOCUS} ${
                  previewTag === tag
                    ? "border-accent-violet/60 bg-accent-violet/20 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
          {pinned && (
            <button
              type="button"
              onClick={() => {
                setPinned(null);
                setHovered(null);
              }}
              className="self-start text-[11px] text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground lg:self-auto"
            >
              Clear filter
            </button>
          )}
        </div>
      </Reveal>

      <motion.div layout className="about-project-grid grid gap-4 md:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {visibleProjects.map((project, index) => {
            const isFeatured = project.featured;
            const dimmed = Boolean(hovered) && !project.tags.includes(hovered as string);
            return (
              <motion.article
                key={project.name}
                layout
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: dimmed ? 0.35 : 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.3, delay: index * 0.035 }}
                whileHover={{ y: -4 }}
                className={`group relative isolate overflow-hidden rounded-2xl border border-border bg-card ${
                  isFeatured ? "md:col-span-2" : ""
                }`}
              >
                <div
                  aria-hidden
                  className={`absolute inset-0 -z-10 bg-gradient-to-br ${ACCENT_BG[project.accent]}`}
                />
                {isFeatured && (
                  <div
                    aria-hidden
                    className="absolute -right-16 -top-28 -z-10 size-[25rem] rounded-full border border-accent-violet/15"
                  >
                    <div className="absolute inset-8 rounded-full border border-accent-violet/15">
                      <div className="absolute inset-8 rounded-full border border-accent-cyan/15" />
                    </div>
                  </div>
                )}
                <div
                  className={`about-project-card flex h-full flex-col p-6 sm:p-8 ${
                    isFeatured ? "min-h-[22rem]" : "min-h-[20rem]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        /{project.number}
                      </span>
                      <span className="rounded-full border border-border bg-background/40 px-2.5 py-1 text-[10px] tracking-[0.12em] text-muted-foreground">
                        {project.type}
                      </span>
                    </div>
                    <ArrowUpRight className="size-4 text-muted-foreground transition-all group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-foreground" />
                  </div>

                  <div
                    className={`about-project-content mt-9 grid flex-1 gap-8 ${
                      isFeatured ? "md:grid-cols-[1fr_0.85fr] md:items-end" : ""
                    }`}
                  >
                    <div>
                      <h3
                        className={`font-display leading-[0.98] text-foreground ${
                          isFeatured ? "text-6xl sm:text-7xl" : "text-4xl sm:text-5xl"
                        }`}
                      >
                        {project.name}
                      </h3>
                      <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
                        {project.blurb}
                      </p>
                    </div>

                    {isFeatured && (
                      <div className="about-project-preview relative overflow-hidden rounded-xl border border-border bg-background/70 p-4 sm:p-5">
                        <div className="mb-5 flex items-center justify-between">
                          <span className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
                            LEAD PIPELINE / PREVIEW
                          </span>
                          <span className="flex items-center gap-1.5 text-[10px] text-accent-cyan">
                            <span className="size-1.5 rounded-full bg-accent-cyan" /> IN PROGRESS
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex size-9 items-center justify-center rounded-xl bg-accent-violet/15 text-accent-violet">
                            <MousePointer2 className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="h-2 w-3/4 rounded-full bg-foreground/20" />
                            <div className="mt-2 h-1.5 w-1/2 rounded-full bg-foreground/10" />
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground">01</span>
                        </div>
                        <div className="ml-4 mt-3 border-l border-dashed border-accent-cyan/30 pl-6">
                          <div className="flex items-center gap-2">
                            <span className="flex size-8 items-center justify-center rounded-lg bg-accent-cyan/10 text-accent-cyan">
                              <Sparkles className="size-3.5" />
                            </span>
                            <div className="flex-1">
                              <div className="h-2 w-2/3 rounded-full bg-foreground/20" />
                              <div className="mt-2 h-1.5 w-1/3 rounded-full bg-foreground/10" />
                            </div>
                            <span className="font-mono text-[10px] text-muted-foreground">02</span>
                          </div>
                        </div>
                        <div className="ml-4 mt-3 border-l border-dashed border-accent-violet/30 pl-6">
                          <div className="flex items-center gap-2">
                            <span className="flex size-8 items-center justify-center rounded-lg bg-success/15 text-success">
                              <Check className="size-3.5" />
                            </span>
                            <div className="flex-1">
                              <div className="h-2 w-4/5 rounded-full bg-foreground/20" />
                              <div className="mt-2 h-1.5 w-2/5 rounded-full bg-foreground/10" />
                            </div>
                            <span className="font-mono text-[10px] text-muted-foreground">03</span>
                          </div>
                        </div>
                        <div className="mt-5 flex flex-wrap gap-2">
                          <span className="rounded-lg border border-border px-2.5 py-1.5 text-[10px] text-muted-foreground">
                            Discover
                          </span>
                          <span className="rounded-lg border border-border px-2.5 py-1.5 text-[10px] text-muted-foreground">
                            Enrich
                          </span>
                          <span className="rounded-lg border border-accent-violet/40 bg-accent-violet/15 px-2.5 py-1.5 text-[10px] text-foreground">
                            Export CSV ↗
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="about-project-tags mt-7 flex flex-wrap gap-2 border-t border-border pt-5">
                    {project.tags.map((tag) => (
                      <Tag key={tag} active={previewTag === tag}>
                        {tag}
                      </Tag>
                    ))}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </Section>
  );
}

/* ========================================================================== */
/*  Contact                                                                    */
/* ========================================================================== */

const LEAD_REQUEST_DRAFT = `Hi ${PROFILE.firstName},

I'd like to request more leads for my LeadGen account.

Additional leads requested: 
Reason for my request: 

Thank you!`;

function Contact({ requestingLeads, requesterName }: { requestingLeads: boolean; requesterName: string }) {
  const [name, setName] = useState(requesterName);
  const [message, setMessage] = useState(requestingLeads ? LEAD_REQUEST_DRAFT : "");
  const [copied, setCopied] = useState(false);
  const safeName = name.trim().replace(/[\r\n]+/g, " ");
  const subject = requestingLeads
    ? "LeadGen — Request for additional leads"
    : safeName
      ? `Hi ${PROFILE.firstName}, it's ${safeName}`
      : `Hi ${PROFILE.firstName}`;
  const body = requestingLeads && safeName ? `${message}\n\nFrom: ${safeName}` : message;
  const mailto = `mailto:${PROFILE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const copyEmail = async () => {
    if (await copyText(PROFILE.email)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const linkClass = `flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-xs text-muted-foreground transition hover:border-accent-violet/40 hover:text-foreground ${FOCUS}`;
  const fieldClass = `rounded-xl border border-border bg-background/50 px-4 py-3.5 text-sm text-foreground placeholder:text-muted-foreground/50 transition focus:border-accent-violet/60 ${FOCUS}`;

  return (
    <Section
      id="contact"
      index="04"
      kicker="Open channel"
      title={
        <>
          Got an idea?
          <br />
          <span className="text-foreground/40">Let&apos;s make it real.</span>
        </>
      }
      note="A project idea, a useful critique, freelance work, or a conversation about building products. My inbox is open."
    >
      <div className="about-contact-grid grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        <Reveal className={`${CARD} about-contact-card flex flex-col justify-between p-6 sm:p-8`}>
          <div>
            <div className="mb-6 flex size-12 items-center justify-center rounded-xl border border-accent-violet/30 bg-accent-violet/15 text-accent-violet">
              <Mail className="size-5" />
            </div>
            <p className="font-display text-4xl leading-[1.05] text-foreground sm:text-5xl">
              Say something
              <br />
              interesting.
            </p>
            <p className="mt-4 max-w-sm text-sm leading-7 text-muted-foreground">
              This form opens your own email app with the message filled in. Nothing gets sent
              through this website.
            </p>
          </div>
          <div className="mt-10">
            <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Direct line
            </p>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3">
              <span className="min-w-0 truncate text-xs text-foreground/85">{PROFILE.email}</span>
              <button
                type="button"
                onClick={copyEmail}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-[11px] text-muted-foreground transition hover:border-accent-violet/40 hover:text-foreground ${FOCUS}`}
              >
                {copied ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={PROFILE.github} target="_blank" rel="noopener noreferrer" className={linkClass}>
                GitHub <ExternalLink className="size-3 opacity-50" />
              </a>
              {PROFILE.linkedin && (
                <a href={PROFILE.linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  LinkedIn <ExternalLink className="size-3 opacity-50" />
                </a>
              )}
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.08} className={`${CARD} about-contact-form p-6 sm:p-8`}>
          <div className="mb-7 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Start a conversation</p>
              <p className="mt-1 text-[11px] text-muted-foreground">Usually a good idea.</p>
            </div>
            <span className="font-mono text-[11px] text-accent-cyan/70">FORM / 001</span>
          </div>
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label htmlFor="about-name" className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                Your name
              </label>
              <input
                id="about-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ada Lovelace"
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="about-message" className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                What&apos;s on your mind?
              </label>
              <textarea
                id="about-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={5}
                placeholder="Hey Mehshaf, I came across your work..."
                className={`${fieldClass} resize-y leading-6`}
              />
            </div>
            <a href={mailto} className={`${BTN_PRIMARY} w-full justify-between`}>
              Open in my email app
              <Send className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-1" />
            </a>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

/* ========================================================================== */
/*  Optional support section                                                  */
/* ========================================================================== */

function Support() {
  const [open, setOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);

  const copy = async (id: string, value: string) => {
    if (value.startsWith("PASTE_")) return;
    if (await copyText(value)) {
      setCopiedId(id);
      setBurst((current) => current + 1);
      window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1800);
    }
  };

  return (
    <section id="support" className="about-support relative mx-auto max-w-7xl scroll-mt-28 px-5 pb-16 pt-4 sm:px-8 lg:px-12">
      <Reveal>
        <div className="about-support-card relative overflow-hidden rounded-3xl border border-border bg-card/70 p-6 sm:p-8">
          <div aria-hidden className="absolute -right-12 -top-20 size-64 rounded-full border border-border" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <div className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                <Heart className="size-3.5 text-accent-violet" /> Optional support
              </div>
              <h2 className="font-display text-4xl leading-[1.05] text-foreground sm:text-5xl">
                Help me keep building.
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                I’m building LeadGen as a student. If the work is useful or you simply want to
                support the journey, it’s appreciated, never expected.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls="support-options"
              className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-semibold text-white transition hover:-translate-y-0.5 ${FOCUS}`}
              style={{ background: "var(--gradient-signature)" }}
            >
              <Heart className="size-4" />
              {open ? "Hide options" : "Show support options"}
              <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
          </div>

          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                id="support-options"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden"
              >
                <div className="grid gap-3 pt-7 sm:grid-cols-2">
                  {SUPPORT.map((wallet) => {
                    const placeholder = wallet.value.startsWith("PASTE_");
                    return (
                      <div key={wallet.id} className="rounded-2xl border border-border bg-background/50 p-5">
                        <div className="flex items-center gap-2">
                          <Wallet className="size-4 text-accent-violet" />
                          <p className="text-sm text-foreground">{wallet.label}</p>
                        </div>
                        <p className="mt-2 text-[11px] text-muted-foreground">{wallet.network}</p>
                        <p className="mt-3 break-all rounded-xl border border-border bg-card/60 p-3 font-mono text-[11px] text-foreground/75">
                          {wallet.value}
                        </p>
                        {placeholder && (
                          <p className="mt-2 text-[11px] text-accent-cyan">
                            Add your real wallet details in the SUPPORT list at the top of this file.
                          </p>
                        )}
                        <button
                          type="button"
                          disabled={placeholder}
                          onClick={() => copy(wallet.id, wallet.value)}
                          className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2.5 text-xs text-muted-foreground transition hover:border-accent-violet/40 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`}
                        >
                          {copiedId === wallet.id ? (
                            <Check className="size-3.5 text-success" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                          {copiedId === wallet.id ? "Copied" : "Copy"}
                        </button>
                        {copiedId === wallet.id && (
                          <div key={burst} className="mt-2 flex justify-center gap-2 text-accent-violet">
                            {[0, 1, 2, 3, 4].map((heart) => (
                              <motion.span
                                key={heart}
                                initial={{ opacity: 0, y: 6, scale: 0.5 }}
                                animate={{ opacity: 1, y: -5, scale: 1 }}
                                transition={{ delay: heart * 0.04 }}
                                className="text-xs"
                              >
                                ♥
                              </motion.span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="pt-4 text-[11px] leading-5 text-muted-foreground">
                  Crypto transfers are irreversible. Always verify the network and wallet address
                  before sending.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>
    </section>
  );
}

function Footer() {
  return (
    <footer className="about-footer relative z-10 mx-auto max-w-7xl px-5 pb-8 pt-10 sm:px-8 lg:px-12">
      <div className="flex flex-col gap-5 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/" className="group flex items-center gap-3">
          <span className="font-display text-2xl text-foreground">
            Lead<span className="text-gradient">Gen</span>
          </span>
          <span className="text-xs text-muted-foreground">
            Built with curiosity, caffeine, and too many tabs.
          </span>
        </Link>
        <div className="flex flex-wrap items-center gap-5 text-[11px] text-muted-foreground">
          <span>© {new Date().getFullYear()} Mehshaf Kamran</span>
          <a href="#top" className="flex items-center gap-1.5 transition hover:text-foreground">
            Back to top <ArrowUpRight className="size-3" />
          </a>
        </div>
      </div>
    </footer>
  );
}

/* ========================================================================== */
/*  Page content (the navbar comes from app/about/page.tsx)                    */
/* ========================================================================== */

export function AboutMe({ requestingLeads = false, requesterName = "" }: { requestingLeads?: boolean; requesterName?: string } = {}) {
  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="about-compact-page relative isolate min-h-screen overflow-clip bg-background text-foreground selection:bg-accent-violet/40"
      >
        <style>{PAGE_CSS}</style>
        <Backdrop />
        <main className="relative z-10">
          <Hero />
          <TechTicker />
          <Story />
          <Journey />
          <Projects />
          <Contact key={requestingLeads ? "lead-request" : "contact"} requestingLeads={requestingLeads} requesterName={requesterName} />
          <Support />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}