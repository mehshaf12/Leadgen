// Geometry in CSS pixels. One scheduler owns the canvases and their lifetime.
type Pair = [number, number];
type Ctx = CanvasRenderingContext2D;
const saturate = (n: number) => Math.max(0, Math.min(n, 1));
const smooth = (n: number) => saturate(n) ** 2 * (3 - 2 * saturate(n));
const TAU = Math.PI * 2;

function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number, cap: number) {
  const ratio = Math.min(devicePixelRatio || 1, cap, Math.sqrt(2600000 / (width * height)));
  const w = Math.max(1, Math.round(width * ratio));
  const h = Math.max(1, Math.round(height * ratio));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
  }
  return ctx;
}

function drawBlocks(ctx: Ctx, w: number, h: number, progress: number, seed: number, pins: HTMLElement[]) {
  // A small axonometric street model, intentionally illustrative rather than geodata.
  const c = Math.min(w * .195, h * .235) * (.78 + .22 * smooth(progress));
  const pitch = .46 + (1 - progress) * .15;
  const project = (x: number, y: number, z = 0): Pair =>
    [w * .5 + (x - y) * c * .86, h * .56 + ((x + y) * pitch - z) * c];
  const random = (n: number) => {
    const v = Math.sin(n * 17.47 + seed * 34.61) * 3181.73;
    return v - Math.floor(v);
  };
  const poly = (points: Pair[], fill: string, stroke?: string) => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.lineWidth = .6; ctx.strokeStyle = stroke; ctx.stroke() }
  };
  const plane = (x: number, y: number, z: number, dx: number, dy: number, color: string, edge?: string) =>
    poly([project(x, y, z), project(x + dx, y, z), project(x + dx, y + dy, z), project(x, y + dy, z)], color, edge);

  function block(x: number, y: number, z: number, dx: number, dy: number, height: number,
    colors: string[], windows = false) {
    const top = z + height;
    const front = (a: number, b: number, l: number, r: number) => [
      project(x + a, y + dy, l), project(x + b, y + dy, l), project(x + b, y + dy, r), project(x + a, y + dy, r)];
    const side = (a: number, b: number, l: number, r: number) => [
      project(x + dx, y + a, l), project(x + dx, y + b, l), project(x + dx, y + b, r), project(x + dx, y + a, r)];
    poly(front(0, dx, z, top), colors[1]);
    poly(side(0, dy, z, top), colors[2]);
    plane(x, y, top, dx, dy, colors[0], "#192F4C28");
    if (!windows || height < .12) return;
    const stories = Math.floor(height / .092);
    for (let i = 0; i < stories; i++) {
      const level = top - .07 - i * .092;
      if (dx > .24) {
        poly(front(.019, dx - .019, level, level + .038), "#43587588");
        poly(side(.018, dy - .018, level, level + .038), "#43587585");
      } else {
        for (let n = .03; n < dx - .03; n += .065)
          poly(front(n, n + .032, level, level + .047), "#43587570");
      }
    }
  }
  function tree(x: number, y: number, s: number) {
    const [tx, ty] = project(x, y, .02);
    ctx.fillStyle = "#2e441c33";
    ctx.beginPath(); ctx.ellipse(tx + c * .043, ty, c * s * 1.5, c * s * .5, -.24, 0, TAU); ctx.fill();
    ctx.fillStyle = "#7b735a";
    ctx.fillRect(tx - .006 * c, ty - c * s * 1.5, c * .012, c * s * 1.5);
    const cy = ty - 1.6 * c * s;
    ctx.fillStyle = "#487CAA";
    ctx.beginPath(); ctx.ellipse(tx, cy, c * s, c * s * 1.33, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#83B5E2";
    ctx.beginPath(); ctx.ellipse(tx - c * s * .27, cy - c * s * .19, c * s * .74, c * s * 1.07, .25, 0, TAU); ctx.fill();
  }
  const parcels: { i: number; j: number; pin: number; park: boolean; rise: number; id: number }[] = [];
  const rooftops: Pair[] = [];
  const anchors = [[-1, 1], [0, -1], [1, 1]];
  const paper = ["#F9FBFF", "#B7C9DD", "#91A9C1"];
  const stone = ["#E1EAF7", "#B7C9DD", "#91A9C1"];
  const coral = ["#B7EFFF", "#90E6FF", "#2369AD"];
  const ink = ["#627491", "#425476", "#233B5B"];
  const water = "#B5D4FF";
  ctx.fillStyle = "#B5D4FF"; ctx.fillRect(0, 0, w, h);
  plane(-2.46, -12, 0, .92, 24, water);
  for (let d = 0; d < 80; d++)plane(-2.43 + random(5 * d) * .81, random(17 * d) * 12 - 6, 0, .009, .17, "#E4F0FF69");
  // Quays and bridges.
  for (const v of [-2.47, -1.54]) plane(v, -12, .02, .055, 24, "#E9F1FD");
  for (const y of [-3.5, -.5, 2.5]) {
    plane(-2.52, y - .13, .02, 1.04, .39, "#405E8142");
    plane(-2.52, y - .14, .045, 1.04, .28, "#E4EFFB");
    plane(-2.52, y - .096, .05, 1.04, .19, "#B5D4FF");
    plane(-2.52, y, .05, 1.04, .009, "#F2F6FF");
  }
  const range = Math.min(11, Math.ceil(Math.max(w, h) / c) + 2);
  for (let depth = -range; depth <= range; depth++) {
    for (let i = -range; i <= range; i++) {
      const j = depth - i;
      if (i === -2) continue;
      const [a, b] = project(i, j);
      if (a < -c || a > w + c || b < -c || b > h + 2 * c) continue;
      const id = (i + 20) * 73 + j + 30;
      const pin = anchors.findIndex(([u, v]) => i === u && j === v);
      const rise = smooth((progress - .17 * random(id) - .026 * (depth + 5)) * 1.86);
      const park = pin < 0 && (random(id + 239) > .8 || (i === 0 && j === 1));
      parcels.push({ i, j, pin, park, rise, id });
      plane(i - .417, j - .417, .012, .834, .834, park ? "#A7C8EE" : "#E1EAF7", "#91A9C1");
      if (park) {
        plane(i - .36, j - .055, .015, .72, .11, "#E1EAF7");
        plane(i - .05, j - .38, .015, .1, .76, "#E1EAF7");
      }
      for (let n = 0; n < 4; n++) {
        plane(i + .48, j - .35 + n * .21, .01, .009, .092, "#F7FAFF");
        plane(i - .38 + n * .023, j + .414, .01, .012, .111, "#F7FAFF");
      }
      if (random(id + 44) > .48) block(i + .438, j - .31, .015, .035, .09, .028, random(id) > .7 ? coral : ink);
    }
  }
  for (const { i, j, pin, park, rise, id } of parcels) {
    if (park) {
      for (let k = 0; k < 12; k++)tree(i + random(id * 6 + k) * .67 - .34, j + (k - 5.5) * .062, .034 + random(k * 8 + id) * .034);
      continue;
    }
    const landmark = pin >= 0;
    const high = (!landmark && random(id + 80) > .79 && i + j < 0);
    const pair = landmark || high ? 1 : 2;
    for (let m = 0; m < pair; m++) {
      const x = i - (pair === 1 ? .286 : .33) + m * .36;
      const y = j - .285;
      const dx = pair === 1 ? .57 : .277;
      const dy = landmark ? .56 : .39 + random(id + 23 + m) * .19;
      const height = (landmark ? .5 : high ? .76 + random(id) * .65 : .15 + .4 * random(id + 407 + m)) * rise + .028;
      const tones = landmark ? coral : random(id + m * 43) > .5 ? paper : stone;
      const right = x + dx, front = y + dy, shadow = height * .54;
      poly([project(x, front), project(right, front), project(right + shadow, front - shadow * .38),
      project(right + shadow, y - shadow * .4), project(right, y)], "#192F4C24");
      block(x, y, .016, dx, dy, height, tones, true);
      const top = height + .016;
      plane(x + .025, y + .025, top + .001, dx - .05, dy - .05, landmark ? "#90E6FF" : "#E1EAF7", "#AFBBCE");
      if (landmark) {
        block(x + .06, y + .07, top, .16, .11, .034, paper);
        for (let n = 0; n < 4; n++)plane(x + .28 + n * .055, y + .055, top + .012, .047, .18, "#435875");
        const [px, py] = project(i, j, top + .05);
        rooftops[pin] = [px, py];
        const pinEl = pins[pin];
        if (pinEl) {
          pinEl.style.left = px + "px"; pinEl.style.top = py + "px";
        }
      } else {
        block(x + .045, y + .05, top, dx * .42, .12, .044, stone);
        if (high) block(x + .11, y + .23, top, .34, .16, .09, paper);
      }
    }
    for (let k = 0; k < (landmark ? 4 : 2); k++)tree(i - .3 + k * .18, j + .335, .04 + random(k + id) * .018);
  }
  return { rooftops, c };
}

