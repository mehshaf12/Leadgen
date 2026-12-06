"use client";

import Link from "next/link";
import { useLiteLanding } from "./use-lite-landing";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import Hero from "@/components/marketing/hero";
import WarpText from "@/components/ui/warp-text";
import SceneBackground from "@/components/marketing/scene-background";
import { NavBar } from "@/components/marketing/nav-bar";
import { ProductMetrics, AgentShowcase, type PlatformMetrics } from "@/components/marketing/cinematic-agent";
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
  const lite = useLiteLanding();
  return (
    <>
      <HomeScrollProgress />
      <SceneBackground />
      <div id="home" className="leadgen-landing midnight-marketing midnight-editorial relative z-10 min-h-full text-[#E9EFF2]">
        <NavBar isAuthenticated={isAuthenticated} />
        <Hero isAuthenticated={isAuthenticated} />

        <ProductMetrics metrics={metrics} />

        <DiscoveryWorkflow />
        <AgentShowcase isAuthenticated={isAuthenticated} />

        <div className="midnight-use-cases"><UseCasesSection /></div>

        <section id="cinematic-finale" className="midnight-final-section relative overflow-hidden border-y border-[#68899D]/25 px-4 py-12 sm:px-6 lg:py-28">
          <div aria-hidden className="midnight-final-glow pointer-events-none absolute inset-0" />
          <div className="midnight-final-panel relative mx-auto max-w-[1100px] border border-[#6E8D9F]/35 bg-[#0C2027]/85 px-4 py-8 text-center sm:px-10 sm:py-20">
            <motion.div initial={reduced || lite ? false : { opacity: 0, y: 35, filter: "blur(9px)" }} whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }} viewport={{ once: lite, amount: .15 }} transition={{ duration: 0.6 }}>
              <h2 className="sr-only">Ready to fill your pipeline?</h2>
              <div className="midnight-warp-stage relative mx-auto w-full max-w-[950px]">
                <div aria-hidden="true" className="midnight-warp-aura pointer-events-none absolute inset-0" />
                {lite ? <div aria-hidden="true" className="relative mx-auto flex min-h-[145px] max-w-full items-center justify-center font-display text-[clamp(2.2rem,8vw,4rem)] leading-tight text-[#ECF8FF]">Ready to fill your pipeline?</div> : <WarpText
                  text="Ready to fill your pipeline?"
                  color="#ECF8FF"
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
              <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[#ACB8BE] sm:text-base">Find businesses, review their contact details and export your shortlist.</p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <motion.div whileHover={reduced ? undefined : { y: -3 }} whileTap={{ scale: 0.97 }}><Link href={isAuthenticated ? "/dashboard" : "/register"} className="midnight-primary-button inline-flex min-h-12 w-full items-center justify-center gap-3 px-7 text-sm font-semibold sm:w-auto">{isAuthenticated ? "Find businesses" : "Create your account"}<ArrowUpRight className="size-4" /></Link></motion.div>
                <Link href="#hero-demo" className="inline-flex min-h-12 items-center gap-2 px-5 text-sm text-[#CCD8DE] underline-offset-4 transition-colors hover:text-[#91E9FF] hover:underline">Explore the interactive sample <ChevronRight className="size-4" /></Link>
              </div>
            </motion.div>
          </div>
        </section>

        <footer className="bg-[#070E14]/75 px-4 py-7 sm:px-6">
          <div className="mx-auto flex max-w-[1380px] flex-col items-center justify-between gap-4 border-t border-[#677F8E]/30 pt-6 text-center sm:flex-row sm:text-left">
            <Link href="/" className="font-display text-2xl text-[#E9EFF2]">Lead<span className="text-[#91E9FF]">Gen</span></Link>
            <p className="text-xs text-[#8FA0AA]">© {new Date().getFullYear()} LeadGen.</p>
            <Link href="#home" className="group inline-flex items-center gap-2 text-xs text-[#BACCD5] transition-colors hover:text-[#91E9FF]">Back to top <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" /></Link>
          </div>
        </footer>
      </div>
    </>
  );
}
