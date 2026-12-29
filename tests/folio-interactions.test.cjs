const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function load(name, deps = {}, environment = {}) {
  const source = readFileSync(path.join(__dirname, "..", name), "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: name,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      allowJs: true,
    },
  });
  const exports = {};
  new Function("exports", "require", ...Object.keys(environment), outputText)(
    exports,
    (id) => deps[id],
    ...Object.values(environment),
  );
  return exports;
}
const markets = load("components/marketing/folio/markets.ts");
const touch = load("lib/hero-touch.ts");
const noop = () => {};

test("the frontmost city is picked even when the nearest neighbour is close", () => {
  markets.xyz.forEach((point, i) => {
    assert.equal(
      markets.frontMarket(point, (i + 1) % markets.xyz.length),
      i,
      markets.cities[i][0],
    );
  });
  const a = markets.xyz[0],
    b = markets.xyz[17]; // Lahore and Islamabad
  const edge = a.map((v, i) => (v + b[i]) / 2);
  assert.equal(markets.frontMarket(edge, 0), 0);
  assert.equal(markets.frontMarket(edge, 17), 17);
});

// Exercise the actual event handlers without a GPU, wall-clock sleeps or network calls.
function fixture(reduced = false) {
  let now = 0,
    uid = 0,
    observe,
    destroyed = false;
  const timers = new Map(),
    frames = new Map(),
    captured = new Set();
  const nodes = new Map(),
    images = [];
  const clock = {
    setTimeout(fn, ms) {
      timers.set(++uid, { fn, at: now + ms });
      return uid;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    requestAnimationFrame(fn) {
      frames.set(++uid, fn);
      return uid;
    },
    cancelAnimationFrame(id) {
      frames.delete(id);
    },
  };
  const ctx = new Proxy(
    {},
    {
      get: (_, key) =>
        key === "createRadialGradient" || key === "createLinearGradient"
          ? () => ({ addColorStop: noop })
          : noop,
    },
  );
  class Node {
    constructor() {
      this.listeners = new Map();
      const names = new Set();
      this.classList = {
        add: (...arr) => arr.forEach((n) => names.add(n)),
        remove: (...arr) => arr.forEach((n) => names.delete(n)),
        toggle: (n, b) => (b ? names.add(n) : names.delete(n)),
        contains: (n) => names.has(n),
      };
      this.style = { setProperty: noop, removeProperty: noop };
      this.hidden = true;
      this.dataset = {};
      this.children = [];
      this.offsetWidth = 500;
      this.offsetHeight = 48;
      this.offsetLeft = 195;
      this.offsetTop = 422;
      this.clientWidth = 390;
      this.clientHeight = 844;
    }
    addEventListener(type, fn, { signal } = {}) {
      this.listeners.set(type, { fn, signal });
    }
    fire(type, extra = {}) {
      const entry = this.listeners.get(type);
      if (entry && !entry.signal?.aborted)
        entry.fn({
          target: this,
          button: 0,
          pointerType: "touch",
          pointerId: 1,
          isPrimary: true,
          clientX: 220,
          clientY: 220,
          timeStamp: now,
          preventDefault: noop,
          ...extra,
        });
    }
    setPointerCapture(id) {
      captured.add(id);
    }
    hasPointerCapture(id) {
      return captured.has(id);
    }
    releasePointerCapture(id) {
      captured.delete(id);
    }
    querySelector(name) {
      if (!nodes.has(name)) nodes.set(name, new Node());
      return nodes.get(name);
    }
    querySelectorAll() {
      return [];
    }
    setAttribute(name, value) {
      this[name] = value;
    }
    matches() {
      return false;
    }
    closest() {
      return null;
    }
    getContext() {
      return ctx;
    }
    getAnimations() {
      return [];
    }
    getBoundingClientRect() {
      return { top: 0, left: 0, bottom: 450 };
    }
    cloneNode() {
      return new Node();
    }
    animate() {}
    remove() {}
    replaceWith() {}
    prepend() {}
    append() {}
    replaceChildren() {}
    focus() {}
  }
  const area = new Node(),
    win = Object.assign(new Node(), clock),
    doc = new Node();
  doc.hidden = false;
  doc.createElement = doc.createDocumentFragment = () => new Node();
  const env = {
    ...clock,
    window: win,
    document: doc,
    navigator: {},
    performance: { now: () => now },
    innerHeight: 844,
    devicePixelRatio: 3,
    matchMedia: (key) =>
      Object.assign(new Node(), { matches: key.includes("width") || reduced }),
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    IntersectionObserver: class {
      constructor(fn) {
        observe = fn;
      }
      observe() {}
      disconnect() {}
    },
    Image: class {
      constructor() {
        images.push(this);
        this.naturalWidth = 1024;
        this.naturalHeight = 1024;
      }
      decode() {
        return Promise.resolve();
      }
    },
  };
  const renderer = () => ({
    draw: noop,
    dispose: () => {
      destroyed = true;
    },
  });
  const { mountGlobe } = load(
    "components/marketing/folio/globe.js",
    {
      "./markets": markets,
      "./renderers": { shaderRenderer: renderer, cpuRenderer: renderer },
      "../../../lib/hero-touch": touch,
    },
    env,
  );
  const unmount = mountGlobe(area);
  images[0].onload();
  function advance(ms) {
    now += ms;
    for (const [id, t] of [...timers])
      if (t.at <= now) {
        timers.delete(id);
        t.fn();
      }
    const tasks = [...frames.values()];
    frames.clear();
    tasks.forEach((fn) => fn(now));
  }
  return {
    area,
    win,
    advance,
    captured,
    frames,
    timers,
    unmount,
    disposed: () => destroyed,
    visible: (x) => observe([{ isIntersecting: x }]),
    walk: nodes.get("#walk"),
    pin: nodes.get("#pin"),
  };
}

test("hold starts at 280 ms, reaches each chapter after 2700 ms, loops and releases", () => {
  const h = fixture();
  h.area.fire("pointerdown");
  h.advance(279);
  assert.equal(h.walk.hidden, true);
  h.advance(1);
  assert.equal(h.walk.hidden, false);
  for (const page of [1, 2, 3, 4, 0]) {
    h.advance(2700);
    assert.equal(Number(h.walk.dataset.page), page);
  }
  h.area.fire("pointerup");
  assert.equal(h.walk.hidden, true);
  assert.equal(h.captured.size, 0);
  h.unmount();
});
test("a drag changes the location and search before release, and the tour restores it", () => {
  const h = fixture();
  const before = h.pin.href;
  h.area.fire("pointerdown");
  h.area.fire("pointermove", { clientX: 36 });
  h.advance(45);
  const moved = h.pin.href;
  assert.notEqual(moved, before);
  assert.match(moved, /location=.+&keyword=.+/);
  h.area.fire("pointerup");
  h.area.fire("pointerdown");
  h.advance(300);
  h.advance(4200);
  h.area.fire("pointerup");
  h.advance(50);
  assert.equal(h.pin.href, moved);
  h.unmount();
});
test("taps, scrolling, links, and a second finger never activate a tour", () => {
  const h = fixture();
  for (const action of [
    () => h.area.fire("pointerup"),
    () => h.area.fire("pointermove", { clientY: 300 }),
    () => h.win.fire("scroll"),
  ]) {
    h.area.fire("pointerdown");
    action();
    h.advance(500);
    assert.equal(h.walk.hidden, true);
    assert.equal(h.captured.size, 0);
  }
  h.area.fire("pointerdown", { target: { closest: () => true } });
  h.area.fire("pointerdown", { isPrimary: false });
  h.advance(500);
  assert.equal(h.walk.hidden, true);
  h.unmount();
});
test("blur, cancellation and lost capture all end the tour and clean up", () => {
  const h = fixture();
  for (const [node, type] of [
    [h.win, "blur"],
    [h.area, "pointercancel"],
    [h.area, "lostpointercapture"],
  ]) {
    h.area.fire("pointerdown", { pointerType: "mouse" });
    h.advance(350);
    assert.equal(h.walk.hidden, false);
    node.fire(type);
    assert.equal(h.walk.hidden, true);
    assert.equal(h.captured.size, 0);
  }
  h.visible(false);
  assert.equal(h.frames.size, 0);
  h.visible(true);
  assert.equal(h.frames.size, 1);
  h.unmount();
  h.area.fire("pointerdown");
  assert.equal(h.frames.size + h.timers.size, 0);
  assert.equal(h.disposed(), true);
});
test("reduced motion runs only on demand and keyboard hold still works", () => {
  const h = fixture(true);
  h.advance(50);
  assert.equal(h.frames.size, 0);
  const key = h.area.querySelector("#hint");
  key.fire("keydown", { key: " " });
  h.advance(20);
  assert.equal(h.walk.hidden, false);
  assert.equal(h.frames.size, 0);
  key.fire("keyup", { key: " " });
  h.advance(50);
  assert.equal(h.walk.hidden, true);
  assert.equal(h.frames.size, 0);
  h.unmount();
});
test("chat links are consumed once and preserve the rest of the destination", () => {
  const window = new EventTarget();
  window.location = new URL(
    "https://example.test/dashboard?chat=1&location=Lahore#list",
  );
  window.history = {
    state: { key: "sample" },
    replaceState(state, _, relative) {
      assert.equal(state, this.state);
      window.location = new URL(relative, window.location);
    },
  };
  const chat = load("lib/chat/navigation.ts", {}, { window });
  assert.equal(chat.consumeChatLink(), true);
  assert.equal(
    window.location.href,
    "https://example.test/dashboard?location=Lahore#list",
  );
  assert.equal(chat.consumeChatLink(), false);
  assert.equal(chat.requestChat(), false);
  const handler = (e) => e.preventDefault();
  window.addEventListener(chat.OPEN_CHAT, handler);
  assert.equal(chat.requestChat(), true);
  window.removeEventListener(chat.OPEN_CHAT, handler);
  assert.equal(chat.requestChat(), false);
});

test("the globe hint waits for the last drag and recovers on cancellation", () => {
  const h = fixture();
  const hidden = () => h.area.classList.contains("globe-explored");
  for (const release of ["pointerup", "pointercancel"]) {
    h.area.fire("pointerdown");
    h.area.fire("pointermove", { clientX: 36 });
    h.advance(2000);
    assert.equal(hidden(), true);
    h.area.fire(release);
    h.advance(1200);
    assert.equal(hidden(), true);
  }
  h.advance(650);
  assert.equal(hidden(), false);
  h.unmount();
  assert.equal(h.timers.size, 0);
});
