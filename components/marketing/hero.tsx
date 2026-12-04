'use client';

import Link from 'next/link';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { setHeroHoldState, useHeroHoldOnly } from '@/lib/hero-interaction';
import { TOUCH_HOLD_DELAY_MS, movedBeyondHoldSlop } from '@/lib/hero-touch';
import { useLiteLanding } from './use-lite-landing';

const CURSOR_SIZE = 68;
const CURSOR_OFFSET = CURSOR_SIZE / 2;
const STEP_INTERVAL = 1450; 

const REVEAL_STEPS = [
  { kicker: '01 / DISCOVER', title: 'Find the companies that fit your target.', detail: 'Describe the market you want. LeadGen turns intent into a structured search.' },
  { kicker: '02 / SCRAPE', title: 'Collect business intelligence automatically.', detail: 'Discover businesses at scale without manually opening hundreds of tabs.' },
  { kicker: '03 / ENRICH', title: 'Turn raw businesses into qualified leads.', detail: 'Normalize, enrich and structure the information your sales workflow needs.' },
  { kicker: '04 / Filter', title: 'Filter the opportunities worth pursuing.', detail: 'Move from a noisy dataset to a focused pipeline of relevant prospects.' },
  { kicker: '05 / EXPORT', title: 'Export & take your pipeline wherever you work.', detail: 'Save the leads you care about and export them into your existing workflow.' },
  
];

function isInteractiveTarget(target: EventTarget | null, container: HTMLElement | null = null) {
  if (!(target instanceof Element)) return false;
  const el = target.closest('a, button, input, textarea, select, [role="button"], [data-no-hero-hold]');
  if (!el) return false;
  if (container && el === container) return false;
  return true;
}

const stepContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.04 } },
};

