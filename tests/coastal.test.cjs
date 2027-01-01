const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const marketing = "components/marketing/";
const jsx = (type, props, key) => ({ type, props, key });
const runtime = { jsx, jsxs: jsx, Fragment: Symbol("fragment") };
function load(file, imports = {}, expose = "", browser = {}) {
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const { outputText } = ts.transpileModule(source + "\n" + expose, {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022, esModuleInterop: false,
    },
  });
  const exports = {};
  const modules = { "react/jsx-runtime": runtime, ...imports };
  new Function("require", "exports", "sessionStorage", "window", "document", outputText)(
    id => modules[id] ?? {}, exports, browser.sessionStorage, browser.window, browser.document
  );
  return exports;
}
const { SAMPLES } = load(marketing + "sample-markets.ts");

test("guide searches survive registration without sending visitor input to analytics or signup URLs", () => {
  let destination, draft;
  const events = [];
  const { GuideSearch } = load(marketing + "guide-search.tsx", {
    "next/navigation": {useRouter: () => ({push: url => { destination = url; }})},
    "./search-bridge": {rememberDraft: value => { draft = value; }},
    "@/components/site-analytics": {record: (...args) => events.push(args)},
  });
  const fields = { keyword: " Photographers ", location: " Karachi " };
  function submit(signedIn) {
    const {props} = GuideSearch({signedIn,city:"Dubai",keyword:"Dentists"});
    let stopped = false;
    props.onSubmit({currentTarget:{elements:{namedItem:name=>({value:fields[name]})}},preventDefault(){stopped=true;}});
    return stopped ? destination : props.action;
  }
  assert.equal(submit(false),"/register");
  assert.deepEqual(draft,{keyword:"Photographers",location:"Karachi"});
  assert.equal(submit(true),"/dashboard");
  destination = undefined;
  fields.location = "  ";
  assert.equal(submit(false),undefined);
  assert.deepEqual(events,[["guide_search"],["guide_search"]]);
});

test("Landing page keeps the globe mounted and only resets the AI conversation on city changes", () => {
  let city = 0;
  let cursor;
  const { LandingPage } = load(marketing + "landing-page.tsx", {"@/components/site-analytics":{AnalyticsChoice:()=>null,record:()=>{}},
    "./sample-markets": { SAMPLES },
    "./use-lite-landing": { useLiteLanding: () => true },
    "framer-motion": { motion: { div: "div" }, useReducedMotion: () => false },
    "@/components/marketing/discovery-workflow": { DiscoveryWorkflow: "Workflow" },
    "@/components/marketing/cinematic-agent": { AgentShowcase: "Assistant" },
    react: {
      useState: initial => [cursor++ === 0 ? city : initial, () => {}],
      useEffect: () => {}, useRef: current => ({ current }),
    },
  });
  const conversationKeys = new Set();
  for (city = 0; city < SAMPLES.length; city++) {
    cursor = 0;
    const home = LandingPage({}).props.children.find(item => item.props.id === "home");
    const children = home.props.children;
    const keys = children.map(item => item.key).filter(key => key != null).map(String);
    assert.equal(new Set(keys).size, keys.length, "sibling keys must be unique");
    const globe = children.find(item => item.type === "Workflow");
    assert.equal(globe.key, undefined);
    assert.equal(globe.props.sampleIndex, city);
    const assistant = children.find(item => item.type === "Assistant");
    assert.equal(assistant.props.market, SAMPLES[city]);
    conversationKeys.add(assistant.key);
  }
  assert.equal(conversationKeys.size, SAMPLES.length);
});

