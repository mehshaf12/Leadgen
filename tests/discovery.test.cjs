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
  assert.equal(new Set(urls).size, 10);
  assert.equal(new Set(urls).size, urls.length);
  for (const tool of ["lead-tracking-spreadsheet", "web-design-outreach-templates"]) {
    assert.ok(urls.includes(data.site + "/" + tool));
  }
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
  for(const event of ["guide_search","template_download","opener_copy"]) {
    location.pathname = "/web-design-outreach-templates";
    record(event);
    assert.equal(window.dataLayer.at(-1)[1],event);
  }
  location.pathname = "/dashboard";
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

test("the tracker matches live export order and sample data is safe for spreadsheet import", () => {
  const read = f => fs.readFileSync(path.join(__dirname,"..",f),"utf8");
  const columns = read("app/api/businesses/export/route.ts").split("const CSV_COLUMNS = [")[1].split("]")[0].match(/\w+/g);
  const blank = read("public/lead-tracker.csv").trim().split(",");
  assert.deepEqual(blank.slice(0,columns.length),columns);
  assert.equal(blank[16],"stage");
  assert.equal(blank[20],"nextActionDate");
  const [header,...rows] = read("public/lead-tracker-example.csv").trim().split(/\r?\n/);
  assert.equal(header,blank.join(","));
  assert.equal(rows.length,3);
  for (const row of rows) {
    const values = row.split(",");
    assert.equal(values.length,blank.length);
    assert.ok(values.includes("Fictional example"));
    values.forEach(value => assert.doesNotMatch(value,/^[=+@-]/));
  }
});

test("homepage and guide previews are branded and use a landscape card", () => {
  const home = data.publicMeta("/", "Free Local Lead Finder", "Example");
  assert.match(home.title,/^LeadGen \| /);
  assert.equal(home.twitter.card,"summary_large_image");
  assert.equal(home.openGraph.images[0].url, data.site+"/share-card");
  assert.equal(home.openGraph.images[0].width,1200);
  assert.equal(home.openGraph.images[0].height,630);
});