export default function Hero({ isAuthenticated = false }: { isAuthenticated?: boolean } = {}) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const holdStartedRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const touchOriginRef = useRef<{ x: number; y: number } | null>(null);
  const touchTimerRef = useRef<number | null>(null);
  const touchHoldRef = useRef(false);
  const keyHeldRef = useRef(false);
  const cursorX = useMotionValue(-200);
  const cursorY = useMotionValue(-200);
  const smoothX = useSpring(cursorX, { stiffness: 400, damping: 40, mass: 0.6 });
  const smoothY = useSpring(cursorY, { stiffness: 400, damping: 40, mass: 0.6 });
  const [revealIndex, setRevealIndex] = useState(0);
  const [cursorHot, setCursorHot] = useState(false); 
  // Only a real press-and-hold opens the walkthrough (not the demo's road boost).
  const isHolding = useHeroHoldOnly();
  const reduceMotion = useReducedMotion();
  const lite = useLiteLanding();
  const simpleReveal = reduceMotion || lite;

  const orbX = useTransform(smoothX, (value) => value - CURSOR_OFFSET);
  const orbY = useTransform(smoothY, (value) => value - CURSOR_OFFSET);

  useEffect(() => {
    if (!isHolding) return;
    setRevealIndex(0);
    const timer = window.setInterval(() => {
      setRevealIndex((index) => (index + 1) % REVEAL_STEPS.length);
    }, STEP_INTERVAL);
    return () => window.clearInterval(timer);
  }, [isHolding]);

  useEffect(() => {
    const onMove = (event: globalThis.PointerEvent) => {
      if (event.pointerType === "touch") return;
      cursorX.set(event.clientX);
      cursorY.set(event.clientY);
      setCursorHot(isInteractiveTarget(event.target, sectionRef.current));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [cursorX, cursorY]);

  // Window-level cancellation also covers leaving the tab and interrupted gestures.
  const resetHoldRef = useRef<() => void>(() => {});
  const endHold = (event?: PointerEvent<HTMLElement>) => {
    if (event && pointerIdRef.current !== event.pointerId) return;
    if (touchTimerRef.current !== null) window.clearTimeout(touchTimerRef.current);
    touchTimerRef.current = null;
    const id = pointerIdRef.current;
    pointerIdRef.current = null;
    touchOriginRef.current = null;
    touchHoldRef.current = false;
    holdStartedRef.current = false;
    if (!event) keyHeldRef.current = false;
    const section = sectionRef.current;
    if (id !== null && section?.hasPointerCapture(id)) {
      try { section.releasePointerCapture(id); } catch { /* pointer already ended */ }
    }
    if (!keyHeldRef.current) setHeroHoldState(false);
  };
  resetHoldRef.current = endHold;
  useEffect(() => {
    const reset = () => resetHoldRef.current();
    const onVisibility = () => { if (document.hidden) reset(); };
    const onScroll = () => { if (touchOriginRef.current) reset(); };
    window.addEventListener('blur', reset);
    window.addEventListener('pagehide', reset);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', reset);
      window.removeEventListener('pagehide', reset);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      reset();
    };
  }, []);

  const startHold = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary || pointerIdRef.current !== null) return;
    if (isInteractiveTarget(event.target, event.currentTarget)) return;
    const section = event.currentTarget;
    const id = event.pointerId;
    pointerIdRef.current = id;
    if (event.pointerType === 'touch') {
      touchOriginRef.current = { x: event.clientX, y: event.clientY };
      // Capture on the stable section, not a child that becomes inert on reveal.
      section.setPointerCapture(id);
      touchTimerRef.current = window.setTimeout(() => {
        touchTimerRef.current = null;
        if (pointerIdRef.current !== id || !touchOriginRef.current) return;
        touchHoldRef.current = true;
        holdStartedRef.current = true;
        setHeroHoldState(true);
      }, TOUCH_HOLD_DELAY_MS);
      return;
    }
    section.setPointerCapture(id);
    holdStartedRef.current = true;
    setHeroHoldState(true);
  };
  const moveHold = (event: PointerEvent<HTMLElement>) => {
    const start = touchOriginRef.current;
    if (event.pointerId === pointerIdRef.current && start && movedBeyondHoldSlop(event.clientX, event.clientY, start.x, start.y)) endHold(event);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isInteractiveTarget(event.target, sectionRef.current)) return;
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (keyHeldRef.current) return;
    keyHeldRef.current = true;
    setHeroHoldState(true);
  };

  const onKeyUp = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (!keyHeldRef.current) return;
    keyHeldRef.current = false;
    if (!holdStartedRef.current) setHeroHoldState(false);
  };

  const step = REVEAL_STEPS[revealIndex];

  return (
    <section
      ref={sectionRef}
      tabIndex={0}
      role="region"
      aria-label="LeadGen product introduction. Hold or press Space or Enter to preview the product walkthrough."
      className="relative isolate flex min-h-[100svh] items-center overflow-clip px-4 pb-16 pt-24 sm:overflow-clip sm:pt-32 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-200/40 sm:px-6 sm:pb-20 md:px-10 md:pb-28 lg:px-16 select-none touch-pan-y"
      style={{ WebkitTouchCallout: lite ? 'none' : 'default' }}
      onPointerDown={startHold}
      onPointerMove={moveHold}
      onPointerUp={endHold}
      onPointerCancel={endHold}
      onLostPointerCapture={event => { if (event.target === event.currentTarget) endHold(event); }}
      onContextMenu={event => { if (pointerIdRef.current !== null && touchOriginRef.current && !isInteractiveTarget(event.target, event.currentTarget)) event.preventDefault(); }}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden sm:overflow-visible">
        <motion.div
          className="hidden sm:block absolute -left-48 top-1/4 h-[36rem] w-[36rem] rounded-full bg-cyan-400/[0.14] blur-[105px]"
          animate={reduceMotion ? undefined : { x: [0, 70, 0], y: [0, -45, 0] }}
          transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="hidden sm:block absolute -right-48 bottom-1/4 h-[32rem] w-[32rem] rounded-full bg-cyan-400/[0.08] blur-[105px]"
          animate={reduceMotion ? undefined : { x: [0, -55, 0], y: [0, 45, 0] }}
          transition={{ duration: 23, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="absolute inset-0 [background-image:linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] [background-size:80px_80px] [mask-image:radial-gradient(ellipse_65%_55%_at_50%_45%,black,transparent_75%)]" />
        <div className="absolute inset-0 opacity-[0.05] [background-image:url('data:image/svg+xml,%3Csvg_xmlns=%27http://www.w3.org/2000/svg%27_width=%27160%27_height=%27160%27%3E%3Cfilter_id=%27n%27%3E%3CfeTurbulence_type=%27fractalNoise%27_baseFrequency=%270.8%27_numOctaves=%273%27_stitchTiles=%27stitch%27/%3E%3C/filter%3E%3Crect_width=%27100%25%27_height=%27100%25%27_filter=%27url(%23n)%27_opacity=%270.6%27/%3E%3C/svg%3E')]" />
      </div>

      <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, y: 20, height: 'auto' }}
          animate={{
            opacity: isHolding ? 0 : 1,
            y: isHolding ? -18 : 0,
            // Collapse the whole normal-flow hero stack while the cinematic
            // copy is active. Fading alone leaves the headline and CTAs
            // taking up their full height, which pushes the reveal text away.
            height: isHolding && !touchHoldRef.current ? 0 : 'auto',
          }}
          transition={{
            opacity: { duration: reduceMotion ? 0 : 0.22 },
            y: { duration: reduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] },
            height: { duration: reduceMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] },
          }}
          aria-hidden={isHolding}
          inert={isHolding}
          className={`relative z-10 w-full min-w-0 max-w-6xl rounded-none sm:rounded-[3rem] bg-[radial-gradient(ellipse_at_center,rgba(7,12,18,0.50)_0%,rgba(7,12,18,0.24)_48%,transparent_78%)] ${isHolding ? "overflow-hidden" : "overflow-visible sm:overflow-hidden"}`}
        >
          <h1 className="font-display text-[clamp(2.35rem,6.4vw,6.5rem)] font-normal leading-[1.02] tracking-[-0.035em] text-white [text-shadow:0_3px_24px_rgba(0,0,0,0.95)]">
            <span className="sr-only">
              Skip the directory hunting. Jump straight to the pitch.
            </span>

            <span className="block" aria-hidden="true">
              <span className="hidden md:block">Skip the directory hunting.</span>
              <span className="block md:hidden">
                Skip the directory<br />hunting.
              </span>
            </span>

            <motion.span
              className="mt-2 block text-[#91E9FF] [text-shadow:0_3px_26px_rgba(0,0,0,0.98)]"
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden="true"
            >
              <span className="hidden md:block">Jump straight to the pitch.</span>
              <span className="block md:hidden">
                Jump straight to<br />the pitch.
              </span>
            </motion.span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-6 max-w-xl text-pretty text-sm leading-6 text-[#C3CED5] sm:mt-8 sm:text-base sm:leading-7 md:text-lg [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]"
          >
            Find businesses by category and city. Inspect contact availability, refine your shortlist, and take it into your next conversation.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.58, ease: [0.22, 1, 0.36, 1] }}
            className="mt-7 flex min-w-0 flex-wrap items-center justify-center gap-2.5 px-1 pb-3 sm:mt-10 sm:gap-3 sm:px-0 sm:pb-2"
          >
            <Link
              href={isAuthenticated ? "/dashboard" : "/register"}
              className="midnight-primary-button group relative inline-flex min-h-[48px] items-center justify-center overflow-hidden rounded-lg max-w-full px-3.5 py-3 text-[13px] font-semibold transition-transform duration-300 hover:scale-[1.025] active:scale-[0.98] sm:px-7 sm:text-sm"
            >
              <span className="relative z-10 flex items-center gap-2">
                {isAuthenticated ? "Find businesses" : "Create an account"}
                <svg
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 13L13 3M6 3h7v7" />
                </svg>
              </span>
              <span
                aria-hidden
                className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.14] to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
              />
            </Link>
            <a
              href="#hero-demo"
              className="group inline-flex min-h-[48px] items-center justify-center rounded-lg border border-[#869EAC]/30 bg-[#0D2129]/70 max-w-full px-3.5 py-3 text-[13px] sm:text-sm font-medium text-[#D4DFE5] transition-all duration-300 hover:border-[#91E9FF]/50 hover:bg-[#12232F]/80 hover:text-[#91E9FF] sm:px-7"
            >
              See how it works
            </a>
          </motion.div>
        </motion.div>

        <AnimatePresence mode="wait">
          {isHolding && (
            <motion.div
              key={step.kicker}
              variants={stepContainer}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, transition: { duration: 0.18 } }}
              className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-5 md:px-10"
            >
              <div className="mx-auto w-full max-w-5xl text-center">
                <motion.div
                  variants={{
                    hidden: { opacity: 0, y: 18, filter: simpleReveal ? 'none' : 'blur(6px)' },
                    show: {
                      opacity: 1,
                      y: 0,
                      filter: 'blur(0px)',
                      transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
                    },
                  }}
                  className={`${lite ? "" : "cinematic-glitch"} text-[10px] font-semibold tracking-[0.45em] text-[#91E9FF] md:text-xs`}
                >
                  {step.kicker}
                </motion.div>
                
                {/* UPGRADED: Added cinematic-glitch class, deeper initial blur, and a slight scale-in effect */}
                <motion.div
                  variants={{
                    hidden: { opacity: 0, y: 30, scale: 0.95, filter: simpleReveal ? 'none' : 'blur(12px)' },
                    show: {
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      filter: 'blur(0px)',
                      transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
                    },
                  }}
                  className={`${lite ? "" : "cinematic-glitch"} font-display mt-5 text-balance text-[clamp(2.5rem,6.2vw,6rem)] font-normal leading-[1.02] text-white`}
                >
                  {step.title}
                </motion.div>

                {/* UPGRADED: Added a sleek blur dissolve for the detail text to match the lens-focus aesthetic */}
                <motion.div
                  variants={{
                    hidden: { opacity: 0, y: 20, filter: simpleReveal ? 'none' : 'blur(4px)' },
                    show: {
                      opacity: 1,
                      y: 0,
                      filter: 'blur(0px)',
                      transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
                    },
                  }}
                  className="mx-auto mt-7 max-w-xl text-sm leading-6 [text-shadow:0_2px_14px_rgba(0,0,0,0.95)] text-white/80 md:text-base"
                >
                  {step.detail}
                </motion.div>

                <motion.div
                  variants={{
                    hidden: { opacity: 0 },
                    show: { opacity: 1, transition: { duration: 0.4, delay: 0.1 } },
                  }}
                  className="mt-10 flex items-center justify-center gap-2"
                >
              {REVEAL_STEPS.map((s, i) => (
  <div
    key={s.kicker}
    className="relative h-[2px] w-10 overflow-hidden rounded-full bg-cyan-200/15"
  >
    {i === revealIndex && (
      <motion.div
        key={revealIndex}
        className="absolute inset-0 origin-left rounded-full bg-gradient-to-r from-cyan-200 via-emerald-300 to-cyan-300"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: STEP_INTERVAL / 1000, ease: 'linear' }}
      />
    )}
  </div>
))}
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          animate={{ opacity: isHolding ? 0 : 0.8 }}
          transition={{ duration: 0.3 }}
          className="pointer-events-none absolute bottom-5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap md:bottom-8"
        >
          <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.12em] text-white/50 md:text-[11px] md:tracking-[0.2em] md:text-white/40">
            <span className="h-px w-8 bg-white/15" />
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="absolute inline-flex h-full w-full md:animate-ping rounded-full bg-cyan-200/60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-200" />
            </span>
            <span className="md:hidden">Touch &amp; hold to explore</span>
            <span className="hidden md:inline">Hold anywhere</span>
            <span className="h-px w-8 bg-white/15" />
          </div>
        </motion.div>
      </div>
      <motion.div
        style={{ x: orbX, y: orbY }}
        animate={{
          opacity: isHolding ? 0.95 : 0.35,
          scale: cursorHot ? 1.6 : isHolding ? 1.15 : 1,
        }}
        transition={{ duration: 0.25 }}
        className="pointer-events-none fixed left-0 top-0 z-[60] hidden h-[68px] w-[68px] [@media(pointer:fine)]:block"
      >
       <svg viewBox="0 0 68 68" className="h-full w-full -rotate-90">
  <circle
    cx="34"
    cy="34"
    r="33"
    fill="none"
    stroke="rgba(168,208,230,0.18)"
    strokeWidth="1"
  />
  {isHolding && (
    <motion.circle
      key={revealIndex}
      cx="34"
      cy="34"
      r="33"
      fill="none"
      stroke="url(#heroOrbGradient)"
      strokeWidth="1.5"
      strokeLinecap="round"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ duration: STEP_INTERVAL / 1000, ease: 'linear' }}
    />
  )}
  <defs>
    <linearGradient id="heroOrbGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#91E9FF" />
      <stop offset="55%" stopColor="#4891BD" />
      <stop offset="100%" stopColor="#46C9F5" />
    </linearGradient>
  </defs>
</svg>
<div className="absolute inset-[18px] rounded-full border border-cyan-200/20" />
<div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-200 shadow-[0_0_18px_rgba(168,208,230,0.7)]" />
      </motion.div>
    </section>
  );
}