test("Dashboard shortcuts clear opposite criteria and preserve the rest of the query", () => {
  const { QuickFilters } = load("app/dashboard/components/coast-tools.tsx");
  const cases = [["hasPhone","withoutPhone"], ["withoutWebsite","hasWebsite"]];
  assert.deepEqual(QuickFilters({filters:{}}).props.children.map(x=>x.props.children.at(-1)), ["Has phone","No website"]);
  for (const [index, [field, opposite]] of cases.entries()) {
    const base = { hasEmail: true, city: "Manchester", niches: ["Bakery"], minRating: 4, [field]: false, [opposite]: true };
    let next;
    const press = filters => QuickFilters({ filters, apply: value => { next = value; } }).props.children[index].props.onClick();
    press(Object.freeze(base));
    assert.deepEqual(next, { ...base, [field]: true, [opposite]: false });
    press(next);
    assert.deepEqual(next, { ...base, [field]: false, [opposite]: false });
  }
});

test("Sample AI ranks callable leads and writes a different opener for each business", () => {
  const { conversations } = load(marketing + "cinematic-agent.tsx", {}, "export { conversations }");
  const pitches = new Set();
  for (const market of SAMPLES) {
    const [phones, priority, , draft] = conversations(market);
    const reachable = market.records.filter(record => record.phone);
    assert.deepEqual(phones.rows.map(r => r.name), reachable.map(r => r.name));
    const first = reachable.find(record => !record.website) || reachable[0];
    assert.equal(priority.rows[0].name, first.name);
    assert.equal(draft.rows[0].name, market.territory);
    for (const [index, record] of market.records.entries()) {
      const { pitch } = conversations(market, index)[2];
      assert.ok(pitch.includes(record.name) && pitch.includes(market.territory));
      assert.equal(pitch.includes("couldn’t find a website"), !record.website);
      assert.ok(!pitches.has(pitch));
      pitches.add(pitch);
    }
  }
});

test("Custom city uses the dashboard GET form and preserves a trimmed draft for sign-in", () => {
  let draft;
  const { SearchBridge } = load(marketing + "search-bridge.tsx", { "next/navigation": { useRouter:()=>({}) }, react: {useEffect(){},useRef:current=>({current}),useState:v=>[v,()=>{}]} }, "", {
    sessionStorage: { setItem(key, value) {
      assert.equal(key, "leadgen:search-draft");
      draft = JSON.parse(value);
    } },
  });
  const form = SearchBridge({ isAuthenticated: false }).props.children.props;
  assert.equal(form.action, "/dashboard");
  assert.equal(form.method, "get");
  const fields = { location: { value: "  Manchester  " }, keyword: { value: " Bakeries " } };
  let prevented = false;
  const submit = () => form.onSubmit({
    currentTarget: {
      elements: { namedItem: name => fields[name] },
      reportValidity: () => Boolean(fields.location.value && fields.keyword.value),
    },
    preventDefault: () => { prevented = true; },
  });
  submit();
  assert.equal(prevented, false);
  assert.equal(draft.location, "Manchester");
  assert.equal(draft.keyword, "Bakeries");
  assert.ok(Number.isFinite(draft.created));
  fields.location.value = "   ";
  submit();
  assert.equal(prevented, true);
  assert.equal(draft.location, "Manchester");
});

test("Private browsing restrictions cannot block the signed-in query string handoff", () => {
  const { rememberDraft } = load(marketing + "search-bridge.tsx", {}, "", {
    sessionStorage: { setItem() { throw Error("Storage disabled"); } },
  });
  assert.doesNotThrow(() => rememberDraft({ location: "Lima", keyword: "Dentists" }));
});

