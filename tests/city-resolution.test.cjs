const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const data=require("../lib/world-cities.json");
function fixture({reply="Islamabad",reached=false,offline=false,blocked=false}={}) {
  const calls={ai:0,starts:[],limits:[]};
  class SecurityRateLimitError extends Error {}
  const bindings={
    "@/lib/world-cities.json":data,
    "@/lib/chat/access":{chatAccess:async()=>({organizationId:"org",userId:"user"}),ChatAccessError:class extends Error{}},
    "@/lib/usage":{getLeadUsage:async()=>({reached})},
    "@/lib/scrape/safe-error-log":{safeScrapeError:()=>""},
    "@/lib/scrape/start-scrape":{startScrape:async args=>{calls.starts.push(args);return {jobId:"id"}},ScrapeStartError:class extends Error{}},
    "@/lib/security/requests":{readLimitedJson:async x=>x,RequestSecurityError:class extends Error{}},
    "@/lib/security/rate-limit":{SecurityRateLimitError,enforceSecurityRateLimit:async name=>{
      calls.limits.push(name); if(blocked) throw new SecurityRateLimitError();
    }},
    "next/server":{NextResponse:{json:(body,{status})=>({body,status})}},
    "@google/genai":{Type:{},GoogleGenAI:class {
      models={generateContent:async()=>{calls.ai++; if(offline) throw Error("unavailable");return {text:JSON.stringify({city:reply})}}};
    }},
  };
  function load(id) {
    if (id in bindings) return bindings[id];
    if (!id.startsWith("@/")) return require(id);
    const source=fs.readFileSync(path.join(__dirname,"..",id.slice(2)+".ts"),"utf8");
    const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
    const exp={};
    Function("require","exports","process",js)(load,exp,{env:{GEMINI_API_KEY:"fixture"}});
    return bindings[id]=exp;
  }
  const {POST}=load("@/app/api/scrape/route");
  return {calls,lookup:load("@/lib/city-index").lookup,submit:location=>POST({manual:true,location,keyword:"Restaurants"})};
}

test("manual POST expands familiar cities and clear typos without AI",async()=>{
  const f=fixture();
  for (const [raw,expected] of Object.entries({
    dgkhan:"Dera Ghazi Khan, Pakistan","D.G. Khan":"Dera Ghazi Khan, Pakistan",ISB:"Islamabad, Pakistan",
    khi:"Karachi, Pakistan",nyc:"New York City, United States",dxb:"Dubai, United Arab Emirates",
    lahroe:"Lahore, Pakistan","I-8, Islamabad":"I-8, Islamabad, Pakistan","London, UK":"London, United Kingdom",
    "Sao Paulo":"S\u00e3o Paulo, Brazil"
  })) {
    const before=f.calls.starts.length;
    assert.equal((await f.submit(raw)).status,202,raw);
    assert.equal(f.calls.starts.length,before+1);
    assert.equal(f.calls.starts.at(-1).location,expected);
  }
  assert.equal(f.calls.ai,0);
  assert.ok(f.lookup("Islama",true).options.includes("Islamabad, Pakistan"));
});

test("ambiguous input must be resolved before a lead reservation",async()=>{
  const f=fixture();
  for(const raw of ["Hyderabad","London","Austin","londen"]){
    const result=await f.submit(raw);
    assert.equal(result.status,422);
    assert.ok(result.body.options.length>=2);
    for(const city of result.body.options)assert.equal(f.lookup(city).location,city);
  }
  assert.equal(f.calls.starts.length,0);
  assert.equal(f.calls.ai,0);
  assert.equal((await f.submit("Hyderabad, Pakistan")).status,202);
});
test("unknown location only offers a verified AI suggestion, then reuses it",async()=>{
  const f=fixture();
  for(let i=0;i<2;i++){
    const r=await f.submit("islmabddx");
    assert.equal(r.status,422);
    assert.deepEqual(r.body.options,["Islamabad, Pakistan"]);
  }
  assert.equal(f.calls.ai,1);
  assert.equal(f.calls.limits.length,3);
  assert.equal(f.calls.starts.length,0);
  assert.equal((await f.submit("Islamabad, Pakistan")).status,202);
  assert.equal(f.calls.ai,1);
});
test("gibberish, outage, AI rate limit and exhaustion never create a paid job",async()=>{
  for (const config of [{reply:"qzxqzxqzx"},{offline:true},{blocked:true},{reached:true}]){
    const f=fixture(config);
    const result=await f.submit("qzxqzxqzx");
    assert.equal(result.status,config.reached?403:422);
    assert.deepEqual(result.body.options,[]);
    assert.equal(f.calls.starts.length,0);
    if(config.blocked||config.reached)assert.equal(f.calls.ai,0);
  }
});
test("city index choices round trip even after punctuation and accent folding",()=>{
  const {lookup}=fixture();
  const keys=data.keys.split("|");
  assert.equal(keys.length,data.rows.length);
  assert.ok(keys.length>25000);
  for (const k of keys) for (const city of lookup(k,false,false).options)
    assert.equal(lookup(city,false,false).location,city);
});
test("phone reuses both desktop quick filters",()=>{
  const css=fs.readFileSync(path.join(__dirname,"../app/racing.css"),"utf8");
  assert.doesNotMatch(css,/#saved-leads>\.coast-filters\s*\{display:none/);
  assert.match(css,/@media \(max-width:767px\)[^{]*\{[^@]*#saved-leads>\.coast-filters\s*\{display:flex/);
});

