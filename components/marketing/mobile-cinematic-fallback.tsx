"use client";

import { useEffect, useRef } from "react";
import { useHeroHoldOnly } from "@/lib/hero-interaction";

// Same cyan ripple/particle-sphere visual vocabulary on devices without WebGL.
// This is a fallback, not another renderer running behind a working shader.
export function MobileCinematicFallback({ kind, reduced = false }: { kind: "rings" | "globe"; reduced?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const holding = useHeroHoldOnly();
  const speedRef = useRef(holding ? 2.1 : 1);
  speedRef.current = holding ? 2.1 : 1;
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !ctx) return;
    let frame = 0, last = 0, lastDraw = 0, clock = .4;
    let visible = false, disposed = false;
    const count = 640;
    const points = Array.from({ length: count }, (_, i) => {
      const y = 1 - 2 * (i + .5) / count;
      const radius = Math.sqrt(1 - y * y);
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
    });
    function draw() {
      const w = canvas!.width, h = canvas!.height, unit = Math.min(w, h);
      ctx!.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      if (kind === "rings") {
        for (let i = 0; i < 4; i++) {
          const phase = ((clock / 3.6 + i / 4) % 1 + 1) % 1;
          const r = unit * (.35 + phase * .49);
          const opacity = Math.min(1, phase / .15, (1 - phase) / .25) * .8;
          for (const [width, alpha] of [[20, .025], [10, .055], [4, .14], [1.6, .7]]) {
            ctx!.beginPath(); ctx!.arc(cx, cy, r, 0, Math.PI * 2);
            ctx!.strokeStyle = `rgba(${Math.round(118 - phase * 48)},${Math.round(200 - phase * 52)},244,${alpha * opacity})`;
            ctx!.lineWidth = width; ctx!.stroke();
          }
        }
      } else {
        const r = unit * .395;
        const gradient = ctx!.createRadialGradient(cx, cy, r * .70, cx, cy, r * 1.22);
        gradient.addColorStop(0, "rgba(12,53,79,.04)"); gradient.addColorStop(.54, "rgba(72,198,246,.18)"); gradient.addColorStop(.70, "rgba(95,218,255,.29)"); gradient.addColorStop(1, "rgba(32,130,212,0)");
        ctx!.fillStyle = gradient; ctx!.beginPath(); ctx!.arc(cx, cy, r * 1.22, 0, Math.PI * 2); ctx!.fill();
        const angle = clock * .42, c = Math.cos(angle), s = Math.sin(angle);
        for (const [x,y,z] of points) {
          const px = x*c + z*s, depth = z*c-x*s;
          const alpha = depth > 0 ? .25 + depth * .47 : .075;
          ctx!.fillStyle = `rgba(123,218,255,${alpha})`;
          ctx!.fillRect(cx + px*r, cy + y*r, depth > 0 ? 1.4 : .85, depth > 0 ? 1.4 : .85);
        }
        ctx!.beginPath(); ctx!.arc(cx, cy, r, 0, Math.PI * 2); ctx!.strokeStyle = "rgba(153,231,255,.7)"; ctx!.lineWidth = 1.2; ctx!.stroke();
      }
    }
    const stop = () => { if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; lastDraw = 0; };
    const tick = (now: number) => {
      frame = 0;
      if (disposed || !visible || document.hidden) return;
      if (!lastDraw || now - lastDraw >= 32) {
        clock += last ? Math.min(.065, (now-last)/1000) * (kind === "rings" ? speedRef.current : 1) : 0;
        last = lastDraw = now;
        draw();
      }
      if (!reduced) frame = requestAnimationFrame(tick);
    };
    const wake = () => { if (!frame && !disposed && visible && !document.hidden) frame = requestAnimationFrame(tick); };
    const resize = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth)), h = Math.max(1, Math.round(canvas.clientHeight));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (visible && !document.hidden) { draw(); wake(); }
    };
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => { visible = Boolean(entry?.isIntersecting); if (visible) { resize(); wake(); } else stop(); }); io.observe(canvas);
    const onVisibility = () => { if (document.hidden) stop(); else wake(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { disposed = true; stop(); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onVisibility); };
  }, [kind, reduced]);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 block h-full w-full" />;
}
