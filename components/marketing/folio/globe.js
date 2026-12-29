import { cities, flights, frontMarket, xyz } from "./markets";
import { cpuRenderer, shaderRenderer } from "./renderers";
import {
  TOUCH_HOLD_DELAY_MS as HOLD_MS,
  movedBeyondHoldSlop,
} from "../../../lib/hero-touch";

/**
 * Own the canvas and animation state for one mounted hero. React renders the
 * surrounding markup once. Only the active label changes during rotation.
 * @param {HTMLElement} topArea
 */
export function mountGlobe(topArea) {
  const controller = new AbortController(),
    signal = controller.signal;
  const listen = (target, type, fn, options = {}) =>
    target.addEventListener(type, fn, { ...options, signal });
  const q = (selector) => topArea.querySelector(selector);
  // Folio. A single geographic mask, an orthographic globe and depth-clipped search paths.
  const stage = q("#planet"),
    hit = q("#spin"),
    pin = q("#pin"),
    overlay = q("#routes");
  let world = document.createElement("canvas");
  world.id = "world";
  world.setAttribute("aria-hidden", "true");
  stage.prepend(world);
  const phone = matchMedia("(max-width:940px)");
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const RAD = Math.PI / 180,
    TAU = 2 * Math.PI;
  const clamp = (a, l, h) => Math.min(h, Math.max(l, a));
  const ctx = overlay.getContext("2d");
  const camera = { x: 44 * RAD, y: 20 * RAD };
  let co, si, ct, st;
  function orient() {
    co = Math.cos(camera.x);
    si = Math.sin(camera.x);
    ct = Math.cos(camera.y);
    st = Math.sin(camera.y);
  }
  function project([x, y, z]) {
    const f = x * si + z * co;
    return [x * co - z * si, y * ct - f * st, y * st + f * ct];
  }
  function nearest(angle, from) {
    return angle - TAU * Math.round((angle - from) / TAU);
  }
  // Exact solution for a critically damped spring, even if the display misses frames.
  function spring(p, v, target, dt, k) {
    const dx = p - target,
      rate = v + dx * k,
      f = Math.exp(-k * dt);
    return [target + (dx + rate * dt) * f, (v - k * rate * dt) * f];
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const arcCache = new Map();
  function greatCircle(i, j) {
    const key = i * 100 + j;
    if (arcCache.has(key)) return arcCache.get(key);
    const a = xyz[i],
      b = xyz[j],
      gap = Math.acos(clamp(dot(a, b), -0.999999, 0.999999));
    const steps = 48;
    const samples = Array.from({ length: steps + 1 }, (_, n) => {
      const t = n / steps,
        h = (1 + 0.98 * gap * t * (1 - t)) / Math.sin(gap);
      const k = Math.sin((1 - t) * gap),
        l = Math.sin(t * gap);
      return a.map((v, u) => (v * k + b[u] * l) * h);
    });
    arcCache.set(key, samples);
    return samples;
  }
  const connections = [
    [1, 0],
    [18, 0],
    [0, 5],
    [7, 8],
    [1, 9],
    [8, 10],
    [18, 22],
    [1, 12],
    [12, 3],
    [12, 11],
    [3, 13],
    [2, 14],
    [11, 28],
    [9, 11],
    [38, 21],
    [39, 2],
    [24, 3],
    [4, 5],
    [5, 15],
    [4, 29],
    [4, 14],
    [27, 3],
    [4, 32],
    [32, 33],
    [25, 16],
    [25, 7],
    [17, 34],
    [15, 31],
    [21, 22],
    [17, 23],
  ];
  let focus = 0,
    clock = 0,
    age = 0,
    side = 0,
    R = 0,
    mid = 0,
    dpr = 1,
    activeLinks = [],
    lastFrame = 0,
    raf = 0;
  let visible = true,
    paused = reduced.matches,
    introduce = !paused,
    ready = false,
    drag = null,
    rest = 0,
    spinX = 0,
    spinY = 0,
    free = 0;
  let maxRight,
    minLeft,
    minTop,
    popupY = 0;
  let renderer = null,
    software = false;
  function renderEarth() {
    renderer.draw(camera, clock, project(xyz[focus]), R);
  }
  const mask = new Image();
  let quality = 0,
    slowFrames = 0;
  function initGlobe() {
    if (signal.aborted) return;
    try {
      const gl =
        mask.naturalWidth &&
        world.getContext("webgl2", {
          alpha: true,
          premultipliedAlpha: false,
          antialias: false,
          powerPreference: "low-power",
          depth: false,
          stencil: false,
        });
      if (gl) {
        renderer = shaderRenderer(gl, mask);
        world.addEventListener(
          "webglcontextlost",
          (e) => {
            e.preventDefault();
            fallback();
          },
          { signal, once: true },
        );
      } else fallback();
    } catch {
      fallback();
    }
    ready = true;
    topArea.classList.add("globe-ready");
    resizeScene();
  }
  function fallback() {
    renderer?.dispose();
    const alt = world.cloneNode(false);
    world.replaceWith(alt);
    world = alt;
    software = true;
    renderer = cpuRenderer(world, mask);
    if (ready) resizeScene();
  }
  function resizeScene() {
    if (signal.aborted) return;
    const desktop = !phone.matches;
    if (desktop) {
      const box = topArea.getBoundingClientRect(),
        line = q(".folio .prose").getBoundingClientRect().top - box.top;
      const space = Math.max(265, line - 90);
      topArea.style.setProperty("--cy", 92 + space * 0.5 + "px");
      topArea.style.setProperty(
        "--size",
        Math.min(space * 1.125, box.width * 0.547, 840) + "px",
      );
    } else {
      topArea.style.removeProperty("--cy");
      topArea.style.removeProperty("--size");
    }
    side = stage.offsetWidth;
    mid = side * 0.5;
    R = side * 0.395;
    maxRight = Math.min(
      side - 6,
      mid + topArea.clientWidth - stage.offsetLeft - 14,
    );
    minLeft = Math.max(4, mid - stage.offsetLeft + 14);
    minTop = Math.max(12, mid - stage.offsetTop + 86);
    const topLine =
      q(".phone-intro").getBoundingClientRect().top -
      topArea.getBoundingClientRect().top;
    const footSpace =
      topArea.clientHeight -
      (q(".phone-intro").getBoundingClientRect().bottom -
        topArea.getBoundingClientRect().top);
    popupY =
      topLine >= 155
        ? mid - stage.offsetTop + (topLine + 64) * 0.5 - 29
        : footSpace > 130
          ? mid - stage.offsetTop + topArea.clientHeight - 122
          : 0;
    topArea.classList.toggle("compact-preview", phone.matches && !popupY);
    if (!popupY && phone.matches)
      popupY = mid - stage.offsetTop + topArea.clientHeight - 48;
    if (!side) return;
    const limit = software
      ? 580
      : desktop
        ? 1130
        : quality === 0
          ? 800
          : quality === 1
            ? 640
            : 480;
    const ratio = Math.min(2, Math.max(1, devicePixelRatio || 1));
    const resolution = Math.min(limit, Math.round(side * ratio));
    if (world.width !== resolution) {
      world.width = world.height = resolution;
    }
    const ov = Math.min(
      desktop ? 1460 : quality ? 760 : 990,
      Math.round(side * ratio),
    );
    if (overlay.width !== ov) overlay.width = overlay.height = ov;
    dpr = ov / side;
    if (journey) scaleTour();
    updateSize();
    wake();
  }
  let cardWidth = 0,
    cardHeight = 0;
  function updateSize() {
    cardWidth = pin.offsetWidth;
    cardHeight = pin.offsetHeight;
  }
  // Restart the idle period on each release or keyboard step. The city
  // preview and the tour still suppress the hint while they are on screen.
  let hintTimer;
  function restoreHintAfterIdle() {
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      topArea.classList.remove("globe-explored");
      wake();
    }, 1800);
  }
  function setFocus(n, explicit = false, tracking = false) {
    focus = n;
    age = 0;
    if (!tracking) free = 0;
    if (explicit) {
      rest = 16;
      introduce = false;
      topArea.classList.add("globe-explored");
      restoreHintAfterIdle();
    }
    const [name, type] = cities[n];
    q("#city-name").textContent = name;
    q("#category").textContent = type;
    pin.href =
      "/dashboard?" + new URLSearchParams({ location: name, keyword: type });
    pin.setAttribute(
      "aria-label",
      "Find " + type.toLowerCase() + " in " + name,
    );
    hit.setAttribute(
      "aria-label",
      "Globe. " +
        type +
        " in " +
        name +
        ". Arrow keys change city. Enter opens the search.",
    );
    activeLinks = connections
      .map(([a, b]) => (b === focus ? [b, a] : [a, b]))
      .sort((a, b) => Number(b[0] === focus) - Number(a[0] === focus));
    if (!activeLinks.some((a) => a[0] === focus)) {
      const pair = xyz
        .map((a, j) => [j, dot(a, xyz[n])])
        .filter((t) => t[1] > 0.24 && t[1] < 0.79)
        .sort((a, b) => b[1] - a[1]);
      if (pair.length) activeLinks.unshift([n, pair[0][0]]);
    }
    if (paused && !tracking) {
      camera.x = (cities[n][3] - 20) * RAD;
      camera.y = (cities[n][2] - 10) * RAD;
    }
    updateSize();
    wake();
  }
  // Pick the frontmost market as the world moves. The margin is angular,
  // so clustered cities stay reachable at any viewport size.
  function trackCity() {
    orient();
    const city = frontMarket([si * ct, st, co * ct], focus);
    if (city !== focus) setFocus(city, false, true);
  }
  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function glow(x, y, r, strength) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(123,236,255," + strength + ")");
    g.addColorStop(0.25, "rgba(41,166,255," + strength * 0.72 + ")");
    g.addColorStop(1, "rgba(12,97,255,0)");
    circle(x, y, r, g);
  }
  // Keep reusable screen buffers out of the frame loop.
  const screenLocations = xyz.map(() => [0, 0, 0]);
  const points = Array.from({ length: 49 }, () => [0, 0, 0]);
  function drawPosition([x, y, z], out) {
    const f = x * si + z * co;
    out[0] = mid + (x * co - z * si) * R;
    out[1] = mid - (y * ct - f * st) * R;
    out[2] = y * st + f * ct;
  }
  function paintRoutes() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, side, side);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let j = 0; j < xyz.length; j++)
      drawPosition(xyz[j], screenLocations[j]);
    const seen = new Set();
    let count = 0;
    for (const [a, b] of activeLinks) {
      if (count >= (phone.matches ? 6 : 8)) break;
      const A = screenLocations[a],
        B = screenLocations[b],
        primary = a === focus;
      if (A[2] < 0.012 || B[2] < 0.012) continue;
      const opacity = clamp(Math.min(A[2], B[2]) * 5, 0, 1);
      const line = greatCircle(a, b);
      for (let k = 0; k < line.length; k++) drawPosition(line[k], points[k]);
      ctx.globalAlpha = opacity * (primary ? 0.96 : 0.53);
      const grad = ctx.createLinearGradient(A[0], A[1], B[0], B[1]);
      grad.addColorStop(0, "#b8f7ff");
      grad.addColorStop(0.42, "#65caff");
      grad.addColorStop(1, "#407ef8");
      ctx.beginPath();
      for (const c of points) ctx.lineTo(c[0], c[1]);
      ctx.lineWidth = primary ? 1.35 : 0.85;
      ctx.strokeStyle = grad;
      ctx.stroke();
      const t = paused
        ? 0.57
        : (clock * (0.19 + (a % 4) * 0.03) + a * 0.19 + b * 0.29) % 1;
      const pos = t * 48,
        idx = Math.floor(pos),
        frac = pos - idx;
      const x = points[idx][0] * (1 - frac) + points[idx + 1][0] * frac,
        y = points[idx][1] * (1 - frac) + points[idx + 1][1] * frac;
      ctx.globalAlpha *= Math.min(t * 10, (1 - t) * 10, 1);
      ctx.strokeStyle = "#c6ffff";
      ctx.lineWidth = primary ? 2.25 : 1.35;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = idx; i >= Math.max(0, idx - 2); i--)
        ctx.lineTo(points[i][0], points[i][1]);
      ctx.stroke();
      glow(x, y, primary ? 10 : 6, 0.8);
      circle(x, y, primary ? 1.9 : 1.3, "#fff");
      seen.add(a);
      seen.add(b);
      count++;
    }
    for (const [id, point] of screenLocations.entries()) {
      const [x, y, z] = point;
      if (z <= 0) continue;
      const active = id === focus,
        linked = seen.has(id);
      ctx.globalAlpha = clamp(z * 6, 0, 1);
      if (active || linked) {
        const t = paused ? 0.45 : (clock * 0.55 + id * 0.24) % 1;
        glow(x, y, active ? 26 : 12, active ? 0.92 : 0.7);
        if (active) {
          ctx.strokeStyle = "rgba(174,246,255," + (1 - t) * 0.77 + ")";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(x, y, 7 + t * 18, 0, TAU);
          ctx.stroke();
          circle(x, y, 7, "#95faff");
          circle(x, y, 5.4, "#0b4e94");
        }
        circle(x, y, active ? 3.6 : 2.45, "#e5ffff");
      } else {
        circle(x, y, 1.35, "#a2eaff");
      }
    }
    ctx.globalAlpha = 1;
    if (topArea.classList.contains("touring")) return;
    const [ax, ay, z] = screenLocations[focus];
    const popup =
      phone.matches && topArea.classList.contains("previewing") && popupY;
    const show = !!popup || (z > 0.15 && (!phone.matches || !!drag?.moved));
    if (pin.classList.contains("out") === show) {
      pin.classList.toggle("out", !show);
      pin.tabIndex = show ? 0 : -1;
    }
    if (popup) {
      pin.style.transform =
        "translate3d(" + (mid - cardWidth * 0.5) + "px," + popupY + "px,0)";
      return;
    }
    if ((!show || phone.matches) && topArea.classList.contains("pin-near-hint")) {
      topArea.classList.remove("pin-near-hint");
    }
    if (show) {
      const dx = Math.max(20, Math.min(42, R * 0.16));
      const dir = ax + dx + cardWidth < maxRight ? 1 : -1;
      const tx = clamp(
        ax + (dir === 1 ? dx : -dx - cardWidth),
        minLeft,
        maxRight - cardWidth,
      );
      const ty = clamp(
        ay - (ay < mid - R * 0.46 ? -18 : cardHeight + 16),
        minTop,
        side - cardHeight - 12,
      );
      ctx.beginPath();
      // The city card can briefly cross the arrow during an automatic flight.
      if (!phone.matches && !topArea.classList.contains("globe-explored")) {
        const nearHint = tx + cardWidth > mid + R * 0.43 && ty + cardHeight > mid + R * 0.52;
        if (nearHint !== topArea.classList.contains("pin-near-hint")) {
          topArea.classList.toggle("pin-near-hint", nearHint);
        }
      }
      ctx.moveTo(ax, ay);
      ctx.lineTo(tx + (dir === 1 ? 4 : cardWidth - 4), ty + cardHeight * 0.6);
      ctx.strokeStyle = "#bbecffad";
      ctx.lineWidth = 1;
      ctx.stroke();
      pin.style.transform =
        "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0)";
    }
  }

  const walk = q("#walk");
  let tourTimer = 0,
    tourKey = false;
  const STEP_MS = 2700;
  let manualView = false,
    autoTip = false;
  let tooltipTimer = 0;
  function closePreview() {
    clearTimeout(tooltipTimer);
    topArea.classList.remove("previewing");
    updateSize();
    wake();
  }
  function peek(duration = 5200) {
    if (!phone.matches || !popupY) return;
    clearTimeout(tooltipTimer);
    topArea.classList.add("previewing");
    updateSize();
    tooltipTimer = setTimeout(() => {
      if (document.activeElement !== pin) closePreview();
    }, duration);
    wake();
  }
  listen(pin, "blur", closePreview);
  listen(pin, "click", closePreview);
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = 0;
  }
  function wake() {
    if (!signal.aborted && ready && !raf && !document.hidden && visible)
      raf = requestAnimationFrame(draw);
  }
  function draw(now) {
    raf = 0;
    if (signal.aborted || document.hidden || !visible || !ready) return;
    const gap = now - lastFrame;
    const interval =
      drag?.moved && quality < 2 ? 15 : phone.matches || software ? 32 : 23;
    if (!paused && lastFrame && gap < interval) {
      wake();
      return;
    }
    // Sustained missed frames lower resolution without restarting the camera.
    if (phone.matches && !paused && quality < 2 && lastFrame && gap < 240) {
      slowFrames = gap > 52 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames >= 9) {
        quality++;
        slowFrames = 0;
        resizeScene();
      }
    }
    const dt = lastFrame ? Math.min(0.06, gap / 1000) : 1 / 60;
    lastFrame = now;
    if (!walk.hidden) {
      showTour(now, dt);
      return;
    }
    if (!paused) {
      clock += dt;
      if (!drag && !tourKey && (free > 0 || !pin.matches(":hover,:focus"))) {
        if (rest > 0) rest -= dt;
        else if (!hit.matches(":focus-visible")) age += dt;
        if (age >= 10.5) {
          const current = flights.indexOf(focus);
          manualView = false;
          autoTip = true;
          setFocus(flights[(current + 1) % flights.length]);
          age = 0;
        }
        if (free > 0) {
          camera.x += spinX * dt;
          camera.y = clamp(camera.y + spinY * dt, -1.13, 1.13);
          spinX *= Math.exp(-dt * 4);
          spinY *= Math.exp(-dt * 4);
          free = Math.max(0, free - dt);
          trackCity();
          if (!free) {
            spinX = spinY = 0;
            if (phone.matches) peek();
          }
        } else if (!manualView) {
          // A single, small turn tied to the existing camera spring.
          if (clock >= 1.8) introduce = false;
          const nudge = introduce ? 0.20 * Math.sin(Math.PI * clock / 1.8) ** 2 : 0;
          const selected = cities[focus],
            goal = nearest(
              (selected[3] - 21) * RAD - nudge - 0.11 * Math.sin(0.43 * clock),
              camera.x,
            );
          [camera.x, spinX] = spring(camera.x, spinX, goal, dt, 2.4);
          [camera.y, spinY] = spring(
            camera.y,
            spinY,
            (selected[2] - 12) * RAD + 0.042 * Math.sin(0.56 * clock),
            dt,
            2.3,
          );
          if (autoTip && Math.abs(camera.x - goal) < 0.12) {
            autoTip = false;
            if (phone.matches && !topArea.classList.contains("compact-preview"))
              peek();
          }
        }
      }
    }
    if (drag?.moved) trackCity();
    orient();
    renderEarth();
    paintRoutes();
    if (!paused) wake();
  }
  function mode(state) {
    paused = state;
    if (paused) introduce = false;
    stop();
    wake();
  }
  listen(reduced, "change", (e) => mode(e.matches));
  listen(phone, "change", () => {

    resizeScene();
  });
  function end() {
    const old = drag;
    if (old?.moved) restoreHintAfterIdle();
    drag = null;
    clearTimeout(tourTimer);
    if (!walk.hidden) exitTour();
    tourKey = false;
    if (old && topArea.hasPointerCapture(old.id))
      topArea.releasePointerCapture(old.id);
    topArea.classList.remove("touring", "engaging", "dragging");
    walk.hidden = true;
    wake();
  }
  function nextCity(dir) {
    manualView = autoTip = false;
    const j = flights.indexOf(focus);
    setFocus(
      flights[((j < 0 ? 0 : j) + dir + flights.length) % flights.length],
      true,
    );
    peek();
  }
  listen(hit, "keydown", (e) => {
    if (!walk.hidden) return;
    if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      nextCity(["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1);
    }
  });
  listen(hit, "click", (e) => {
    if (e.detail === 0) pin.click();
  });
  listen(topArea, "pointerdown", (e) => {
    if (
      !ready ||
      e.button !== 0 ||
      !e.isPrimary ||
      drag ||
      tourKey ||
      e.target.closest("a")
    )
      return;
    closePreview();
    const box = stage.getBoundingClientRect(),
      x = e.clientX - box.left,
      y = e.clientY - box.top;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      px: x,
      py: y,
      inside: Math.hypot(x - mid, y - mid) < R + 10,
      last: e.timeStamp,
      dx: e.clientX,
      dy: e.clientY,
      moved: false,
      mouse: e.pointerType === "mouse",
      hold: e.target.closest("#hint, #phone-hint"),
    };
    spinX = spinY = free = 0;
    topArea.setPointerCapture(e.pointerId);
    loadDistrict();
    topArea.classList.add("engaging");
    tourTimer = setTimeout(tour, HOLD_MS);
  });
  listen(topArea, "pointermove", (e) => {
    const d = drag;
    if (!d || e.pointerId !== d.id || !walk.hidden) return;
    const x = e.clientX - d.x,
      y = e.clientY - d.y;
    if (!d.moved) {
      if (
        d.mouse
          ? Math.hypot(x, y) < 7
          : !movedBeyondHoldSlop(e.clientX, e.clientY, d.x, d.y)
      )
        return;
      clearTimeout(tourTimer);
      topArea.classList.remove("engaging");
      if (!d.mouse && Math.abs(y) > Math.abs(x)) {
        end();
        return;
      }
      if (!d.inside && !phone.matches) {
        end();
        return;
      }
      d.moved = manualView = true;
      clearTimeout(hintTimer);
      introduce = false;
      topArea.classList.add("globe-explored");
      autoTip = false;
      topArea.classList.add("dragging");
    }
    const dt = clamp((e.timeStamp - d.last) / 1000, 0.008, 0.1),
      ox = ((d.dx - e.clientX) * 1.18) / R,
      oy = ((e.clientY - d.dy) * 0.91) / R;
    camera.x += ox;
    camera.y = clamp(camera.y + oy, -1.13, 1.13);
    spinX = 0.32 * spinX + 0.68 * clamp(ox / dt, -3, 3);
    spinY = 0.32 * spinY + 0.68 * clamp(oy / dt, -1.5, 1.5);
    d.dx = e.clientX;
    d.dy = e.clientY;
    d.last = e.timeStamp;
    wake();
  });
  listen(topArea, "pointerup", (e) => {
    const d = drag;
    if (!d || d.id !== e.pointerId) return;
    const touring = !walk.hidden;
    end();
    if (touring) return;
    if (d.moved) {
      if (e.timeStamp - d.last > 78) spinX = spinY = 0;
      trackCity();
      if (phone.matches) {
        spinX = spinY = 0;
        peek(2300);
      } else if (!paused && Math.hypot(spinX, spinY) > 0.08) free = 0.62;
      rest = 0;
      age = 0;
      return;
    }
    if (d.hold) {
      d.hold.focus({ preventScroll: true });
      return;
    }
    if (!d.inside) return;
    const spots = screenLocations
      .map(([x, y, z], i) => [
        i,
        z < 0.1 ? Infinity : Math.hypot(d.px - x, d.py - y),
      ])
      .sort((a, b) => a[1] - b[1]);
    if (spots.length && spots[0][1] < 25) {
      manualView = autoTip = false;
      setFocus(spots[0][0], true);
      peek();
    } else nextCity(1);
  });
  for (const event of ["pointercancel", "lostpointercapture"])
    listen(topArea, event, (e) => {
      if (
        drag &&
        e.pointerId === drag.id &&
        (event !== "lostpointercapture" || e.target === topArea)
      )
        end();
    });
  listen(topArea, "contextmenu", (e) => {
    if (!e.target.closest("a")) e.preventDefault();
  });
  for (const promptButton of [q("#hint"), q("#phone-hint")]) {
    listen(promptButton, "keydown", (e) => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (ready && !tourKey && !e.repeat && !drag) {
        tourKey = true;
        topArea.classList.add("engaging");
        tour();
      }
    });
    listen(promptButton, "keyup", (e) => {
      if (tourKey && [" ", "Enter"].includes(e.key)) end();
    });
    listen(promptButton, "blur", () => {
      if (tourKey) end();
    });
  }
  listen(window, "keydown", (e) => {
    if (e.key === "Escape") {
      end();
    }
  });
  listen(
    window,
    "scroll",
    () => {
      if (drag || tourKey) end();
    },
    { passive: true },
  );
  listen(window, "blur", end);
  const visibility = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) wake();
    else {
      end();
      stop();
    }
  });
  visibility.observe(topArea);
  listen(document, "visibilitychange", () => {
    end();
    if (document.hidden) stop();
    else wake();
  });
  const resize = new ResizeObserver(resizeScene);
  resize.observe(topArea);
  resize.observe(q(".folio .prose"));
  listen(window, "resize", resizeScene, { passive: true });
  document.fonts?.ready.then(() => {
    if (!signal.aborted) resizeScene();
  });
  let seed = 2585;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const sky = document.createDocumentFragment();
  for (let i = 0; i < 134; i++) {
    const star = document.createElement("i"),
      k = random();
    star.style.cssText =
      "top:" +
      100 * random() +
      "%;left:" +
      100 * random() +
      "%;opacity:" +
      (k * 0.71).toFixed(2) +
      (k > 0.945 ? ";width:2px;height:2px;box-shadow:0 0 5px #88d9ff" : "");
    sky.append(star);
  }
  q("#space").append(sky);
  // One clock for the flight, the map, the lead story and the progress bar.
  let journey,
    atlasW,
    atlasH,
    pxRatio,
    shortTour,
    tallTour,
    aimX,
    aimY,
    sampleUnit;
  const story = [
    ["Dentists in Lahore", "Start with a city and a business type."],
    [
      "Who can you call?",
      "Filter for phone numbers. Two of these three clinics have one.",
    ],
    ["Open a lead", "Check the phone number and website before you reach out."],
    ["Draft an opener", "Edit the message in your own words before sending."],
    ["Keep your shortlist", "Export the clinics you selected as a CSV file."],
  ];
  const film = q("#street-film"),
    pen = film.getContext("2d"),
    prop = q("#walk .scene-object"),
    copy = q("#walk .chapter");
  const mix = (a, b, u) => a + (b - a) * u;
  function ease(a, b, t) {
    const u = clamp((t - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  }

  // Decode the static street artwork off the animation path. The markers,
  // route and moving camera are still drawn live for each chapter.
  const tiles = new Image();
  tiles.decoding = "async";
  tiles.fetchPriority = "low";
  function loadDistrict() {
    if (signal.aborted || tiles.src) return;
    tiles.src = "/folio/district.webp";
    tiles
      .decode()
      .then(() => {
        if (journey) wake();
      })
      .catch(() => {});
  }
  function scaleTour() {
    atlasW = topArea.clientWidth;
    atlasH = topArea.clientHeight;
    tallTour =
      (atlasW < 760 && atlasH > atlasW * 0.98) || atlasH > atlasW * 1.07;
    shortTour = atlasH < 510 || innerHeight < 510;
    walk.classList.toggle("portrait", tallTour);
    walk.classList.toggle("low", shortTour);
    aimX = atlasW * (tallTour ? 0.5 : 0.723);
    aimY = tallTour
      ? Math.round(atlasH * 0.31 + 12)
      : Math.round(atlasH * 0.51 + 26);
    sampleUnit = tallTour
      ? Math.min(1.24, atlasW / 385, atlasH / 720)
      : Math.min(1.5, atlasW / 1050, atlasH / 648);
    pxRatio = Math.min(
      phone.matches ? (quality ? 1 : 1.35) : 1.65,
      devicePixelRatio || 1,
      1510 / atlasW,
      1320 / atlasH,
    );
    const width = Math.round(atlasW * pxRatio),
      height = Math.round(atlasH * pxRatio);
    if (film.width !== width || film.height !== height) {
      film.width = width;
      film.height = height;
    }
    prop.style.left = aimX + "px";
    prop.style.top = aimY + "px";
    if (journey) {
      journey.sx = stage.offsetLeft;
      journey.sy = stage.offsetTop;
    }
  }
  function renderChapter(n) {
    journey.index = n;
    walk.dataset.page = n;
    q("#walk b").textContent = "0" + (n + 1) + " / 05";
    copy.querySelector("h2").textContent = story[n][0];
    copy.querySelector("p").textContent = story[n][1];
    Array.from(prop.children).forEach((element, index) => {
      element.hidden = index !== n;
    });
    q("#walk .reel")
      .querySelectorAll("i")
      .forEach((i, k) => {
        i.className = k < n ? "filled" : k === n ? "playing" : "";
      });
    if (!paused) {
      copy.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 250, easing: "ease-out" },
      );
      prop.animate(
        [
          { opacity: 0, translate: "0 10px" },
          { opacity: 1, translate: "0 0" },
        ],
        {
          duration: 300,
          delay: n === 0 ? 940 : 90,
          fill: "backwards",
          easing: "ease-out",
        },
      );
    }
  }
  function tour() {
    if (!walk.hidden || !ready) return;
    loadDistrict();
    stage.getAnimations().forEach((a) => {
      if (a.id === "return-globe") a.cancel();
    });
    closePreview();
    journey = {
      start: performance.now(),
      index: -1,
      x: camera.x,
      y: camera.y,
      fx: focus,
      links: activeLinks,
      run: clock,
      frame: 0,
    };
    introduce = false;
    topArea.classList.add("touring");
    walk.hidden = false;
    scaleTour();
    renderChapter(0);
    activeLinks = connections.filter((pair) => pair.includes(0));
    focus = 0;
    wake();
  }
  function exitTour() {
    if (!journey) return;
    clearTimeout(journey.frame);
    const fromMap = journey.index > 0 || Number(stage.style.opacity) < 0.62;
    Object.assign(camera, { x: journey.x, y: journey.y });
    focus = journey.fx;
    activeLinks = journey.links;
    clock = journey.run;
    age = 0;
    stage.style.removeProperty("transform");
    stage.style.removeProperty("opacity");
    if (!paused && !document.hidden && fromMap) {
      stage.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 320,
        easing: "ease-out",
        id: "return-globe",
      });
    }
    journey = null;
    lastFrame = 0;
  }
  function tickMarker(x, y, t, alpha, hot, scale) {
    if (alpha < 0.003) return;
    pen.save();
    pen.globalAlpha = alpha;
    const rad = hot ? 8 : 6;
    const g = pen.createRadialGradient(x, y, 0, x, y, 47 * scale);
    g.addColorStop(0, hot ? "#acfaff" : "#76d8ff");
    g.addColorStop(0.25, "#22b5ff88");
    g.addColorStop(1, "#34aaff00");
    pen.fillStyle = g;
    pen.fillRect(x - 48 * scale, y - 48 * scale, 96 * scale, 96 * scale);
    const f = paused ? 0.45 : t % 1;
    pen.beginPath();
    pen.arc(x, y, scale * (10 + f * (hot ? 44 : 26)), 0, TAU);
    pen.strokeStyle = "rgba(134,233,255," + 0.79 * (1 - f) + ")";
    pen.lineWidth = 1.5;
    pen.stroke();
    pen.beginPath();
    pen.arc(x, y, rad * scale, 0, TAU);
    pen.fillStyle = "#071f3b";
    pen.fill();
    pen.lineWidth = 2;
    pen.strokeStyle = "#9beaff";
    pen.stroke();
    pen.beginPath();
    pen.arc(x, y, rad * 0.55 * scale, 0, TAU);
    pen.fillStyle = "white";
    pen.fill();
    pen.restore();
  }
  function streets(t, opacity) {
    const zoom = ease(1.7, 2.36, t),
      pull = ease(3.76, 4.37, t),
      pan = ease(2.65, 3.4, t);
    const s = sampleUnit * (0.83 + zoom * 0.53 - 0.41 * pull + 0.08 * pan);
    const dx = (-44 + 49 * zoom + 31 * pan - 29 * pull) * sampleUnit;
    const dy = (7 + 66 * zoom + 39 * pan - 71 * pull) * sampleUnit;
    const ox = aimX + dx,
      oy = aimY + dy;
    const h = (1400 * s * tiles.naturalHeight) / tiles.naturalWidth;
    pen.save();
    pen.globalAlpha = opacity;
    if (tiles.complete && tiles.naturalWidth)
      pen.drawImage(tiles, ox - 700 * s, oy - h / 2, 1400 * s, h);
    const grd = pen.createRadialGradient(
      aimX,
      aimY,
      30,
      aimX,
      aimY,
      Math.min(655 * s, atlasH * 0.69),
    );
    grd.addColorStop(0, "#071b3608");
    grd.addColorStop(0.49, "#06172e56");
    grd.addColorStop(1, "#041122eb");
    pen.fillStyle = grd;
    pen.fillRect(0, 0, atlasW, atlasH);
    pen.restore();
    const pts = [
      [ox, oy],
      [ox + 155 * s, oy - 80 * s],
      [ox - 86 * s, oy - 140 * s],
    ];
    const [a, b] = pts;
    const sort = ease(1.25, 1.65, t);
    const lineAlpha = opacity * ease(0.87, 1.19, t) * (1 - zoom + pull);
    if (lineAlpha > 0.005) {
      pen.save();
      pen.globalAlpha = lineAlpha;
      pen.beginPath();
      pen.moveTo(a[0], a[1]);
      pen.quadraticCurveTo(a[0] + 66 * s, a[1] - 73 * s, b[0], b[1]);
      pen.lineWidth = 1.6;
      pen.setLineDash([6, 6]);
      pen.lineDashOffset = -t * 68;
      pen.strokeStyle = "#affbff";
      pen.stroke();
      pen.restore();
    }
    for (let i = 0; i < 3; i++) {
      const op = opacity * (i === 2 ? 1 - sort : i === 1 ? 1 - zoom + pull : 1);
      const [x, y] = pts[i];
      tickMarker(
        x,
        y,
        t * 1.75 + i * 0.35,
        op,
        i === 0,
        clamp(sampleUnit, 1, 1.25),
      );
    }
    if (t >= 1 && t < 2) {
      for (const [i, [x, y]] of pts.entries()) {
        const alpha =
          (i === 2 ? 1 - sort : 1) * ease(1, 1.12, t) * (1 - ease(1.8, 2, t));
        if (!alpha) continue;
        pen.save();
        pen.translate(x, y - 33);
        pen.globalAlpha = alpha;
        pen.fillStyle = i === 2 ? "#173150" : "#96eaff";
        pen.beginPath();
        pen.arc(0, 0, 13, 0, TAU);
        pen.fill();
        pen.strokeStyle = i === 2 ? "#acc5df" : "#04223a";
        pen.lineWidth = 2;
        pen.lineCap = "round";
        pen.beginPath();
        pen.moveTo(-5, 0);
        if (i === 2) pen.lineTo(5, 0);
        else {
          pen.lineTo(-1, 4);
          pen.lineTo(6, -4);
        }
        pen.stroke();
        pen.restore();
      }
    }
    // Tiny traces travel with the road network as the map moves.
    if (!paused) {
      pen.save();
      pen.globalAlpha = opacity * 0.82;
      pen.fillStyle = "#bdf7ff";
      for (let j = 0; j < 36; j++) {
        const u = ((j * 29.732 + t * 161) % 570) - 285,
          v = ((j % 5) - 2) * 136 + 3;
        pen.fillRect(
          ox + (0.97 * u + 0.52 * v) * s,
          oy + (-0.32 * u + 0.73 * v) * s,
          2.6,
          1.8,
        );
      }
      pen.restore();
    }
  }
  function showTour(now, dt) {
    const j = journey;
    if (!j) return;
    clearTimeout(j.frame);
    const ticks = Math.max(0, (now - j.start) / STEP_MS);
    const elapsed = ticks % story.length;
    const index = Math.floor(elapsed);
    if (index !== j.index) renderChapter(index);
    const t = paused ? index + 0.55 : elapsed;
    if (!paused) clock += dt;
    walk.style.setProperty(
      "--progress",
      paused ? "1" : String(elapsed - index),
    );
    pen.setTransform(pxRatio, 0, 0, pxRatio, 0, 0);
    pen.clearRect(0, 0, atlasW, atlasH);
    // Pull back to the same Lahore view before the next pass. The user's
    // original coordinates stay untouched until the pointer is released.
    const back = ease(4.77, 5, t);
    const land = ease(0.72, 1.03, t) * (1 - back);
    prop.style.opacity = 1 - back;
    if (t < 1.04 || back > 0) {
      const turn = ticks >= story.length ? 1 : ease(0, 0.47, t);
      const fly = back > 0 ? 1 - back : ease(0.35, 1.05, t);
      camera.x = mix(j.x, nearest(cities[0][3] * RAD, j.x), turn);
      camera.y = mix(j.y, cities[0][2] * RAD, turn);
      orient();
      renderEarth();
      paintRoutes();
      const scale =
        mix(1, Math.max(0.6, Math.min(0.93, (atlasH * 0.24) / R)), turn) +
        fly * fly * 1.72;
      const ox = mix(j.sx, aimX, turn),
        oy = mix(j.sy, aimY + sampleUnit * 26, turn);
      stage.style.transform =
        "translate(-50%,-50%) translate(" +
        (ox - j.sx) +
        "px," +
        (oy - j.sy) +
        "px) scale(" +
        scale +
        ")";
      const [x, y, z] = screenLocations[0];
      if (z > 0)
        tickMarker(
          ox + (x - mid) * scale,
          oy + (y - mid) * scale,
          t * 2,
          turn * (1 - land),
          true,
          1.1,
        );
    }
    stage.style.opacity = 1 - land;
    if (land > 0) streets(t, land);
    if (!paused) wake();
    else
      j.frame = setTimeout(
        wake,
        Math.max(15, (1 - (elapsed - index)) * STEP_MS + 4),
      );
  }

  setFocus(0);
  mode(paused);
  mask.onload = mask.onerror = initGlobe;
  mask.src = "/folio/land.png";
  // A slow connection may defer this request until the first pointer down.
  const preload = window.setTimeout(() => {
    if (!navigator.connection?.saveData && visible) loadDistrict();
  }, 1200);
  return () => {
    controller.abort();
    end();
    stop();
    visibility.disconnect();
    resize.disconnect();
    clearTimeout(tooltipTimer);
    clearTimeout(preload);
    clearTimeout(hintTimer);
    topArea.classList.remove("globe-ready", "globe-explored", "pin-near-hint");
    mask.onload = mask.onerror = null;
    q("#space").replaceChildren();
    renderer?.dispose();
    world.remove();
    film.width = film.height = 0;
    topArea.classList.remove("previewing", "compact-preview");
  };
}

