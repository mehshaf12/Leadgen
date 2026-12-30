const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const path = require("node:path");
function load(file, context = {}) {
  const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const code = ts.transpileModule(source, {fileName:file, compilerOptions:{
    module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, jsx:ts.JsxEmit.ReactJSX
  }}).outputText;
  const exports = {};
  vm.runInNewContext(code, {exports, URL, require: id => id === "@/lib/discovery" ? data : {}, ...context});
  return exports;
}
const data = load("lib/discovery.ts");
test("sitemap contains only public pages and every guide has its own canonical URL", () => {
  const urls = load("app/sitemap.ts").default().map(item => item.url);
  assert.equal(new Set(urls).size, 8);
  for (const url of urls) {
    assert.equal(new URL(url).origin, "https://tryleadgen.app");
    assert.doesNotMatch(url, /dashboard|admin|login|register|api|\?/);
    assert.ok(fs.existsSync(path.join(__dirname, "..", "app", new URL(url).pathname, "page.tsx")));
  }
  for (const slug of data.slugs) {
    const g = data.guides[slug];
    const meta = data.publicMeta("/"+slug,g.title,g.description);
    assert.equal(meta.alternates.canonical, data.site + "/" + slug);
    assert.ok(urls.includes(meta.alternates.canonical));
    assert.equal(meta.robots.index,true);
  }
  assert.equal(load("app/robots.ts").default().sitemap, data.site + "/sitemap.xml");
});
test("analytics skips unconsented views and keeps user input out of event data", () => {
  const window = {};
  let consent = "no";
  const location = { origin:data.site, pathname:"/dashboard", search:"?keyword=PRIVATE" };
  const scripts = [];
  const {record} = load("components/site-analytics.tsx", {
    window, location, localStorage:{getItem:()=>consent},
    document:{createElement:()=>({}),head:{append:x=>scripts.push(x)}},
    process:{env:{NEXT_PUBLIC_GA_MEASUREMENT_ID:"G-TEST123"}}
  });
  record("page_view");
  assert.equal(scripts.length,0);
  consent = "yes";
  record("search_completed");
  record("page_view");
  assert.equal(scripts.length,1);
  assert.doesNotMatch(JSON.stringify(window.dataLayer), /PRIVATE/);
  assert.equal(window.dataLayer.at(-2)[1], "search_completed");
  const count = window.dataLayer.length;
  location.pathname = "/admin";
  record("page_view");
  assert.equal(window.dataLayer.length,count);
});
