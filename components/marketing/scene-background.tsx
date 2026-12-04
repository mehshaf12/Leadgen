"use client";

import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import MagicRings from "./MagicRings";
import CrystalizedBall from "./CrystalizedBall";
import { useLiteLanding } from "./use-lite-landing";
import { useHeroHoldOnly } from "@/lib/hero-interaction";
import { MobileCinematicFallback } from "./mobile-cinematic-fallback";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

type SceneGeometry = {
  discoveryTop: number | null;
  localGlobeBottom: number | null;
  agentTop: number | null;
  finaleTop: number | null;
};

// The mobile hero uses the original ripple shader, not the static oval overlay.
// Keep the hold subscription local so the third background never rerenders for it.
function MobileHeroRings({ onUnavailable }: { onUnavailable: () => void }) {
  const holding = useHeroHoldOnly();
  return <MagicRings mobileSafe onUnavailable={onUnavailable}
    color="#7CC2EA" colorTwo="#3E6BB0" motion="ripple" ringCount={4}
    speed={holding ? 1.55 : .72} lineThickness={2} glow={.9} hoverScale={1.2}
    clickBurst={false} baseRadius={.35} radiusStep={.09} expansion={.1}
    taper={1.5} rotation={0} spin={0} tilt={0} dispersion={0} grain={0}
    opacity={1} followMouse={false} mouseInfluence={.35} hoverIntensity={1}
    parallax={.05} intro={false} theme="dark" maxDevicePixelRatio={.85}
    className="h-full w-full" style={{ width: "100%", height: "100%" }} />;
}

