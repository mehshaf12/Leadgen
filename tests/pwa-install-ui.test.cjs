const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const guideSource = read('components/pwa/install-guide.tsx');
const navSource = read('components/marketing/nav-bar.tsx');
const jsx = (type, props) => ({ type, props: props || {} });
function guideHarness({ ua = '', maxTouchPoints = 0, installed = false, prompt = null, result = 'accepted' } = {}) {
  let cursor = 0, calls = 0;
  const values = [];
  const exports = {};
  const react = {
    useState(initial) { const i = cursor++; if (!(i in values)) values[i] = initial; return [values[i], v => { values[i] = v; }]; },
    useSyncExternalStore(_subscribe, snapshot) { return snapshot(); },
  };
  const modules = {
    react, 'react/jsx-runtime': { jsx, jsxs: jsx }, 'next/link': { default: 'Link' },
    'lucide-react': new Proxy({}, { get: (_, name) => String(name) }),
    './pwa-runtime': { usePwaInstall: () => ({ installed, prompt }), requestPwaInstall: async () => { calls++; return result; } },
    './install-guide.module.css': { default: new Proxy({}, { get: (_, name) => String(name) }) },
  };
  const compiled = ts.transpileModule(guideSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: false, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(compiled, { exports, require: id => { assert.ok(id in modules, id); return modules[id]; }, navigator: { userAgent: ua, maxTouchPoints } });
  return { render() { cursor = 0; return exports.InstallGuide(); }, calls: () => calls };
}
function nodes(tree) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return [tree, ...nodes(tree.props?.children)];
}
function text(tree) {
  if (tree == null || typeof tree === 'boolean') return '';
  if (Array.isArray(tree)) return tree.map(text).join(' ');
  if (typeof tree === 'object') return text(tree.props?.children);
  return String(tree);
}
const get = (tree, predicate) => nodes(tree).find(predicate);
const active = tree => get(tree, n => n.type === 'button' && n.props['aria-pressed'] === true);
const primary = tree => get(tree, n => n.props?.className === 'primary');

test('navbar contains one shared installation button in both visible navigation layouts', () => {
  assert.equal((navSource.match(/<InstallAppButton onClick=/g) || []).length, 2);
  assert.equal((navSource.match(/!pwaInstalled &&/g) || []).length, 2);
  assert.doesNotMatch(navSource, /href="\/install"/);
  assert.match(navSource, /Desktop actions[\s\S]*?hidden items-center gap-1\.5 lg:flex[\s\S]*?<InstallAppButton/);
  assert.match(navSource, /Mobile actions:[\s\S]*?lg:hidden[\s\S]*?<InstallAppButton/);
  assert.match(navSource, /id="mobile-navigation"[\s\S]*?!pwaInstalled &&[\s\S]*?<InstallAppButton/);
  const phone = navSource.split("Mobile actions:")[1].split('aria-label={mobileOpen')[0];
  assert.match(phone, /nav-chat-direct[^>]*>LeadGen AI/);
  assert.doesNotMatch(phone, /InstallAppButton/);
  assert.match(navSource, /<MobileInstallTab menuOpen=\{mobileOpen\}/);
  assert.match(phone, /nav-find[\s\S]*?Find businesses/);
  assert.doesNotMatch(navSource, /requestPwaInstall\(|beforeinstallprompt/);
});
test('device detection handles desktop, Android, iPhone and desktop-mode iPad', () => {
  for (const [ua, maxTouchPoints, label] of [['Windows NT',0,'Desktop'], ['Android',5,'Android'], ['iPhone',5,'iPhone / iPad'], ['Macintosh',5,'iPhone / iPad']]) {
    const tree = guideHarness({ ua, maxTouchPoints }).render();
    assert.ok(text(active(tree)).includes(label));
  }
});
test('device selector can show alternative instructions', () => {
  const h = guideHarness({ ua: 'Android' });
  const button = get(h.render(), n => n.type === 'button' && text(n).includes('iPhone / iPad'));
  button.props.onClick();
  const tree = h.render();
  assert.ok(text(active(tree)).includes('iPhone / iPad'));
  assert.match(text(tree), /Add to Home Screen/);
});
test('no browser prompt falls back to a real instructions link', () => {
  const h = guideHarness(); const cta = primary(h.render());
  assert.equal(cta.type, 'a'); assert.equal(cta.props.href, '#installation-steps');
  assert.equal(h.calls(), 0);
});
test('available native prompt is invoked only by click and provides feedback', async () => {
  for (const result of ['accepted', 'dismissed', 'unavailable']) {
    const h = guideHarness({ prompt: {}, result }); const cta = primary(h.render());
    assert.equal(cta.type, 'button'); assert.equal(h.calls(), 0);
    const pending = cta.props.onClick(); assert.equal(primary(h.render()).props.disabled, true);
    await pending; assert.equal(h.calls(), 1);
    assert.match(text(get(h.render(), n => n.props?.role === 'status')), /Installation accepted|Installation dismissed|automatic prompt is unavailable/);
  }
});
test('installed state does not show a new installation prompt', () => {
  const h = guideHarness({ installed: true, prompt: {} });
  const cta = primary(h.render()); assert.equal(cta.props.href, '/'); assert.match(text(cta), /Open LeadGen/); assert.equal(h.calls(), 0);
});
test('changed TSX parses without errors', () => {
  for (const [fileName, source] of [['nav-bar.tsx', navSource], ['install-guide.tsx', guideSource]]) {
    const out = ts.transpileModule(source, { fileName, reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } });
    assert.deepEqual(out.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error), []);
  }
});
