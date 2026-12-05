const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function load(file, modules, env) {
  const exports = {};
  const js = ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'), {
    fileName:file, compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  vm.runInNewContext(js,{exports,require:id=>{assert.ok(id in modules, id);return modules[id]},process:{env},console});
  return exports;
}
function harness({globalCount=0, minuteCount=0, dayCount=0, limit, remaining=50, active=0}={}) {
  const env={AUTH_SECRET:'test-only-not-a-real-secret'};
  if(limit!==undefined) env.SCRAPE_GLOBAL_DAILY_LIMIT=limit;
  const Prisma={TransactionIsolationLevel:{Serializable:'Serializable'}};
  const records=new Map();
  let reserved=0, jobs=0, workers=0;
  const rate=load('lib/security/rate-limit.ts',{'node:crypto':crypto,'@prisma/client':{Prisma},'@/lib/prisma':{}},env);
  const key=(scope,principal,max,window)=>rate.validatedKey(scope,principal,max,window);
  const keys=[key('scrape-org','org',30,60000),key('scrape-org-day','org',100,86400000),key('scrape-global-day','global',300,86400000)];
  [minuteCount,dayCount,globalCount].forEach((n,i)=>records.set(keys[i],n));
  const tx={
    securityRateEvent:{count:async({where})=>records.get(where.key)||0,create:async({data})=>records.set(data.key,(records.get(data.key)||0)+1)},
    organization:{findUnique:async()=>({leadLimit:50,leadsGenerated:50-remaining}),update:async({data})=>{reserved+=data.leadsGenerated.increment}},
    scrapeJob:{count:async()=>active,create:async({data})=>{jobs++;return {...data,id:'job'}}},
  };
  const prisma={$transaction:async(fn,opts)=>{
    assert.equal(opts.isolationLevel,'Serializable');
    const snapshot=new Map(records), before=[reserved,jobs];
    try{return await fn(tx)}catch(e){records.clear();for(const [k,v] of snapshot)records.set(k,v);[reserved,jobs]=before;throw e}
  }};
  const {startScrape}=load('lib/scrape/start-scrape.ts',{'next/server':{after:fn=>fn()},'@prisma/client':{Prisma},'@/lib/prisma':{prisma},'@/lib/usage':{getLeadUsage:async()=>({remaining:remaining-reserved})},'@/lib/security/rate-limit':rate,'@/lib/mock-scraper':{runMockScrapeJob:async()=>{workers++}}},env);
  return {run:count=>startScrape({userId:'user',organizationId:'org',keyword:'dentist',location:'Lahore',count}),state:()=>({counts:keys.map(k=>records.get(k)),reserved,jobs,workers})};
}
test('old global limit of 8 no longer blocks; default allows 300th job',async()=>{
  for(const globalCount of [8,100,299]){const h=harness({globalCount});await h.run();assert.deepEqual(h.state(),{counts:[1,1,globalCount+1],reserved:20,jobs:1,workers:1})}
});
test('global cap blocks the 301st job without consuming quota or local rate slots',async()=>{
  const h=harness({globalCount:300});await assert.rejects(h.run(),e=>e.status===429&&e.code==='SCRAPE_PLATFORM_DAILY_LIMIT');assert.deepEqual(h.state(),{counts:[0,0,300],reserved:0,jobs:0,workers:0});
});
test('environment override changes the cap without resetting existing counters',async()=>{
  const h=harness({globalCount:12,limit:'12'});await assert.rejects(h.run(),e=>e.code==='SCRAPE_PLATFORM_DAILY_LIMIT');
  const h2=harness({globalCount:12,limit:'13'});await h2.run();assert.equal(h2.state().counts[2],13);
});
test('invalid settings fail closed',async()=>{
  for(const limit of ['0','-1','1.5','abc','','1e3','9007199254740992']){const h=harness({limit});await assert.rejects(h.run(),/Invalid SCRAPE_GLOBAL_DAILY_LIMIT/);assert.equal(h.state().workers,0);assert.deepEqual(h.state().counts,[0,0,0])}
});
test('per-workspace minute and daily limits have distinct errors and rollback',async()=>{
  for(const [opts,code] of [[{minuteCount:30},'SCRAPE_WORKSPACE_MINUTE_LIMIT'],[{dayCount:100},'SCRAPE_WORKSPACE_DAILY_LIMIT']]){const h=harness(opts);const before=h.state();await assert.rejects(h.run(),e=>e.status===429&&e.code===code);assert.deepEqual(h.state(),before)}
});
test('lead quota and concurrency remain enforced before rate slots',async()=>{
  for(const [opts,code] of [[{remaining:0},'LEAD_LIMIT_REACHED'],[{active:4},'TOO_MANY_RUNNING_JOBS']]){const h=harness(opts);await assert.rejects(h.run(),e=>e.code===code);assert.deepEqual(h.state(),{counts:[0,0,0],reserved:0,jobs:0,workers:0})}
});

test('old workspace and concurrency limits no longer block valid requests',async()=>{
  const h=harness({minuteCount:6,dayCount:20,globalCount:100,active:2});await h.run(20);
  assert.deepEqual(h.state(),{counts:[7,21,101],reserved:20,jobs:1,workers:1});
});
test('new explicit scrape count limits are enforced before any paid work',async()=>{
  const h=harness();await assert.rejects(h.run(21),e=>e.code==='INVALID_COUNT');assert.equal(h.state().workers,0);
  await h.run(20);assert.equal(h.state().reserved,20);
});

test('Apify input accepts new maximum and rejects an oversized request',()=>{
  const {mapsInput}=load('lib/scrape/maps-input.ts',{},{});
  assert.equal(mapsInput('dentist','Lahore',20).maxCrawledPlacesPerSearch,20);
  assert.throws(()=>mapsInput('dentist','Lahore',21));
});
test('AI proposals use the same concurrency and count boundaries as job start',async()=>{
  for(const active of [2,3,4]){
    let created;
    const prisma={scrapeJob:{count:async()=>active},chatScrapeProposal:{create:async({data})=>{created=data;return {...data,id:'p'}}}};
    const {createProposal}=load('lib/chat/proposals.ts',{'@/lib/prisma':{prisma},'@/lib/usage':{getLeadUsage:async()=>({remaining:50})}},{});
    const result=await createProposal('user','org','dentist','Lahore',20);
    if(active===4){assert.ok(result.error);assert.equal(created,undefined)}else{assert.equal(result.proposal.count,20);assert.equal(created.requestedCount,20)}
  }
});
