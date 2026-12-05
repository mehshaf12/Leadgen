const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const source = file => fs.readFileSync(path.join(root, file), 'utf8');
const origin = 'https://tryleadgen.app';
const fallbackUrl = `${origin}/pwa/offline.html`;
const cacheName = 'leadgen-pwa-offline-v1';

function harness({ networkError = false, missingFallback = false, cacheError = false, installResponse, response } = {}) {
  const listeners = new Map(), calls = [], writes = [], deletions = [];
  const saved = new Map();
  let claimed = false;
  const fallback = new Response('offline page', { headers: { 'content-type': 'text/html' } });
  if (!missingFallback) saved.set(fallbackUrl, fallback);
  const liveResponse = response || new Response('private live response');
  const cache = {
    async put(key, value) { writes.push(key); saved.set(key, value); },
    async match(key) { return saved.get(key); },
  };
  const self = {
    location: { origin },
    addEventListener(name, handler) { listeners.set(name, handler); },
    clients: { async claim() { claimed = true; } },
  };
  const caches = {
    async open(name) { assert.equal(name, cacheName); if (cacheError) throw Error('storage unavailable'); return cache; },
    async keys() { return [cacheName, 'leadgen-pwa-offline-v0', 'unrelated-cache']; },
    async delete(name) { deletions.push(name); return true; },
  };
  const fetch = async (req, options) => {
    calls.push({ req, options });
    if (typeof req === 'string') return installResponse || fallback;
    if (networkError) throw new TypeError('network error');
    return liveResponse;
  };
  vm.runInNewContext(source('public/sw.js'), { self, caches, fetch, URL, Response, Error });
  function lifecycle(name) { let task; listeners.get(name)({ waitUntil(p) { task = p; } }); return task; }
  function dispatch(request) { let task; listeners.get('fetch')({ request, respondWith(p) { task = p; } }); return task; }
  return { lifecycle, dispatch, calls, writes, deletions, fallback, liveResponse, claimed: () => claimed };
}
function nav(route, overrides = {}) { return { url: new URL(route, origin).href, method: 'GET', mode: 'navigate', destination: 'document', ...overrides }; }

test('manifest has standalone display, root scope, local launch target and real correctly sized icons', () => {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(source('app/manifest.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports });
  const m = exports.default();
  assert.equal(m.display, 'standalone'); assert.equal(m.id, '/'); assert.equal(m.start_url, '/'); assert.equal(m.scope, '/');
  assert.ok(m.icons.some(icon => icon.purpose === 'maskable'));
  for (const icon of [...m.icons, ...m.shortcuts.flatMap(item => item.icons)]) {
    assert.match(icon.src, /^\/pwa\//);
    const png = fs.readFileSync(path.join(root, 'public', icon.src));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes);
  }
});
test('worker installs exactly one static offline document with no credentials', async () => {
  const h = harness(); await h.lifecycle('install');
  assert.deepEqual(h.writes, [fallbackUrl]); assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].options.credentials, 'omit'); assert.equal(h.calls[0].options.redirect, 'error');
});
test('worker installation rejects bad HTTP status or a non-HTML fallback', async () => {
  for (const installResponse of [new Response('bad', { status: 500 }), new Response('{}', { headers: { 'content-type': 'application/json' } })]) {
    const h = harness({ installResponse }); await assert.rejects(h.lifecycle('install')); assert.equal(h.writes.length, 0);
  }
});
test('activation cleans only outdated LeadGen offline caches', async () => {
  const h = harness(); await h.lifecycle('activate'); assert.deepEqual(h.deletions, ['leadgen-pwa-offline-v0']); assert.equal(h.claimed(), true);
});
test('auth, admin, APIs, mutations, RSC, assets, external requests and query navigation bypass worker', () => {
  const h = harness();
  const requests = ['/login', '/register', '/api/auth/callback/google?code=fake', '/api/auth/session', '/api/scrape', '/api/chat', '/api/businesses', '/api/businesses/export', '/admin', '/dashboard', '/dashboard/favorites', '/dashboard/account', '/dashboard?code=fake', '/_next/static/chunk.js', '/pwa/icon-192.png', 'https://accounts.google.com/'].map(route => nav(route));
  requests.push(nav('/', { method: 'POST' }), nav('/', { mode: 'cors', destination: '' }), nav('/', { mode: 'same-origin', destination: '' }), nav('/', { destination: 'iframe' }));
  for (const req of requests) assert.equal(h.dispatch(req), undefined, req.url);
  assert.equal(h.calls.length, 0); assert.equal(h.writes.length, 0);
});
test('online navigation forwards original request without copying or caching response', async () => {
  const h = harness(); const req = nav('/', { credentials: 'include', redirect: 'manual' });
  assert.equal(await h.dispatch(req), h.liveResponse); assert.equal(h.calls[0].req, req); assert.equal(h.calls[0].options, undefined); assert.equal(h.writes.length, 0);
});
test('HTTP errors and redirects are not converted to offline fallback', async () => {
  for (const response of [new Response('denied', { status: 401 }), new Response('error', { status: 500 }), new Response(null, { status: 307, headers: { location: '/login' } })]) {
    const h = harness({ response }); assert.equal(await h.dispatch(nav('/')), response); assert.equal(h.writes.length, 0);
  }
});
test('network failure on eligible pages returns generic offline fallback, not private data', async () => {
  const h = harness({ networkError: true });
  for (const route of ['/', '/about', '/find-businesses', '/install']) assert.equal(await h.dispatch(nav(route)), h.fallback);
  assert.equal(h.writes.length, 0);
});
test('missing or inaccessible offline cache fails safely with no-store message', async () => {
  for (const options of [{ missingFallback: true }, { cacheError: true }]) {
    const h = harness({ networkError: true, ...options }); const response = await h.dispatch(nav('/'));
    assert.equal(response.status, 503); assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});
test('worker registers in production only, with no forced reload or API permissions', () => {
  const runtime = source('components/pwa/pwa-runtime.tsx');
  assert.match(runtime, /NODE_ENV === "production"/); assert.match(runtime, /window\.isSecureContext/);
  assert.match(runtime, /register\("\/sw\.js", \{ scope: "\/", updateViaCache: "none" \}\)/);
  assert.doesNotMatch(runtime, /Notification\.requestPermission|location\.reload|localStorage|sessionStorage/);
  assert.match(source('next.config.ts'), /source: "\/sw\.js"/);
  assert.match(source('app/layout.tsx'), /<PwaRuntime \/>/);
});
test('new TypeScript and TSX files parse without syntax errors', () => {
  for (const file of ['app/layout.tsx', 'app/manifest.ts', 'app/install/page.tsx', 'components/pwa/pwa-runtime.tsx', 'components/pwa/install-guide.tsx', 'next.config.ts']) {
    const result = ts.transpileModule(source(file), { fileName: file, reportDiagnostics: true, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } });
    assert.deepEqual(result.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error), [], file);
  }
});

