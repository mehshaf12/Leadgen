const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function load(file, modules, env = {}) {
  const exports = {};
  const {outputText, diagnostics} = ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'), {
    fileName:file, reportDiagnostics:true, compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  });
  assert.equal(diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
  vm.runInNewContext(outputText,{exports,require:id=>{assert.ok(id in modules,id);return modules[id]},process:{env},console});
  return exports;
}
function harness({globalCount=0,minuteCount=0,dayCount=0,limit=50,remaining=50,active=0,dbError,envOverride,proposal=false}={}) {
  const env={AUTH_SECRET:'test-only',SCRAPE_GLOBAL_DAILY_LIMIT:envOverride};
  const Prisma={TransactionIsolationLevel:{Serializable:'Serializable'}};
  const rate=load('lib/security/rate-limit.ts',{'node:crypto':crypto,'@prisma/client':{Prisma},'@/lib/prisma':{}},env);
  const keys=[rate.validatedKey('scrape-org','org',30,60000),rate.validatedKey('scrape-org-day','org',100,86400000),rate.validatedKey('scrape-global-day','global',300,86400000)];
  const counters=new Map(keys.map((k,i)=>[k,[minuteCount,dayCount,globalCount][i]]));
  let lastJob;
  let reserved=0,jobs=0,workers=0,proposalState='PENDING';
  const tx={
    securityRateEvent:{count:async({where})=>counters.get(where.key)||0,create:async({data})=>counters.set(data.key,(counters.get(data.key)||0)+1)},
    organization:{findUnique:async()=>({leadLimit:limit,leadsGenerated:limit-remaining}),update:async({data})=>{reserved+=data.leadsGenerated.increment}},
    scrapeJob:{count:async()=>active,create:async({data})=>{
      // Model the actual existing SQL CHECK constraint, absent from previous tests.
      assert.ok(data.requestedCount>=1&&data.requestedCount<=10);
      assert.equal(data.reservedCount,data.requestedCount);
      assert.equal(data.status,'PENDING');
      if(dbError)throw dbError;
      lastJob=data; jobs++;return {...data,id:'job'};
    }},
    chatScrapeProposal:{findFirst:async()=>proposal?{status:proposalState,expiresAt:new Date(Date.now()+60000)}:null,
      updateMany:async()=>{proposalState='EXECUTING';return {count:1}},update:async()=>{proposalState='COMPLETED'}},
  };
  const prisma={$transaction:async(fn,opts)=>{
    assert.equal(opts.isolationLevel,'Serializable');
    const snapshot=new Map(counters),before=[reserved,jobs,proposalState];
    try{return await fn(tx)}catch(e){counters.clear();for(const [k,v] of snapshot)counters.set(k,v);[reserved,jobs,proposalState]=before;throw e}
  }};
  const {startScrape}=load('lib/scrape/start-scrape.ts',{'next/server':{after:fn=>fn()},'@prisma/client':{Prisma},'@/lib/prisma':{prisma},'@/lib/usage':{getLeadUsage:async()=>({remaining:remaining-reserved})},'@/lib/security/rate-limit':rate,'@/lib/mock-scraper':{runMockScrapeJob:async()=>{workers++}},'@/lib/search-client':load('lib/search-client.ts',{})},env);
  return {lastJob:()=>lastJob,run:(count,keyword='dentist',location='Lahore')=>startScrape({userId:'user',organizationId:'org',keyword,location,count,...(proposal?{proposalId:'proposal'}:{})}),state:()=>({counts:keys.map(k=>counters.get(k)),reserved,jobs,workers,proposalState})};
}
test('manual scrape passes original 8-job threshold with database-compatible 10-lead reservation',async()=>{
  for(const globalCount of [8,100,299]){const h=harness({globalCount});await h.run();assert.deepEqual(h.state(),{counts:[1,1,globalCount+1],reserved:10,jobs:1,workers:1,proposalState:'PENDING'})}
});
test('old minute and daily thresholds no longer block ordinary usage',async()=>{
  const h=harness({minuteCount:6,dayCount:20,globalCount:8});await h.run();assert.deepEqual(h.state().counts,[7,21,9]);
});
test('new rate caps block without spending credits or changing other counters',async()=>{
  for(const [opts,message] of [[{minuteCount:30},/this minute/],[{dayCount:100},/workspace reached/],[{globalCount:300},/shared 24-hour/]]){
    const h=harness(opts);const before=h.state();await assert.rejects(h.run(),e=>e.status===429&&e.code==='RATE_LIMITED'&&message.test(e.message));assert.deepEqual(h.state(),before);
  }
});
test('configuration override from failed release cannot produce an unexpected exception',async()=>{
  for(const envOverride of ['0','abc','100','',undefined]){const h=harness({globalCount:8,envOverride});await h.run();assert.equal(h.state().reserved,10)}
});
test('original quota and concurrency invariants preserved',async()=>{
  for(const [opts,count,code] of [[{},11,'INVALID_COUNT'],[{remaining:0},undefined,'LEAD_LIMIT_REACHED'],[{remaining:5},6,'LEAD_LIMIT_REACHED'],[{active:2},undefined,'TOO_MANY_RUNNING_JOBS']]){const h=harness(opts);const before=h.state();await assert.rejects(h.run(count),e=>e.code===code);assert.deepEqual(h.state(),before)}
  const h=harness({remaining:5});await h.run();assert.equal(h.state().reserved,5);
});
test('AI-confirmed scrape uses exact approved count; repeated approval cannot start another job',async()=>{
  const h=harness({proposal:true,globalCount:8});await h.run(4);assert.equal(h.state().reserved,4);assert.equal(h.state().proposalState,'COMPLETED');const before=h.state();await assert.rejects(h.run(4),e=>e.code==='ALREADY_USED');assert.deepEqual(h.state(),before);
});
test('transaction failure rolls back counters, quota and proposal; no worker starts',async()=>{
  const error=Object.assign(new Error('test'),{code:'P2004'});const h=harness({dbError:error,proposal:true,globalCount:8});const before=h.state();await assert.rejects(h.run(4),e=>e===error);assert.deepEqual(h.state(),before);
});
test('serialization contention does not start a second worker',async()=>{
  const h=harness({dbError:Object.assign(new Error('test'),{code:'P2034'})});const before=h.state();await assert.rejects(h.run(),e=>e.status===409&&e.code==='RETRY');assert.deepEqual(h.state(),before);
});
test('safe logger includes database classifications without raw exception text or credentials',()=>{
  const {safeScrapeError}=load('lib/scrape/safe-error-log.ts',{});
  const error={name:'PrismaClientKnownRequestError',code:'P2004',message:'postgresql://SECRET password=SECRET',meta:{driverAdapterError:{name:'DriverAdapterError',cause:{kind:'ConstraintViolation',originalCode:'23514',originalMessage:'scrape_reservation PRIVATE DATA'}}}};
  error.cause=error;const log=safeScrapeError(error);assert.match(log,/P2004/);assert.match(log,/23514/);assert.match(log,/scrape_reservation/);assert.doesNotMatch(log,/SECRET|PRIVATE DATA|postgresql/);
});
test('both real routes retain safe diagnostics and original manual validation',()=>{
  const manual=fs.readFileSync(path.join(root,'app/api/scrape/route.ts'),'utf8');const ai=fs.readFileSync(path.join(root,'app/api/chat/confirm-scrape/route.ts'),'utf8');
  assert.match(manual,/max\(10\)/);assert.match(manual,/safeScrapeError\(e\)/);assert.match(ai,/safeScrapeError\(error\)/);assert.match(ai,/count:proposal.requestedCount/);
  const input=load('lib/scrape/maps-input.ts',{});assert.equal(input.mapsInput('dentist','Lahore',10).maxCrawledPlacesPerSearch,10);assert.throws(()=>input.mapsInput('dentist','Lahore',11));
});

