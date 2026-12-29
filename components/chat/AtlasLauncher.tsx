import { useEffect, useRef } from "react";
import styles from "./atlas-launcher.module.css";

export function AtlasLauncher({ onOpen }: { onOpen: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const map = new Image();
    const points: number[][] = [];
    const rad = Math.PI / 180;
    let angle = -23 * rad, frame = 0, previous = 0;

    // Sample the homepage land mask once. Store Cartesian coordinates on a sphere.
    function locate(lat: number, lon: number) {
      const r = Math.cos(lat * rad);
      return [r * Math.sin(lon * rad), Math.sin(lat * rad), r * Math.cos(lon * rad)];
    }
    const pins = [locate(32, 35), locate(39, -91), locate(31, 121)];
    function draw() {
      if (!ctx) return;
      ctx.setTransform(3, 0, 0, 3, 96, 96);
      ctx.clearRect(-32, -32, 64, 64);
      const c = Math.cos(angle), s = Math.sin(angle);
      ctx.fillStyle = "#76edff";
      ctx.beginPath();
      for (const [a,b,d] of points) {
        const z = d*c-a*s;
        if (z <= 0) continue;
        const x = 30*(a*c+d*s), y = 30*(.24*z-.971*b);
        const radius = .24 + .57*z;
        ctx.moveTo(x+radius,y);
        ctx.arc(x,y,radius,0,2*Math.PI);
      }
      ctx.fill();
      for (const [a,b,d] of pins) {
        const z = d*c-a*s;
        if (z < .28) continue;
        ctx.save();
        ctx.globalAlpha = Math.min(1,(z-.28)*4);
        ctx.translate(30*(a*c+d*s),30*(.24*z-.971*b));
        ctx.strokeStyle = "#ffb69b";
        ctx.lineWidth = .8;
        ctx.beginPath();
        ctx.ellipse(0,0,5,2,0,0,Math.PI*2);
        ctx.stroke();
        ctx.fillStyle = "#ff7956";
        ctx.beginPath();
        ctx.moveTo(0,0);
        ctx.bezierCurveTo(-14,-16,14,-16,0,0);
        ctx.fill();
        ctx.fillStyle = "#fff6e9";
        ctx.beginPath();
        ctx.arc(0,-7,2,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
      }
    }
    function tick(now: number) {
      if (previous) angle += Math.min(now-previous,64)*Math.PI/15000;
      previous = now;
      draw();
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      previous = 0;
      draw();
      if (points.length && !motion.matches && !document.hidden)
        frame = requestAnimationFrame(tick);
    }
    map.onload = () => {
      const mask = document.createElement("canvas");
      mask.width = 512;
      mask.height = 256;
      const m = mask.getContext("2d");
      if (!m) return;
      m.drawImage(map,0,0,512,256);
      const pixels = m.getImageData(0,0,512,256).data;
      for (let i=0;i<46;i++) {
        const v = (i+.5)/46;
        const count = Math.round(92*Math.sin(v*Math.PI));
        for (let j=0;j<count;j++) {
          const u = (j+(i%2)*.5)/count;
          if (pixels[4*(Math.floor(v*256)*512+Math.floor(u*512))]>128)
            points.push(locate(90-v*180,u*360-180));
        }
      }
      sync();
    };
    sync();
    map.src = "/folio/land.png";
    motion.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    return () => {
      map.onload = null;
      cancelAnimationFrame(frame);
      motion.removeEventListener("change",sync);
      document.removeEventListener("visibilitychange",sync);
    };
  }, []);
  return (
    <button type="button" className={styles.atlas} onClick={onOpen} aria-label="Open LeadGen AI chat">
      <canvas ref={canvas} width={192} height={192} aria-hidden="true" />
      <span aria-hidden="true">Ask LeadGen AI</span>
    </button>
  );
}
