"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useInView,
  useSpring,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from "framer-motion";
import {
  Briefcase,
  Check,
  Download,
  Mail,
  MapPin,
  PhoneCall,
  Search,
  Star,
  Store,
  Target,
  type LucideIcon,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Motion                                                                    */
/*  Cinematic, replayable scene transitions. Keep content legible during entry. */
/* -------------------------------------------------------------------------- */

const sceneVariants: Variants = {
  hidden: { opacity: .55, x: 26, scale: .96 },
  show: {
    opacity: 1, x: 0, scale: 1,
    transition: { duration: .58, ease: [0.16, 1, 0.3, 1], staggerChildren: .085, delayChildren: .04 },
  },
  exit: { opacity: 0, x: -14, transition: { duration: .15 } },
};

const itemVariants: Variants = {
  hidden: { opacity: .55, y: 20, scale: .97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 230, damping: 22 } },
};

const pinVariants: Variants = {
  hidden: { scale: 0, opacity: 0 },
  show: (i: number) => ({
    scale: 1,
    opacity: 1,
    transition: { delay: 0.25 + i * 0.05, duration: 0.3, ease: [0.16, 1, 0.3, 1] },
  }),
};

/* -------------------------------------------------------------------------- */
/*  Small building blocks                                                     */
/* -------------------------------------------------------------------------- */

const CARD = "rounded-xl border border-border bg-card";

// The small-screen scene uses native transform/opacity animations instead of
// dozens of per-element Framer Motion visual elements. Desktop is untouched.
const NativeSceneContext = createContext(false);
function Item({ className = "", children, order = 0 }: { className?: string; children: ReactNode; order?: number }) {
  const native = useContext(NativeSceneContext);
  if (native) return <div className={className} data-native-item style={{ "--scene-delay": `${.04 + order * .085}s` } as CSSProperties}>{children}</div>;
  return (
    <motion.div variants={itemVariants} className={className}>
      {children}
    </motion.div>
  );
}