type MapCache = {
  key: string;
  tile: HTMLCanvasElement;
  geometry: ReturnType<typeof drawBlocks>;
};

function paperCity(ctx: Ctx, w: number, h: number, progress: number, seed: number, pins: HTMLElement[],
  cache?: { current?: MapCache }) {
  // Once the roofs settle, reuse one bitmap while the route draws and unwinds.
  const frozen = cache && progress >= .7;
  const key = frozen ? [w, h, ctx.canvas.width, ctx.canvas.height, seed].join("/") : "";
  let geometry: ReturnType<typeof drawBlocks>;
  if (frozen && cache.current?.key === key) {
    geometry = cache.current.geometry;
    ctx.drawImage(cache.current.tile, 0, 0, w, h);
    geometry.rooftops.forEach(([px,py],i) => {
      if (!pins[i]) return;
      pins[i].style.left = px + "px";
      pins[i].style.top = py + "px";
    });
  } else {
    geometry = drawBlocks(ctx, w, h, Math.min(1,progress/.7), seed, pins);
    if (frozen) {
      const tile = document.createElement("canvas");
      tile.width = ctx.canvas.width;
      tile.height = ctx.canvas.height;
      const base = tile.getContext("2d");
      if (base) {
        base.drawImage(ctx.canvas, 0, 0);
        cache.current = {key, tile, geometry};
      }
    }
  }
  const { rooftops, c } = geometry;
  // The two arcs track the same projected rooftops as the clickable pins.
  if (progress > .70 && rooftops.length === 3) {
    const travel = smooth((progress - .70) / .30) * 2;
    ctx.save();
    ctx.lineCap = "round";
    for (let leg = 0; leg < travel; leg++) {
      const [x0, y0] = rooftops[leg === 0 ? 0 : 2];
      const [x1, y1] = rooftops[leg === 0 ? 2 : 1];
      const bendX = leg === 0 ? x0 + c * .38 : x1 + c * .74;
      const bendY = leg === 0 ? y1 + c * .44 : y0 - c * .12;
      const t = Math.min(1, travel - leg);
      const u = 1 - t;
      const x = u * u * x0 + 2 * u * t * bendX + t * t * x1;
      const y = u * u * y0 + 2 * u * t * bendY + t * t * y1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(u * x0 + t * bendX, u * y0 + t * bendY, x, y);
      ctx.setLineDash([]);
      ctx.strokeStyle = "#F1F6FFc9";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "#070E1C";
      ctx.stroke();
      if (t < 1) {
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, TAU);
        ctx.fillStyle = "#90E6FF";
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// Only deliberate sideways drags on the open map change city. Pins keep their own tap targets.
function cityGestures(street: HTMLElement, map: HTMLElement) {
  let start: { id: number; x: number; y: number } | undefined;
  const down = (event: PointerEvent) => {
    start = undefined;
    if (event.pointerType !== "touch" || !event.isPrimary || event.target !== map) return;
    if (event.clientX < 22 || event.clientX > window.innerWidth - 22) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const cancel = () => { start = undefined; };
  const up = (event: PointerEvent) => {
    const first = start;
    cancel();
    if (!first || event.pointerId !== first.id) return;
    const dx = event.clientX - first.x;
    if (Math.abs(dx) < 54 || Math.abs(dx) < 1.65 * Math.abs(event.clientY - first.y)) return;
    const tabs = Array.from(street.querySelectorAll<HTMLButtonElement>(".coast-tab"));
    const active = tabs.findIndex(button => button.getAttribute("aria-pressed") === "true");
    if (active >= 0) tabs[(active + (dx < 0 ? 1 : -1) + tabs.length) % tabs.length].click();
  };
  map.addEventListener("pointerdown", down, { passive: true });
  map.addEventListener("pointerup", up, { passive: true });
  map.addEventListener("pointercancel", cancel);
  return () => {
    map.removeEventListener("pointerdown", down);
    map.removeEventListener("pointerup", up);
    map.removeEventListener("pointercancel", cancel);
  };
}


// Use one observer and one rAF loop. DOM writes only target the visible scenes.
export function mountAtlas(root: HTMLElement) {
  const city = root.querySelector<HTMLCanvasElement>(".atlas-map canvas");
  const street = root.querySelector<HTMLElement>(".atlas-street");
  const file = root.querySelector<HTMLElement>(".atlas-dispatch");
  const end = root.querySelector<HTMLElement>(".atlas-end");
  if (!city || !street || !file || !end) return;
  const detachGestures = city.parentElement ? cityGestures(street, city.parentElement) : undefined;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width: 767px), (pointer: coarse)");
  const cache: { current?: MapCache } = {};
  const visible = new Set<Element>();
  let raf = 0, last = 0, lastMap = "", dirty = true;
  let x = .5, y = .5, tx = .5, ty = .5;
  const wake = () => {
    if (!raf && !document.hidden && visible.size) raf = requestAnimationFrame(paint);
  };
  const invalidate = () => { dirty = true; wake() };
  const pointer = (e: PointerEvent) => {
    if (!visible.size || compact.matches || e.pointerType !== "mouse" || reduced.matches) return;
    tx = e.clientX / window.innerWidth; ty = e.clientY / window.innerHeight;
    wake();
  };
  const observer = new IntersectionObserver(changes => {
    for (const change of changes) {
      if (change.isIntersecting) visible.add(change.target);
      else { visible.delete(change.target); if (change.target === street) cache.current = undefined; }
    }
    invalidate();
  }, { rootMargin: "64px 0px" });
  const sizes = new ResizeObserver(invalidate);
  for (const node of [street, file, end]) {
    observer.observe(node); sizes.observe(node);
  }
  const update = new MutationObserver(invalidate);
  update.observe(street, { attributes: true, attributeFilter: ["data-city"] });
  update.observe(file, { childList: true, subtree: true });
  const progressOf = (el: HTMLElement, fraction: number) => {
    const bounds = el.getBoundingClientRect();
    return saturate((innerHeight - bounds.top) / (innerHeight + bounds.height * fraction));
  };
  function paint(now: number) {
    raf = 0;
    if (!visible.size || document.hidden) return;
    const still = reduced.matches;
    const drift = Math.abs(tx - x) + Math.abs(ty - y);
    if (!dirty && drift < .002) return;
    const dt = Math.min(50, now - last);
    if (!still && (compact.matches || !dirty) && dt < (compact.matches ? 32 : 30)) { wake(); return }
    last = now;
    x += (tx - x) * .12; y += (ty - y) * .12;
    if (visible.has(street!)) {
      const bounds = street!.getBoundingClientRect();
      const pinDistance = Math.max(0, bounds.height - innerHeight);
      const travel = (innerHeight * .86 - bounds.top) / (innerHeight * .86 + Math.max(innerHeight * .23, pinDistance));
      const frames = compact.matches ? 48 : 96;
      const progress = still ? 1 : Math.round(saturate(travel) * frames) / frames;
      const w = city!.clientWidth, h = city!.clientHeight;
      const seed = Number(street!.dataset.city ?? 0);
      const key = [w, h, seed, progress].join("/");
      if (key !== lastMap && w && h) {
        const ctx = fitCanvas(city!, w, h, compact.matches ? 1.4 : 2);
        if (ctx) paperCity(ctx, w, h, progress, seed, Array.from(street!.querySelectorAll<HTMLElement>(".atlas-pin")), cache);
        lastMap = key;
      }
      street!.style.setProperty("--rise", String(progress));
      street!.style.setProperty("--look-x", still ? "0deg" : ((x - .5) * -3).toFixed(2) + "deg");
      street!.style.setProperty("--look-y", still ? "0deg" : ((y - .5) * 3).toFixed(2) + "deg");
    }
    if (visible.has(file!)) {
      const r = file!.getBoundingClientRect();
      const range = Math.max(1, r.height - innerHeight);
      const travel = still ? 1 : saturate((innerHeight * .48 - r.top) / (innerHeight * .45 + range * .84));
      file!.style.setProperty("--close", String(smooth((travel - .48) / .52)));
      file!.style.setProperty("--float", String(smooth(travel)));
      file!.querySelectorAll<HTMLElement>(".atlas-sheet").forEach((sheet, i) => {
        const p = still ? 1 : smooth((travel - i * .11) / .66);
        sheet.style.setProperty("--tuck", String(p));
      });
      file!.style.setProperty("--tilt", still ? "0deg" : ((x - .5) * 9).toFixed(2) + "deg");
    }
    if (visible.has(end!)) {
      const p = still ? 1 : smooth((progressOf(end!, 0) - .16) / .78);
      end!.style.setProperty("--arrive", String(p));
    }
    dirty = false;
    if (!still && drift > .002 && (visible.has(street!) || visible.has(file!))) wake();
  }
  const onVisibility = () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0 }
    else invalidate();
  };
  window.addEventListener("scroll", invalidate, { passive: true });
  window.addEventListener("resize", invalidate);
  window.addEventListener("pointermove", pointer, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  reduced.addEventListener("change", invalidate);
  return () => {
    cancelAnimationFrame(raf);
    detachGestures?.();
    sizes.disconnect(); observer.disconnect(); update.disconnect();
    window.removeEventListener("scroll", invalidate);
    window.removeEventListener("resize", invalidate);
    window.removeEventListener("pointermove", pointer);
    document.removeEventListener("visibilitychange", onVisibility);
    reduced.removeEventListener("change", invalidate);
  };
}

