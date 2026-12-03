"use client";

import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import MagicRings from "./MagicRings";
import CrystalizedBall from "./CrystalizedBall";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export default function SceneBackground() {
  const { scrollY } = useScroll();
  const reduced = Boolean(useReducedMotion());
  const [lite, setLite] = useState(true);
  const [scene, setScene] = useState<"rings" | "globe" | "none">("rings");
  const ringAlpha = useMotionValue(1);
  const ringSize = useMotionValue(1);
  const globeAlpha = useMotionValue(0);
  const globeSize = useMotionValue(.55);
  const globeOpacity = useSpring(globeAlpha, { stiffness: 110, damping: 28, restDelta: .005 });
  const globeScale = useSpring(globeSize, { stiffness: 100, damping: 26, restDelta: .005 });

  // Tie the handoff to actual section geometry, not page-length percentages.
  // The discovery sample has its own sphere. The background sphere appears
  // when the AI section begins, as the previous local sphere moves out of the focal area.
  const syncScene = useCallback(() => {
    const vh = Math.max(window.innerHeight, 1);
    const discovery = document.getElementById("hero-demo")?.getBoundingClientRect();
    const localGlobe = document.getElementById("discovery-globe")?.getBoundingClientRect();
    const agent = document.getElementById("ai-agent")?.getBoundingClientRect();
    const finale = document.getElementById("cinematic-finale")?.getBoundingClientRect();
    const departure = discovery ? clamp01((vh - discovery.top) / (vh * .65)) : 0;
    ringAlpha.set(1 - departure);
    ringSize.set(1 + departure * .18);
    const previousGlobeGone = !localGlobe || localGlobe.bottom < vh * .58;
    const entering = agent ? clamp01((vh * .96 - agent.top) / (vh * .64)) : 0;
    const leaving = finale ? clamp01((vh * .8 - finale.top) / (vh * .75)) : 0;
    globeAlpha.set(entering * (1 - leaving) * (lite ? .65 : .96));
    globeSize.set(.58 + entering * (lite ? .37 : .52));
    const next = departure < .98 ? "rings" : agent && agent.top < vh * .96 && previousGlobeGone && leaving < .98 ? "globe" : "none";
    setScene(old => old === next ? old : next);
  }, [ringAlpha, ringSize, globeAlpha, globeSize, lite]);

  useMotionValueEvent(scrollY, "change", syncScene);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px), (prefers-reduced-motion: reduce)");
    const update = () => setLite(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    syncScene();
    window.addEventListener("resize", syncScene, { passive: true });
    const observer = new ResizeObserver(syncScene);
    observer.observe(document.body);
    return () => { observer.disconnect(); window.removeEventListener("resize", syncScene); };
  }, [syncScene]);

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
          <CrystalizedBall preset="abyss" color="#43D6FF" theme="dark" size={lite ? .83 : .87} interactive hoverStrength={1} particleCount={lite ? 2600 : 9500} speed={lite ? .52 : 1.1} dustSpeed={lite ? .5 : 1} glow={.8} flares={.75} haze={.32} sway={10} className="h-full w-full" />
        </motion.div>
      )}
      {scene === "globe" && reduced && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#1a46794d,transparent_60%)]" />}
      <div className="absolute inset-0 cinematic-scanlines opacity-[0.025]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_30%,rgba(5,8,17,0.1)_65%,rgba(5,8,17,0.4)_100%)]" />
    </div>
  );
}