function Chip({ children, on = false }: { children: ReactNode; on?: boolean }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] sm:px-2.5 sm:py-1 sm:text-[11px] ${
        on
          ? "border-accent-violet/50 bg-accent-violet/15 text-foreground"
          : "border-border text-muted-foreground"
      }`}
    >
      {children}
    </span>
  );
}

function Confidence({ value }: { value: number }) {
  return (
    <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] sm:px-2 sm:text-[11px] tabular-nums text-success">
      {value}% match
    </span>
  );
}

function Upcoming() {
  return (
    <span className="shrink-0 rounded-full bg-accent-cyan/15 px-2 py-0.5 text-[11px] text-accent-cyan">
      Upcoming
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*  Scenes. Sample data only, and only features the product actually has      */
/*  (anything not shipped yet is badged "Upcoming").                          */
/* -------------------------------------------------------------------------- */

const CALL_LIST = [
  { biz: "Noor Dental Clinic", name: "Ayesha Malik", role: "Owner", phone: "0300 1234567", score: 92 },
  { biz: "Rehman Plumbing Services", name: "Bilal Rehman", role: "Operations Manager", phone: "0321 2345678", score: 88 },
  { biz: "Glow Beauty Studio", name: "Hira Siddiqui", role: "Manager", phone: "0333 3456789", score: 81 },
];

function ColdCallerScene() {
  const native = useContext(NativeSceneContext);
  return (
    <div className="flex min-w-0 flex-col gap-2 sm:h-full sm:gap-3">
      <Item className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
        <span className="mr-1 text-xs font-medium sm:text-sm">Call list</span>
        <Chip on>Has phone</Chip>
        <Chip on>Rating 4.5+</Chip>
        <span className="hidden sm:inline-flex"><Chip>Has email</Chip></span>
      </Item>

      {CALL_LIST.map((lead, i) => native && i === 2 ? null : (
        <Item
          key={lead.biz}
          order={i + 1}
          className={`${CARD} flex min-w-0 items-center justify-between gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3 ${
            i === 0 ? "border-accent-violet/60" : ""
          } ${i === 2 ? "hidden sm:flex" : ""}`}
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold sm:text-sm">{lead.biz}</p>
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {lead.name}, {lead.role}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-0.5 sm:gap-1">
            <span className="text-[10px] tabular-nums sm:text-sm">{lead.phone}</span>
            <Confidence value={lead.score} />
          </div>
        </Item>
      ))}

      {!native && <Item className="mt-auto hidden items-center justify-between gap-3 rounded-xl border border-dashed border-muted-foreground/40 px-4 py-3 text-sm text-muted-foreground sm:flex">
        <span className="flex items-center gap-2">
          <PhoneCall className="size-4 shrink-0" />
          Log the outcome and a note after each call
        </span>
        <Upcoming />
      </Item>}
    </div>
  );
}

const FLOW: { icon: LucideIcon; label: string }[] = [
  { icon: Search, label: "Describe your target market" },
  { icon: MapPin, label: "Businesses discovered" },
  { icon: Mail, label: "Contacts enriched" },
];

const ENRICHED: [string, string][] = [
  ["Name", "Usman Qureshi"],
  ["Company", "Qureshi Cooling Co."],
  ["Title", "General Manager"],
  ["Email", "usman@qureshicooling.pk"],
  ["Phone", "0300 5551234"],
  ["Confidence", "94%"],
];

function SalesScene() {
  const native = useContext(NativeSceneContext);
  return (
    <div className="grid min-w-0 gap-2.5 sm:h-full sm:gap-4 sm:grid-cols-[1fr_1.15fr]">
      {/* Phone: the entire workflow fits on one line instead of three stacked cards. */}
      <div className="grid grid-cols-3 gap-1.5 sm:hidden">
        {FLOW.map((step, i) => (
          <Item key={step.label} order={i} className={`${CARD} flex min-w-0 flex-col items-center gap-1.5 px-1.5 py-2 text-center`}>
            <span className="flex size-7 items-center justify-center rounded-lg bg-accent-violet/20 text-accent-violet">
              <step.icon className="size-3.5" />
            </span>
            <span className="text-[10px] leading-3.5 text-foreground/85">
              {i === 0 ? "Find" : i === 1 ? "Discover" : "Enrich"}
            </span>
          </Item>
        ))}
      </div>
      {!native && <div className="hidden flex-col justify-center sm:flex">
        {FLOW.map((step, i) => (
          <div key={step.label}>
            <Item className={`${CARD} flex items-center gap-3 px-3 py-3`}>
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                style={{ background: "var(--gradient-signature)" }}
              >
                <step.icon className="size-4 text-white" />
              </span>
              <span className="text-sm font-medium">{step.label}</span>
            </Item>
            {i < FLOW.length - 1 && (
              <Item className="mx-auto h-5 w-px border-l border-dashed border-muted-foreground/50">
                <span className="sr-only">then</span>
              </Item>
            )}
          </div>
        ))}
      </div>}

      <Item order={3} className={`${CARD} flex min-w-0 flex-col gap-2 p-3 sm:gap-3 sm:p-4`}>
        <div className="flex items-center gap-2 border-b border-border pb-2 sm:pb-3">
          <Mail className="size-3.5 text-accent-violet sm:size-4" />
          <span className="text-xs font-medium sm:text-sm">Enriched lead</span>
        </div>
        <dl className="grid grid-cols-[68px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-[11px] sm:grid-cols-[72px_1fr] sm:gap-x-3 sm:gap-y-2.5 sm:text-xs">
          {ENRICHED.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 truncate tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Item>
    </div>
  );
}

const SEARCHES = [
  { label: "Dentists in Lahore", found: 142, progress: 1 },
  { label: "Gyms in Karachi", found: 97, progress: 0.7 },
  { label: "Salons in Islamabad", found: 38, progress: 0.3 },
];

function AgenciesScene() {
  const native = useContext(NativeSceneContext);
  return (
    <div className="flex min-w-0 flex-col gap-2 sm:h-full sm:gap-3">
      <Item className="text-xs font-medium sm:text-sm">Multi-market discovery</Item>

      {SEARCHES.map((search, i) => native && i === 2 ? null : (
        <Item key={search.label} order={i + 1} className={`${CARD} px-3 py-2 sm:px-4 sm:py-3 ${i === 2 ? "hidden sm:block" : ""}`}>
          <div className="mb-1.5 flex min-w-0 items-center justify-between gap-2 text-[11px] sm:mb-2 sm:text-sm">
            <span className="min-w-0 truncate">{search.label}</span>
            <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground sm:text-xs">
              {search.found} found
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            {native ? <div data-native-progress className="h-full origin-left rounded-full" style={{ background: "var(--gradient-signature)", "--scene-progress": search.progress, "--scene-delay": `${.3 + i * .12}s` } as CSSProperties} /> : <motion.div
              className="h-full origin-left rounded-full"
              style={{ background: "var(--gradient-signature)" }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: search.progress }}
              transition={{ delay: 0.3 + i * 0.12, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            />}
          </div>
        </Item>
      ))}

      <Item order={3} className={`${CARD} mt-0.5 flex min-w-0 items-center justify-between gap-2 px-3 py-2 sm:mt-auto sm:gap-3 sm:px-4 sm:py-3`}>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium sm:text-sm">Client list, ready to send</p>
          <p className="hidden text-xs text-muted-foreground sm:block">Enriched with contacts, not a raw scrape</p>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg bg-primary px-2 py-1.5 text-[10px] font-medium text-primary-foreground sm:gap-1.5 sm:px-3 sm:text-xs">
          <Download className="size-3 sm:size-3.5" />
          Export CSV
        </span>
      </Item>
    </div>
  );
}

const PINS: [number, number][] = [
  [60, 50], [120, 90], [200, 60], [240, 130], [90, 150], [170, 170], [140, 40], [260, 60],
];

function LocalScene() {
  const native = useContext(NativeSceneContext);
  const dotsId = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2 sm:h-full sm:gap-3">
      <Item className={`${CARD} flex min-w-0 items-center gap-2 px-2.5 py-2 text-xs text-muted-foreground sm:px-3 sm:text-sm`}>
        <Search className="size-3.5 shrink-0 sm:size-4" />
        <span className="truncate">Coffee shops in Islamabad</span>
      </Item>

      {/* Phone: map and result share one compact row. Tablet/desktop keep the original scene. */}
      <div className="grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-2 sm:min-h-0 sm:flex-1 sm:gap-3 sm:grid-cols-[1.3fr_1fr]">
        <Item order={1} className={`${CARD} relative min-h-[128px] overflow-hidden sm:min-h-[190px]`}>
          <svg
            viewBox="0 0 300 220"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 h-full w-full"
            aria-label="Illustrative map of businesses in the search area"
            role="img"
          >
            <defs>
              <pattern id={dotsId} width="16" height="16" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" className="fill-muted-foreground/30" />
              </pattern>
            </defs>
            <rect width="300" height="220" fill={`url(#${dotsId})`} />
            {PINS.map(([x, y], i) => native ? <circle key={`${x}-${y}`} cx={x} cy={y} r={5} className="fill-accent-violet" data-native-pin style={{ "--scene-delay": `${.375 + i * .05}s` } as CSSProperties} /> : (
              <motion.circle
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                r={5}
                className="fill-accent-violet"
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
                variants={pinVariants}
                custom={i}
              />
            ))}
            {native ? <g data-native-pin style={{ "--scene-delay": `${.375 + PINS.length * .05}s` } as CSSProperties}>
              <circle cx={150} cy={110} r={14} className="fill-accent-cyan/20" />
              <circle cx={150} cy={110} r={6} className="fill-accent-cyan" />
            </g> : <motion.g
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
              variants={pinVariants}
              custom={PINS.length}
            >
              <circle cx={150} cy={110} r={14} className="fill-accent-cyan/20" />
              <circle cx={150} cy={110} r={6} className="fill-accent-cyan" />
            </motion.g>}
          </svg>
        </Item>

        <Item order={2} className={`${CARD} flex min-w-0 flex-col justify-center gap-2 p-2.5 sm:gap-3 sm:p-4`}>
          <div className="min-w-0">
            <p className="text-[11px] font-medium leading-4 sm:text-sm">CBTL Coffee House</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground sm:text-xs">Islamabad</p>
          </div>
          <div className="flex items-center gap-1 text-[11px] sm:gap-1.5 sm:text-sm">
            <Star className="size-3.5 fill-current text-accent-cyan sm:size-4" />
            <span className="tabular-nums">4.6</span>
            <span className="hidden text-xs text-muted-foreground sm:inline">218 reviews</span>
          </div>
          <div className="flex flex-wrap gap-1 sm:gap-1.5">
            <Chip on>Website</Chip>
            <span className="hidden sm:inline-flex"><Chip on>Phone</Chip></span>
            <span className="hidden sm:inline-flex"><Chip>No email found</Chip></span>
          </div>
        </Item>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Content                                                                   */
/* -------------------------------------------------------------------------- */

type UseCase = {
  id: string;
  icon: LucideIcon;
  title: string;
  headline: string;
  points: string[];
  Scene: ComponentType;
};

const USE_CASES: UseCase[] = [
  {
    id: "cold-callers",
    icon: PhoneCall,
    title: "Cold Callers",
    headline: "A call list that's ready to dial",
    points: [
      "Phone numbers and decision-maker names, each with a confidence score",
      "Filter to leads that have a number before you start dialing",
      "Export the list to CSV and take it into your dialer",
    ],
    Scene: ColdCallerScene,
  },
  {
    id: "sales-teams",
    icon: Target,
    title: "Sales Teams",
    headline: "Build outbound pipelines without the busywork",
    points: [
      "Discover verified decision-makers in your target market",
      "Auto-enrich every lead with role, email, and confidence score",
      "Filter by rating and contactability before you ever pick up the phone",
    ],
    Scene: SalesScene,
  },
  {
    id: "agencies-freelancers",
    icon: Briefcase,
    title: "Agencies & Freelancers",
    headline: "Deliver client-ready lead lists in minutes",
    points: [
      "Run parallel searches across multiple markets and niches",
      "Hand clients a polished, enriched list instead of a raw scrape",
      "Skip the manual directory hunting your competitors still do",
    ],
    Scene: AgenciesScene,
  },
  {
    id: "local-business-marketing",
    icon: Store,
    title: "Local Business Marketing",
    headline: "Map every business in a market instantly",
    points: [
      "Search any city, category, or niche in seconds",
      "See ratings and review counts before you ever reach out",
      "Built for local SEO, ad targeting, and partnership outreach",
    ],
    Scene: LocalScene,
  },
];

/* -------------------------------------------------------------------------- */
/*  Layout pieces                                                             */
/* -------------------------------------------------------------------------- */

// The text on this section sits directly on the glowing globe, so it gets brighter
// colors plus a soft shadow. The shadow darkens nothing but the letters' own edges.
const TEXT_SHADOW = "[text-shadow:0_1px_14px_rgba(0,0,0,0.9),0_0_2px_rgba(0,0,0,0.6)]";

function CinematicHeadline({ text, stacked = false, active = true }: { text: string; stacked?: boolean; active?: boolean }) {
  const reduced = useReducedMotion();
  return (
    <motion.h3 aria-label={text} initial={reduced ? false : "hidden"} animate={reduced ? "show" : stacked ? undefined : active ? "show" : "hidden"} whileInView={stacked && !reduced ? "show" : undefined} viewport={{ once: stacked, amount: .2 }} variants={{ hidden: {}, show: { transition: { staggerChildren: reduced ? 0 : .065 } } }} className={`font-display text-white ${TEXT_SHADOW} ${stacked ? "max-w-[24ch] text-[clamp(1.5rem,6.7vw,2.1rem)] leading-[1.08] sm:max-w-none sm:text-4xl" : "text-[clamp(1.7rem,3vw,3rem)] leading-[1.08]"}`}>
      <span aria-hidden="true">{text.split(" ").map((word, i) => <span key={i} ><motion.span className="inline-block" variants={{ hidden: { opacity: .55, y: reduced ? 0 : 15 }, show: { opacity: 1, y: 0, transition: { duration: reduced ? 0 : .5, ease: [0.16, 1, 0.3, 1] } } }}>{word}</motion.span>{i < text.split(" ").length - 1 ? " " : ""}</span>)}</span>
    </motion.h3>
  );
}

function Points({ points, replay = false }: { points: string[]; replay?: boolean }) {
  const reduced = useReducedMotion();
  return (
    <ul className="flex flex-col gap-1.5 sm:gap-3">
      {points.map((point, i) => (
        <motion.li
          key={point}
          initial={reduced ? false : { opacity: .65, x: -15 }}
          animate={replay ? undefined : { opacity: 1, x: 0 }}
          whileInView={replay ? { opacity: 1, x: 0 } : undefined}
          viewport={{ once: false, amount: .15 }}
          transition={{ duration: reduced ? 0 : .48, delay: reduced ? 0 : i * .085, ease: [0.16, 1, 0.3, 1] }}
          className={`flex items-start gap-2 text-[12px] leading-[1.45] text-foreground/90 sm:gap-3 sm:text-sm sm:leading-6 ${TEXT_SHADOW}`}
        >
          <span className="mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-md bg-accent-violet/30 text-accent-violet sm:size-5">
            <Check className="size-2.5 sm:size-3.5" />
          </span>
          {point}
        </motion.li>
      ))}
    </ul>
  );
}

function Panel({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`usecase-cinema-panel rounded-2xl border border-border ${className}`}
      style={{ background: "color-mix(in oklch, var(--accent-violet) 14%, var(--card))" }}
    >
      {children}
    </div>
  );
}