export default function SceneBackground() {
  const { scrollY } = useScroll();
  const reduced = Boolean(useReducedMotion());
  const lite = useLiteLanding();
  const [ready, setReady] = useState(false);
  const [mobileRingsFailed, setMobileRingsFailed] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const failMobileRings = useCallback(() => setMobileRingsFailed(true), []);
  const [mobileRingsActive, setMobileRingsActive] = useState(true);
  const mobileRingsActiveRef = useRef(true);
  const [scene, setScene] = useState<"rings" | "globe" | "none">("rings");
  const sceneRef = useRef<"rings" | "globe" | "none">("rings");
  const geometryRef = useRef<SceneGeometry | null>(null);
  const ringAlpha = useMotionValue(1);
  const ringSize = useMotionValue(1);
  const globeAlpha = useMotionValue(0);
  const globeSize = useMotionValue(.55);
  const globeOpacity = useSpring(globeAlpha, { stiffness: 110, damping: 28, restDelta: .005 });
  const globeScale = useSpring(globeSize, { stiffness: 100, damping: 26, restDelta: .005 });

  // Tie the handoff to actual section geometry, not page-length percentages.
  // The discovery sample has its own sphere. The background sphere appears
  // when the AI section begins, as the previous local sphere moves out of the focal area.
  // Cache normal-flow section positions. Reading four bounding rectangles on
  // every scroll tick competes with the fixed WebGL background and sticky stage.
  const syncScene = useCallback((pageY: number) => {
    const geometry = geometryRef.current;
    if (!geometry) return;
    const vh = Math.max(lite ? document.documentElement.clientHeight : window.innerHeight, 1);
    const { discoveryTop, localGlobeBottom, agentTop, finaleTop } = geometry;
    const departure = discoveryTop === null ? 0 : clamp01((vh - (discoveryTop - pageY)) / (vh * .65));
    // A small hysteresis avoids destroying and rebuilding the WebGL context
    // as mobile browser chrome or scrolling crosses the handoff boundary.
    if (lite) {
      const active = mobileRingsActiveRef.current ? departure < .995 : departure < .82;
      if (active !== mobileRingsActiveRef.current) {
        mobileRingsActiveRef.current = active;
        setMobileRingsActive(active);
      }
    }
    const nextRingAlpha = 1 - departure;
    const nextRingSize = 1 + departure * .18;
    if (ringAlpha.get() !== nextRingAlpha) ringAlpha.set(nextRingAlpha);
    if (ringSize.get() !== nextRingSize) ringSize.set(nextRingSize);
    const previousGlobeGone = localGlobeBottom === null || localGlobeBottom - pageY < vh * .58;
    const entering = agentTop === null ? 0 : clamp01((vh * .96 - (agentTop - pageY)) / (vh * .64));
    const leaving = finaleTop === null ? 0 : clamp01((vh * .8 - (finaleTop - pageY)) / (vh * .75));
    const nextGlobeAlpha = entering * (1 - leaving) * (lite ? .65 : .96);
    const nextGlobeSize = .58 + entering * (lite ? .37 : .52);
    if (globeAlpha.get() !== nextGlobeAlpha) globeAlpha.set(nextGlobeAlpha);
    if (globeSize.get() !== nextGlobeSize) globeSize.set(nextGlobeSize);
    const next = departure < .98 ? "rings" : agentTop !== null && agentTop - pageY < vh * .96 && previousGlobeGone && leaving < .98 ? "globe" : "none";
    if (next !== sceneRef.current) {
      sceneRef.current = next;
      setScene(next);
    }
  }, [ringAlpha, ringSize, globeAlpha, globeSize, lite]);

  useMotionValueEvent(scrollY, "change", syncScene);
  useEffect(() => {
    let frame = 0;
    let alive = true;
    const ids = ["hero-demo", "discovery-globe", "ai-agent", "cinematic-finale"] as const;
    const measure = () => {
      frame = 0;
      const pageY = window.scrollY;
      const rects = ids.map(id => document.getElementById(id)?.getBoundingClientRect());
      geometryRef.current = {
        discoveryTop: rects[0] ? rects[0].top + pageY : null,
        localGlobeBottom: rects[1] ? rects[1].bottom + pageY : null,
        agentTop: rects[2] ? rects[2].top + pageY : null,
        finaleTop: rects[3] ? rects[3].top + pageY : null,
      };
      syncScene(pageY);
    };
    const scheduleMeasure = () => {
      if (alive && !frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    window.addEventListener("load", scheduleMeasure);
    const observer = new ResizeObserver(scheduleMeasure);
    observer.observe(document.body);
    const relevantSections = [...ids, "use-cases", "home"];
    for (const id of relevantSections) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    void document.fonts?.ready.then(scheduleMeasure);
    return () => {
      alive = false;
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("load", scheduleMeasure);
    };
  }, [syncScene]);

  if (lite) return (
    <div aria-hidden="true" className="leadgen-lite-scene pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050811]">
      <motion.div className="absolute inset-0 overflow-hidden" style={{ opacity: ringAlpha }}>
        <div className="leadgen-mobile-hero-light absolute inset-0" />
        {ready && mobileRingsActive && (reduced || mobileRingsFailed
          ? <MobileCinematicFallback kind="rings" reduced={reduced} />
          : <MobileHeroRings onUnavailable={failMobileRings} />)}
      </motion.div>
      <motion.div className="absolute inset-0 flex items-center justify-center" style={{ opacity: globeAlpha }}>
        <div className="leadgen-lite-globe" />
      </motion.div>
    </div>
  );
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050811]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(29,85,124,0.16)_0%,rgba(31,64,124,0.12)_38%,transparent_72%)]" />
      {scene === "rings" && !reduced && (
        <motion.div className="pointer-events-none absolute inset-0 origin-center" style={{ opacity: ringAlpha, scale: ringSize }}>
          <MagicRings color="#7CC2EA" colorTwo="#3E6BB0" motion="ripple" ringCount={lite ? 3 : 7} speed={lite ? .55 : .8} lineThickness={2} glow={1} hoverScale={1.2} clickBurst={!lite} baseRadius={.35} radiusStep={.09} expansion={.1} taper={1.5} rotation={0} spin={0} tilt={0} dispersion={0} grain={0} opacity={1} followMouse={!lite} mouseInfluence={.35} hoverIntensity={1} parallax={.05} intro theme="dark" maxDevicePixelRatio={lite ? 1 : 1.5} className="h-full w-full" style={{ width: "100%", height: "100%" }} />
        </motion.div>
      )}
      {scene === "globe" && !reduced && (
        <motion.div className="cinema-background-globe absolute inset-0 origin-center" style={{ opacity: globeOpacity, scale: globeScale }}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#2876c51c,transparent_65%)]" />
          <CrystalizedBall adaptiveResolution preset="abyss" color="#43D6FF" theme="dark" size={lite ? .83 : .87} interactive hoverStrength={1} particleCount={lite ? 2600 : 9500} speed={lite ? .52 : 1.1} dustSpeed={lite ? .5 : 1} glow={.8} flares={.75} haze={.32} sway={10} className="h-full w-full" />
        </motion.div>
      )}
      {scene === "globe" && reduced && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#1a46794d,transparent_60%)]" />}
      <div className="absolute inset-0 cinematic-scanlines opacity-[0.025]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_30%,rgba(5,8,17,0.1)_65%,rgba(5,8,17,0.4)_100%)]" />
    </div>
  );
}