function runtimeHarness({ production = true, secure = true, standalone = false, rejectRegistration = false } = {}) {
  const events = new Map(), registrations = [], warnings = [];
  let cleanup;
  const media = { matches: standalone, addEventListener() {}, removeEventListener() {} };
  const window = { isSecureContext: secure, matchMedia: () => media,
    addEventListener(name, listener) { events.set(name, listener); }, removeEventListener(name) { events.delete(name); } };
  const navigator = { serviceWorker: { async register(...args) { registrations.push(args); if (rejectRegistration) throw new Error('denied'); } } };
  const exports = {};
  const react = { useEffect(effect) { cleanup = effect(); }, useSyncExternalStore(_sub, snapshot) { return snapshot(); } };
  const compiled = ts.transpileModule(source('components/pwa/pwa-runtime.tsx'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(compiled, { exports, require: id => { assert.equal(id, 'react'); return react; }, window, navigator, process: { env: { NODE_ENV: production ? 'production' : 'development' } }, console: { warn: (...args) => warnings.push(args) } });
  assert.equal(exports.PwaRuntime(), null);
  return { exports, events, registrations, warnings, cleanup };
}
test('root integration renders nothing and registers only in a secure production context', async () => {
  const h = runtimeHarness(); assert.equal(h.registrations.length, 1); assert.equal(h.registrations[0][0], '/sw.js');
  assert.equal(h.registrations[0][1].scope, '/'); assert.equal(h.registrations[0][1].updateViaCache, 'none');
  for (const opts of [{ production: false }, { secure: false }]) assert.equal(runtimeHarness(opts).registrations.length, 0);
  const denied = runtimeHarness({ rejectRegistration: true }); await new Promise(resolve => setImmediate(resolve)); assert.equal(denied.warnings.length, 1);
  h.cleanup(); assert.equal(h.events.size, 0);
});
test('install prompt is captured, consumed once on demand and installed state follows browser event', async () => {
  const h = runtimeHarness(); let deferred = 0, prompts = 0;
  const event = { preventDefault() { deferred++; }, async prompt() { prompts++; }, userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }) };
  h.events.get('beforeinstallprompt')(event);
  assert.equal(deferred, 1); assert.equal(h.exports.usePwaInstall().prompt, event);
  assert.equal(await h.exports.requestPwaInstall(), 'accepted'); assert.equal(prompts, 1);
  assert.equal(await h.exports.requestPwaInstall(), 'unavailable'); assert.equal(prompts, 1);
  h.events.get('appinstalled')(); assert.equal(h.exports.usePwaInstall().installed, true);
});
test('standalone launch does not offer an install prompt and rejected prompt falls back gracefully', async () => {
  const standalone = runtimeHarness({ standalone: true }); assert.equal(standalone.exports.usePwaInstall().installed, true);
  standalone.events.get('beforeinstallprompt')({ preventDefault() { assert.fail('unexpected prompt'); } });
  assert.equal(await standalone.exports.requestPwaInstall(), 'unavailable');
  const browser = runtimeHarness(); browser.events.get('beforeinstallprompt')({ preventDefault() {}, async prompt() { throw new Error('not eligible'); } });
  assert.equal(await browser.exports.requestPwaInstall(), 'unavailable');
});