function SceneView({
  useCase,
  stacked = false,
  active = true,
}: {
  useCase: UseCase;
  stacked?: boolean;
  active?: boolean;
}) {
  const { Scene } = useCase;
  const reduced = useReducedMotion();

  return (
    <motion.div
      variants={sceneVariants}
      initial={reduced ? false : "hidden"}
      animate={
        reduced
          ? "show"
          : stacked
            ? undefined
            : active
              ? "show"
              : "hidden"
      }
      whileInView={stacked && !reduced ? "show" : undefined}
      viewport={{ once: false, amount: 0.22 }}
      exit="exit"
      className={`min-w-0 overflow-hidden ${
        stacked ? "relative" : "absolute inset-0"
      }`}
    >
      <div
        className={`min-w-0 w-full p-2 sm:p-5 ${
          stacked
            ? "relative"
            : "usecase-pinned-scene relative h-full overflow-x-hidden overflow-y-auto"
        }`}
      >
        <Scene />
      </div>

      {!reduced && (
        <motion.div
          aria-hidden="true"
          className="usecase-scene-scan pointer-events-none absolute inset-0"
          variants={{
            hidden: { x: "-120%" },
            show: {
              x: "120%",
              transition: {
                duration: 0.85,
                ease: [0.16, 1, 0.3, 1],
              },
            },
          }}
        />
      )}
    </motion.div>
  );
}
/* -------------------------------------------------------------------------- */
/*  Section                                                                   */
/* -------------------------------------------------------------------------- */

