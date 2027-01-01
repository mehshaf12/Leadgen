const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const path = require("node:path");
const site = "https://tryleadgen.app";
function load(file, deps = {}, env = {}) {
  const src = fs.readFileSync(path.join(__dirname,"..",file),"utf8");
  const code = ts.transpileModule(src,{fileName:file,compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX
  }}).outputText;
  const exports = {};
  vm.runInNewContext(code,{exports,Response,URL,URLSearchParams,TextDecoder,Buffer,process:{env:{}},
    require: id => deps[id] ?? (id === "@/lib/discovery" ? {site,publicPaths:["/"]} : {}),...env});
  return exports;
}

test("default traffic is cookie-free, excludes identifiers and honors opt-outs",()=>{
  const events = [];
  let choice = null;
  const env = {location:{origin:site,pathname:"/",search:"?utm_source=producthunt&email=private"},
    navigator:{},document:{referrer:"https://example.com/private"},window:{},
    localStorage:{getItem:()=>choice},fetch:async (url,opts)=> events.push({url,opts})};
  const client = load("components/site-analytics.tsx",{},env);
  client.record("page_view",true);
  assert.equal(events.length,1);
  const {url,opts} = events[0];
  assert.equal(url,"/api/traffic");
  assert.deepEqual(JSON.parse(opts.body),{path:"/",event:"page_view",source:"Product Hunt"});
  assert.equal(opts.credentials,"omit");
  assert.equal(opts.referrerPolicy,"origin");
  assert.equal(env.window.dataLayer,undefined);
  choice="no"; client.record("page_view");
  choice=null; env.navigator.globalPrivacyControl=true; client.record("sign_up");
  env.navigator.globalPrivacyControl=false; env.location.pathname="/admin"; client.record("page_view");
  assert.equal(events.length,1);
});
test("only allowed counters reach the database",async()=>{
  const queries=[];
  const {POST}=load("app/api/traffic/route.ts",{
    "@/lib/security/requests":load("lib/security/requests.ts"),
    "@/lib/prisma":{prisma:{$executeRaw:async (_, ...values)=>queries.push(values)}}});
  function post(data,origin=site){
    const req=new Request(site+"/api/traffic",{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify(data)});
    req.nextUrl=new URL(req.url);
    return POST(req).then(r=>r.status);
  }
  const d={event:"page_view",path:"/",source:"Google"};
  assert.equal(await post(d),204);
  assert.equal(await post(d,"https://example.com"),403);
  for(const override of [{path:"/admin"},{path:"/?private"},{source:"private"},{email:"private"},{event:"unknown"}])
    assert.equal(await post({...d,...override}),400);
  assert.equal(await post({...d,source:"a".repeat(256)}),413);
  assert.deepEqual(queries,[["page_view","/","Google"]]);
});
test("admin check runs before any traffic query",async()=>{
  let ran=false;
  const panel=load("app/admin/traffic/page.tsx",{
    "@/lib/admin":{requireAdminPage:async()=>{throw Error("blocked")}},
    "@/lib/prisma":{prisma:{$queryRaw:async()=>{ran=true}}}});
  await assert.rejects(panel.default(),/blocked/);
  assert.equal(ran,false);
});