test("Map swipes wrap both ways, skip vertical movement, pins and screen edges, and detach cleanly", () => {
  const { cityGestures } = load(marketing + "atlas-motion.ts", {}, "export { cityGestures }", { window: { innerWidth: 390 } });
  const handlers = new Map();
  const map = {
    addEventListener: (name, fn) => handlers.set(name, fn),
    removeEventListener: (name, fn) => { assert.equal(handlers.get(name), fn); handlers.delete(name); },
  };
  let index = 0;
  const street = { querySelectorAll: () => SAMPLES.map((_, i) => ({
    getAttribute: () => String(i === index),
    click: () => { index = i; },
  })) };
  const detach = cityGestures(street, map);
  function drag(from, dx, dy, target = map, cancel = false) {
    const event = { pointerId: 5, pointerType: "touch", isPrimary: true, clientX: from, clientY: 200, target };
    handlers.get("pointerdown")(event);
    if (cancel) handlers.get("pointercancel")(event);
    handlers.get("pointerup")({ ...event, clientX: from + dx, clientY: 200 + dy });
  }
  drag(10, 110, 12);
  drag(380, -110, 12);
  drag(180, 80, 108);
  drag(180, 80, 8, {});
  drag(180, 90, 8, map, true);
  drag(180, 28, 6);
  assert.equal(index, 0);
  drag(180, 89, 10);
  assert.equal(index, 2);
  drag(180, -104, -6);
  assert.equal(index, 0);
  drag(210, -104, -6);
  assert.equal(index, 1);
  detach();
  assert.equal(handlers.size, 0);
});

test("Rooftop cache survives route animation and invalidates on city or canvas size changes", () => {
  let tiles = 0, reused = 0;
  const fakeDocument = {
    createElement(name) {
      assert.equal(name, "canvas");
      tiles++;
      return { getContext: () => ({ drawImage() {} }) };
    },
  };
  const { paperCity } = load(marketing + "atlas-motion.ts", {}, "export { paperCity }", { document: fakeDocument });
  const noop = () => {};
  const ctx = {
    canvas: { width: 390, height: 310 }, beginPath: noop, closePath: noop, lineTo: noop, moveTo: noop,
    fill: noop, stroke: noop, save: noop, restore: noop, ellipse: noop, fillRect: noop, arc: noop,
    setLineDash: noop, quadraticCurveTo: noop, drawImage() { reused++; },
  };
  const cache = {};
  function paint(progress, city) {
    const pins = SAMPLES.map(() => ({ style: {} }));
    paperCity(ctx, ctx.canvas.width, ctx.canvas.height, progress, city, pins, cache);
    return pins.map(pin => [pin.style.left, pin.style.top]);
  }
  paint(.54, 0);
  assert.equal(tiles, 0);
  const start = paint(.72, 0);
  assert.deepEqual(paint(.98, 0), start);
  assert.deepEqual(paint(.8, 0), start);
  assert.equal(reused, 2);
  assert.equal(tiles, 1);
  paint(.93, 1);
  ctx.canvas.width = 640;
  paint(.92, 1);
  assert.equal(tiles, 3);
  assert.equal(reused, 2);
});

test("A guest draft restores in the manual form after sign-in and expires after half an hour", () => {
  const now = Date.now();
  function restore(minutes, query = "") {
    let stored = JSON.stringify({ created: now - minutes * 60000, location: "Lima", keyword: "Clinics" });
    let history;
    const state = [], effects = [];
    const react = {
      useState: initial => { const i = state.length; state.push(initial); return [initial, v => { state[i] = v; }]; },
      useCallback: fn => fn, useEffect: fn => effects.push(fn),
    };
    const { ScrapeConsole } = load("app/dashboard/components/scrape-console.tsx", {
      react, "framer-motion": { motion: {}, useReducedMotion: () => true },
    }, "", {
      window: { location: { search: query, pathname: "/dashboard", hash: "#top" },
        history: { replaceState(_state, _unused, url) { history = url; } } },
      sessionStorage: { getItem: () => stored, removeItem: () => { stored = null; } },
    });
    ScrapeConsole({ onComplete: () => assert.fail("Unexpected request") });
    effects[0]();
    assert.equal(stored, null);
    return { manual: state[6], draft: state[7], history };
  }
  assert.deepEqual(restore(8), { manual: true, draft: { location: "Lima", keyword: "Clinics" }, history: "/dashboard#top" });
  assert.deepEqual(restore(31), { manual: false, draft: null, history: undefined });
  assert.deepEqual(restore(1, "?keep=1&location=Tokyo&keyword=Shops"), {
    manual: true, draft: { location: "Tokyo", keyword: "Shops" }, history: "/dashboard?keep=1#top",
  });
});