// Match the existing CSS breakpoint exactly. Keep the original server markup
// for hydration; then remove the hidden animation tree, not just its pixels.
const PINNED_QUERY = "(min-width: 1024px) and (min-height: 500px) and (prefers-reduced-motion: no-preference)";
function subscribeToPinnedLayout(notify: () => void) {
  const query = window.matchMedia(PINNED_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
function getPinnedLayout(): boolean | null {
  return window.matchMedia(PINNED_QUERY).matches;
}
function getServerPinnedLayout(): boolean | null { return null; }

function DesktopUseCases() {
  const reduced = useReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stageVisible = useInView(stageRef, { amount: .15 });
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const count = USE_CASES.length;
  // The original sequence used roughly 360 viewport heights in total (4 scenes).
  const sceneTravel = 65;

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const next = Math.min(count - 1, Math.max(0, Math.floor(latest * count)));
    if (next !== activeRef.current) {
      activeRef.current = next;
      setActive(next);
    }
  });

  // Fills the dotted rail from the first dot to the last as you scroll.
  const railProgress = useTransform(scrollYProgress, [0, (count - 1) / count], [0, 1]);
  const railScale = useSpring(railProgress, { stiffness: 180, damping: 28 });

  const goTo = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const range = Math.max(0, el.offsetHeight - (stageRef.current?.offsetHeight ?? window.innerHeight));
    window.scrollTo({ top: top + (range * (index + 0.5)) / count, behavior: reduced ? "auto" : "smooth" });
  };

  const current = USE_CASES[active];

  return (
    <div
      ref={trackRef}
      className="usecase-cinema-desktop relative mx-auto max-w-7xl px-6 xl:px-10"
      style={{ height: `calc(100svh + ${count * sceneTravel}svh)` }}
    >
      {USE_CASES.map((item, i) => <span key={item.id} data-use-case-anchor={`use-case-${item.id}`} aria-hidden="true" className="pointer-events-none absolute left-0 h-px w-px" style={{ top: `${sceneTravel * (i + .5)}svh` }} />)}
      <div ref={stageRef} className="usecase-pinned-stage sticky top-0 flex h-[100svh] flex-col pt-[clamp(76px,10vh,96px)] pb-4">
        <div className="usecase-pinned-label mb-4 shrink-0 flex items-center justify-between border-b border-[#91e9ff]/20 pb-3 font-mono text-[10px] uppercase tracking-[.2em] text-[#a4c6dd]">
          <span className="flex items-center gap-3"><span className="h-px w-8 bg-[#91e9ff]" /> Use cases</span>
          <span className="tabular-nums text-[#91e9ff]">0{active + 1} / 0{count}</span>
        </div>
        <motion.div initial={false} animate={stageVisible || reduced ? { opacity: 1, y: 0 } : { opacity: .72, y: 16 }} transition={{ duration: reduced ? 0 : .55, ease: [0.16, 1, 0.3, 1] }} className="usecase-pinned-layout grid min-h-0 flex-1 w-full grid-cols-[minmax(125px,175px)_minmax(0,1fr)] content-center items-center gap-5 xl:grid-cols-[220px_minmax(0,1fr)] xl:gap-10">
          {/* Rail */}
          <ol className="usecase-pinned-rail relative flex flex-col gap-6 self-center xl:gap-8">
            <div
              aria-hidden
              className="absolute bottom-2 left-[6px] top-2 border-l border-dashed border-muted-foreground/40"
            />
            <motion.div
              aria-hidden
              style={{ scaleY: railScale }}
              className="absolute bottom-2 left-[6px] top-2 w-[2px] origin-top bg-gradient-to-b from-[#a0efff] via-[#4dd6ff] to-[#829aff] shadow-[0_0_15px_#49caff]"
            />
            {USE_CASES.map((useCase, i) => (
              <li key={useCase.id} className="relative flex items-center gap-4">
                <span
                  aria-hidden
                  className={`relative z-10 size-3.5 shrink-0 rounded-full border-2 transition-colors duration-300 ${
                    i <= active
                      ? "border-accent-violet bg-accent-violet shadow-[0_0_16px_#49caff]"
                      : "border-muted-foreground/50 bg-background"
                  }`}
                />
                <motion.button
                  type="button"
                  whileHover={reduced ? undefined : { x: 5 }}
                  whileTap={reduced ? undefined : { scale: .96 }}
                  onClick={() => goTo(i)}
                  aria-current={i === active ? "true" : undefined}
                  className={`min-w-0 rounded-sm text-left font-display text-xl xl:text-2xl leading-tight transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-violet ${TEXT_SHADOW} ${
                    i === active
                      ? "text-foreground"
                      : "text-foreground/55 hover:text-foreground/80"
                  }`}
                >
                  {useCase.title}
                </motion.button>
              </li>
            ))}
          </ol>

          {/* Stage */}
          <div className="grid min-w-0 grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-5 xl:gap-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={reduced ? false : { opacity: .3, y: 32, scale: .96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? undefined : { opacity: 0, y: -12 }}
                transition={{ duration: reduced ? 0 : .48, ease: [0.16, 1, 0.3, 1] }}
                className="usecase-pinned-copy relative isolate flex min-w-0 flex-col gap-5 xl:gap-7"
              >
                {/* A soft dark pool behind the text only. Its edges fade to nothing, so the
                    globe stays fully visible everywhere else. */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute -inset-x-10 -inset-y-14 -z-10"
                  style={{
                    background:
                      "radial-gradient(ellipse 72% 62% at 50% 50%, rgba(2,2,7,0.82) 0%, rgba(2,2,7,0.58) 48%, transparent 78%)",
                  }}
                />

                <CinematicHeadline text={current.headline} active={stageVisible} />
                <Points points={current.points} />
              </motion.div>
            </AnimatePresence>

            <Panel className="usecase-pinned-preview relative min-w-0 overflow-hidden">
              <AnimatePresence initial={false}>
                <SceneView key={current.id} useCase={current} active={stageVisible} />
              </AnimatePresence>
            </Panel>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

const NATIVE_SCENE_QUERY = "(max-width: 639px) and (prefers-reduced-motion: no-preference)";
function subscribeNativeScene(notify: () => void) {
  const query = window.matchMedia(NATIVE_SCENE_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
function getNativeScene() { return window.matchMedia(NATIVE_SCENE_QUERY).matches; }
function getServerNativeScene() { return false; }

// Enter at the old 22% threshold; re-arm only after the entire scene leaves
// the viewport. Prevent repeated start/stop around the boundary while scrolling.
function NativeMobileScene({ useCase }: { useCase: UseCase }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    if (typeof IntersectionObserver === "undefined") { setActive(true); return; }
    const observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      if (entry.intersectionRatio >= .22) setActive(true);
      else if (!entry.isIntersecting) setActive(false);
    }, { threshold: [0, .22] });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const { Scene } = useCase;
  return <div ref={ref} className="usecase-native-observer relative min-w-0 overflow-hidden" data-scene-active={active ? "true" : "false"}>
    <div className="usecase-native-scene relative min-w-0 overflow-hidden">
      <div className="relative min-w-0 w-full p-2 sm:p-5">
        <NativeSceneContext.Provider value={true}><Scene /></NativeSceneContext.Provider>
      </div>
      <div aria-hidden="true" className="usecase-scene-scan pointer-events-none absolute inset-0" data-native-scan style={{ "--scene-delay": `${.04 + (useCase.id === "sales-teams" || useCase.id === "agencies-freelancers" ? 4 : 3) * .085}s` } as CSSProperties} />
    </div>
  </div>;
}

function StackedUseCases() {
  const reduced = useReducedMotion();
  const native = useSyncExternalStore(subscribeNativeScene, getNativeScene, getServerNativeScene);
  return (
    <div className="usecase-cinema-stack mx-auto max-w-2xl flex-col gap-4 px-3 pb-8 pt-4 sm:gap-8 sm:px-6 sm:pb-12 sm:pt-6">
      <div className="flex items-center gap-2 border-b border-[#91e9ff]/20 pb-2 font-mono text-[10px] uppercase tracking-[.19em] text-[#a4c6dd]"><span className="h-px w-6 bg-[#91e9ff]" /> Use cases</div>
      {USE_CASES.map((useCase, index) => (
        <motion.article key={useCase.id} id={`use-case-${useCase.id}`} data-use-case-anchor={`use-case-${useCase.id}`} initial={reduced ? false : { opacity: .65, y: 26, scale: .97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: .12 }} transition={{ duration: reduced ? 0 : .65, ease: [0.16, 1, 0.3, 1] }} className="usecase-cinema-card relative scroll-mt-24 min-w-0 rounded-2xl border border-border/70 bg-card/35 p-3 sm:p-4">
          <div className="mb-2 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.16em] text-accent-violet sm:mb-4">
            <span className="tabular-nums">0{index + 1} / 0{USE_CASES.length}</span>
            <span className="h-px w-6 bg-accent-violet/50" />
            <span className="truncate text-muted-foreground">{useCase.title}</span>
          </div>
          <CinematicHeadline text={useCase.headline} stacked />
          <div className="mt-2.5 sm:mt-5">
            <Points points={useCase.points} replay />
          </div>
          <Panel className="relative mt-3 min-w-0 overflow-hidden sm:mt-5">
            {native ? <NativeMobileScene useCase={useCase} /> : <SceneView useCase={useCase} stacked />}
          </Panel>
        </motion.article>
      ))}
    </div>
  );
}

export function UseCasesSection() {
  const pinned = useSyncExternalStore(subscribeToPinnedLayout, getPinnedLayout, getServerPinnedLayout);
  return (
    <MotionConfig reducedMotion="user">
      <section id="use-cases" aria-label="LeadGen use cases" className="usecase-cinema relative scroll-mt-24">
        {/* One static glow instead of blurred blobs (cheap to paint). */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(60% 40% at 50% 0%, color-mix(in oklch, var(--accent-violet) 14%, transparent), transparent)",
          }}
        />

        {pinned !== false && <DesktopUseCases />}
        {pinned !== true && <StackedUseCases />}
      </section>
    </MotionConfig>
  );
}