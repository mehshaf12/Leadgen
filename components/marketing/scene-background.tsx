"use client";

import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import CrystalizedBall from "./CrystalizedBall";
import { useLiteLanding } from "./use-lite-landing";
import { MobileCinematicFallback } from "./mobile-cinematic-fallback";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

type SceneGeometry = {
  localGlobeBottom: number | null;
  agentTop: number | null;
  finaleTop: number | null;
};

export default function SceneBackground() {
  const { scrollY } = useScroll();
  const reduced = Boolean(useReducedMotion());
  const lite = useLiteLanding();
  const [globeFailed, setGlobeFailed] = useState(false);
  const failGlobe = useCallback(() => setGlobeFailed(true), []);
  const [scene, setScene] = useState<"globe" | "none">("none");
  const sceneRef = useRef<"globe" | "none">("none");
  const geometryRef = useRef<SceneGeometry | null>(null);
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
    const { localGlobeBottom, agentTop, finaleTop } = geometry;
    const previousGlobeGone = localGlobeBottom === null || localGlobeBottom - pageY < vh * .58;
    const entering = agentTop === null ? 0 : clamp01((vh * .96 - (agentTop - pageY)) / (vh * .64));
    const leaving = finaleTop === null ? 0 : clamp01((vh * .8 - (finaleTop - pageY)) / (vh * .75));
    const nextGlobeAlpha = entering * (1 - leaving) * (lite ? .65 : .96);
    const nextGlobeSize = .58 + entering * (lite ? .37 : .52);
    if (globeAlpha.get() !== nextGlobeAlpha) globeAlpha.set(nextGlobeAlpha);
    if (globeSize.get() !== nextGlobeSize) globeSize.set(nextGlobeSize);
    const next = agentTop !== null && agentTop - pageY < vh * .96 && previousGlobeGone && leaving < .98 ? "globe" : "none";
    if (next !== sceneRef.current) {
      sceneRef.current = next;
      setScene(next);
    }
  }, [globeAlpha, globeSize, lite]);

  useMotionValueEvent(scrollY, "change", syncScene);
  useEffect(() => {
    let frame = 0;
    let alive = true;
    const ids = ["discovery-globe", "ai-agent", "export"] as const;
    const measure = () => {
      frame = 0;
      const pageY = window.scrollY;
      const rects = ids.map(id => document.getElementById(id)?.getBoundingClientRect());
      geometryRef.current = {
        localGlobeBottom: rects[0] ? rects[0].bottom + pageY : null,
        agentTop: rects[1] ? rects[1].top + pageY : null,
        finaleTop: rects[2] ? rects[2].top + pageY : null,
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
    const relevantSections = [...ids, "hero-demo", "use-cases", "home"];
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
    <div aria-hidden="true" className="leadgen-lite-scene pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#070E1C]">
      <motion.div className="absolute inset-0 flex items-center justify-center" style={{ opacity: globeAlpha }}>
        {reduced ? <div className="leadgen-lite-globe" /> : scene === "globe" &&
          <div className="coast-mobile-orbit">
            {globeFailed ? <MobileCinematicFallback kind="globe" /> :
              <CrystalizedBall mobileSafe adaptiveResolution onUnavailable={failGlobe}
                preset="abyss" color="#B5D4FF" theme="dark" size={.84} particleCount={2200}
                interactive={false} intro={false} dustSpeed={.5} speed={.58} glow={.76}
                className="h-full w-full" />}
          </div>}
      </motion.div>
    </div>
  );
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#070E1C]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(57,97,147,0.16)_0%,rgba(26,51,83,0.12)_38%,transparent_72%)]" />
      {scene === "globe" && !reduced && (
        <motion.div className="cinema-background-globe absolute inset-0 origin-center" style={{ opacity: globeOpacity, scale: globeScale }}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#769CCF1c,transparent_65%)]" />
          {globeFailed ? <MobileCinematicFallback kind="globe" /> : <CrystalizedBall onUnavailable={failGlobe} adaptiveResolution preset="abyss" color="#B5D4FF" theme="dark" size={lite ? .83 : .87} interactive hoverStrength={1} particleCount={lite ? 2600 : 9500} speed={lite ? .52 : 1.1} dustSpeed={lite ? .5 : 1} glow={.8} flares={.75} haze={.32} sway={10} className="h-full w-full" />}
        </motion.div>
      )}
      {scene === "globe" && reduced && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#1A33534d,transparent_60%)]" />}
      <div className="absolute inset-0 cinematic-scanlines opacity-[0.025]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_30%,rgba(7,14,28,0.1)_65%,rgba(7,14,28,0.4)_100%)]" />
    </div>
  );
}