test('malformed manual and confirmed search are rejected before reservations or provider starts',async()=>{
  for(const proposal of [false,true]){const h=harness({proposal});const before=h.state();await assert.rejects(h.run(4,'d??...,>>','Islamabad'),e=>e.status===400&&e.code==='VALIDATION_FAILED');assert.deepEqual(h.state(),before);}
});

test('DG Khan manual searches use the full city with partial and reset allowances',async()=>{
  const maps=load('lib/scrape/maps-input.ts',{});
  for(const [remaining,expected] of [[14,10],[80,10],[4,4]]) {
    for(const city of ['dgkhan','DG Khan','D.G. Khan','Dera Ghazi Khan']) {
      const h=harness({limit:80,remaining});
      await h.run(undefined,'Restaurants',city);
      assert.equal(h.lastJob().location,'Dera Ghazi Khan');
      assert.equal(maps.mapsInput(h.lastJob().keyword,h.lastJob().location,expected).locationQuery,'Dera Ghazi Khan');
      assert.equal(h.state().reserved,expected);
      assert.equal(h.state().workers,1);
    }
  }
  const h=harness({limit:80,remaining:0});
  await assert.rejects(h.run(undefined,'Restaurants','dgkhan'),{code:'LEAD_LIMIT_REACHED'});
  assert.equal(h.state().jobs,0);
  const {normalizeSearchCity}=load('lib/search-client.ts',{});
  assert.equal(normalizeSearchCity('DG Khan Road, Multan'),'DG Khan Road, Multan');
  assert.equal(normalizeSearchCity('dgkhan, PK'),'Dera Ghazi Khan, Pakistan');
});
test('provider failure distinguishes released reservations from limit errors',()=>{
  const {jobFailureMessage}=load('lib/scrape/job-failure.ts',{});
  assert.match(jobFailureMessage('FAILED','Provider search failed. Allowance released.'),/No leads were charged/);
  assert.doesNotMatch(jobFailureMessage('FAILED','private error'),/private|allowance|charged/i);
});
