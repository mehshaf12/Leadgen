"use client";

import { useState, useEffect, useRef } from "react";
import { AnalyticsChoice } from "@/components/site-analytics";
import Link from "next/link";
import { useLiteLanding } from "./use-lite-landing";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { ProspectResources } from "./prospect-resources";
import Hero from "@/components/marketing/hero";
import WarpText from "@/components/ui/warp-text";
import SceneBackground from "@/components/marketing/scene-background";
import { NavBar } from "@/components/marketing/nav-bar";
import { ProductMetrics, AgentShowcase, type PlatformMetrics } from "@/components/marketing/cinematic-agent";
import { CityFinder, Dispatch, Echoes, Signature } from "./atlas-scenes";
import { SearchBridge } from "./search-bridge";
import { mountAtlas } from "./atlas-motion";
import { SAMPLES } from "./sample-markets";
import { DiscoveryWorkflow } from "@/components/marketing/discovery-workflow";
import { UseCasesSection } from "@/components/marketing/use-cases-section";

interface LandingPageProps { isAuthenticated?: boolean; metrics?: PlatformMetrics | null }

// Same spring and gradient as the About page, without React state on scroll.
function HomeScrollProgress() {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.3 });

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] origin-left"
      style={{ scaleX: reduced ? scrollYProgress : smoothProgress, background: "var(--gradient-signature)" }}
    />
  );
}

export function LandingPage({ isAuthenticated = false, metrics = null }: LandingPageProps) {
  const reduced = useReducedMotion();
  const [market, setMarket] = useState(0);
  const lite = useLiteLanding();
  const [active, inspect] = useState(0);
  const [records, setRecords] = useState(SAMPLES[0].records);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (root.current) return mountAtlas(root.current);
  }, []);
  function changeCity(index: number) {
    setMarket(index);
    inspect(0);
    setRecords(SAMPLES[index].records);
  }
  return (
    <>
      <HomeScrollProgress />
      <SceneBackground />
      <div id="home" ref={root} className="atlas leadgen-landing midnight-marketing midnight-editorial relative z-10 min-h-full text-[#F1F6FF]">
        <NavBar isAuthenticated={isAuthenticated} />
        <SearchBridge isAuthenticated={isAuthenticated} />
        <Hero isAuthenticated={isAuthenticated} />

        <CityFinder index={market} active={active} changeCity={changeCity} inspect={inspect} />
        <ProductMetrics metrics={metrics} />

        <DiscoveryWorkflow sampleIndex={market} onMarket={changeCity} inspected={active} onShortlist={setRecords} />
        <AgentShowcase key={"assistant-" + market} inspected={active} market={SAMPLES[market]} isAuthenticated={isAuthenticated} />

        <div className="midnight-use-cases"><UseCasesSection /></div>

        <Dispatch market={SAMPLES[market]} records={records} />

        <ProspectResources />

        <section id="cinematic-finale" className="atlas-end midnight-final-section relative overflow-hidden border-y border-[#8E9EB6]/25 px-4 py-12 sm:px-6 lg:py-28">
          <Echoes />
          <div className="midnight-final-panel relative mx-auto max-w-[1100px] px-4 py-8 text-center sm:px-10 sm:py-20">
            <motion.div initial={reduced || lite ? false : { opacity: 0, y: 35, filter: "blur(9px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }} viewport={{ once: lite, amount: .15 }} transition={{ duration: 0.6 }}>
              <h2 className="sr-only">Who will you call first?</h2>
              <div className="midnight-warp-stage relative mx-auto w-full max-w-[950px]">
                <div aria-hidden="true" className="midnight-warp-aura pointer-events-none absolute inset-0" />
                {lite ? <div aria-hidden="true" className="relative mx-auto flex min-h-[145px] max-w-full items-center justify-center font-display text-[clamp(2.2rem,8vw,4rem)] leading-tight text-[#F1F6FF]">Who will you call first?</div> : <WarpText
                  text="Who will you call first?"
                  color="#F1F6FF"
                  fontFamily="var(--font-display), Georgia, serif"
                  fontWeight={400}
                  fontSize="clamp(2.4rem, 6.4vw, 6.4rem)"
                  letterSpacing="-0.015em"
                  warpStrength={0.12}
                  warpScale={1.9}
                  speed={0.43}
                  pointerInfluence={0.64}
                  pointerStrength={0.64}
                  refraction={0.016}
                  ripple
                  style={{ width: "100%", height: "clamp(145px, 21vw, 245px)", minHeight: "145px" }}
                />}
              </div>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[#ACBDD3] sm:text-base">Start with a city and the kind of business you want to reach.</p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <motion.div whileHover={reduced ? undefined : { y: -3 }} whileTap={{ scale: 0.97 }}><Link href={isAuthenticated ? "/dashboard" : "/register"} className="midnight-primary-button inline-flex min-h-12 w-full items-center justify-center gap-3 px-7 text-sm font-semibold sm:w-auto">{isAuthenticated ? "Find businesses" : "Create your account"}<ArrowUpRight className="size-4" /></Link></motion.div>
                <Link href="#explore" className="inline-flex min-h-12 items-center gap-2 px-5 text-sm text-[#D6E2F2] underline-offset-4 transition-colors hover:text-[#90E6FF] hover:underline">Try another city <ChevronRight className="size-4" /></Link>
              </div>
            </motion.div>
          </div>
        </section>

        <footer className="atlas-foot">
          <Signature />
          <nav aria-label="Lead generation guides" className="flex flex-wrap justify-center gap-x-6 gap-y-3 py-6 text-sm text-[#b7cbdc]">
            <Link href="/find-businesses">Business search</Link>
            <Link href="/find-businesses-without-websites">Find businesses without websites</Link>
            <Link href="/lead-generation-for-freelancers">For freelancers</Link>
            <Link href="/lead-generation-for-agencies">For agencies</Link>
            <Link href="/how-to-find-web-design-clients">Web design clients</Link>
          </nav>
          <AnalyticsChoice />
          <div className="mx-auto flex max-w-[1380px] flex-col items-center justify-between gap-4 border-t border-[#435875]/30 pt-6 text-center sm:flex-row sm:text-left">
            <Link href="/about">About developer</Link>
            <p className="text-xs text-[#ACBDD3]">© {new Date().getFullYear()} LeadGen by Mehshaf Kamran.</p>
            <Link href="#home" className="group inline-flex items-center gap-2 text-xs text-[#D6E2F2] transition-colors hover:text-[#90E6FF]">Back to top <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" /></Link>
          </div>
        </footer>
      </div>
    </>
  );
}
