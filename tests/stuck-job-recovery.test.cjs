const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname,'..');
const read = name => fs.readFileSync(path.join(root,name),'utf8');
function load(name, modules, env={APIFY_API_TOKEN:'mock'}) {
  const exports = {};
  const result=ts.transpileModule(read(name),{fileName:name,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}});
  assert.equal(result.diagnostics.filter(x=>x.category===ts.DiagnosticCategory.Error).length,0);
  vm.runInNewContext(result.outputText,{exports,require:id=>{assert.ok(id in modules,`missing mock ${id}`);return modules[id]},process:{env},console:{warn(){},error(){},info(){}},Date});
  return exports;
}
const clone=structuredClone;
function fixture(overrides={},options={}){
  const old = new Date(Date.now()-300000);
  let job={id:'job',organizationId:'org',createdById:'u',status:'RUNNING',keyword:'restaurants',location:'Islamabad',reservedCount:10,requestedCount:10,resultCount:0,leaseToken:null,nextAttemptAt:old,startIntentAt:old,providerRunId:'provider-1',createdAt:old,...overrides};
  let used=30, businesses=[], starts=0, aborts=0, checks=0, commits=0, providerStatus=options.status??'SUCCEEDED';
  let mode=options.mode, nextToken=0;
  const matches=(where)=>Object.entries(where).every(([key,value])=>{
    if(key==='OR')return value.some(matches);
    if(value&&typeof value==='object'&&!(value instanceof Date)){
      if('in' in value)return value.in.includes(job[key]);
      if('lte' in value)return job[key]<=value.lte;
      if('not' in value)return job[key]!==value.not;
    }
    return job[key]===value;
  });
  const update=async({where,data})=>{if(!matches(where))return {count:0};Object.assign(job,data);return {count:1};};
  const prisma={scrapeJob:{updateManyAndReturn:async({where,data})=>{if(!matches(where))return [];Object.assign(job,data);return [clone(job)];},updateMany:update},
    $transaction:async fn=>{
      const previous=clone({job,used,businesses});
      try{const r=await fn({scrapeJob:{updateMany:update,update:async({where,data})=>{assert.equal(where.id,job.id);Object.assign(job,data);}},business:{createMany:async({data})=>{if(mode==='write-fails')throw Error('DB');const inserted=data.filter(row=>!businesses.some(b=>b.sourcePlaceId===row.sourcePlaceId));businesses.push(...inserted);return {count:inserted.length};}},organization:{update:async({where,data})=>{assert.equal(where.id,'org');used-=data.leadsGenerated.decrement;assert.ok(used>=0);}}});commits++;return r;}
      catch(e){({job,used,businesses}=previous);throw e;}
    }};
  class FakeApify {
    actor(){starts++;throw Error('Must not start a paid actor during recovery');}
    run(id){assert.equal(id,'provider-1');return {get:async()=>{checks++;if(mode==='network')throw Error('Network');if(mode==='missing')return undefined;if(mode==='lost-lease'){job.leaseToken='new-owner';job.nextAttemptAt=new Date(Date.now()+120000);}return {status:providerStatus,defaultDatasetId:'dataset'};},abort:async()=>{aborts++;providerStatus=options.abortStatus??'ABORTING';return {status:providerStatus};}};}
    dataset(id){assert.equal(id,'dataset');return {listItems:async({limit})=>{assert.equal(limit,10);if(mode==='dataset-fails')throw Error('dataset');return {items:[{title:'Real result',placeId:'p1',city:'Islamabad',countryCode:'PK'}]};}};}
  }
  const worker=load('lib/mock-scraper.ts',{'node:crypto':{randomUUID:()=>`token-${++nextToken}`},'@/lib/security/urls':{safeExternalUrl:()=>null},'@/lib/prisma':{prisma},'apify-client':{ApifyClient:FakeApify},'@prisma/client':{LeadStatus:{NEW:'NEW'}},'@/lib/scrape/maps-input':{mapsInput(){throw Error('No actor start');},matchesMapsLocation:()=>true},'@/lib/server/performance-trace':{performanceTrace(){throw Error('No normal worker invocation');}},'@/lib/scrape/job-failure':load('lib/scrape/job-failure.ts',{})},options.env??{APIFY_API_TOKEN:'mock'});
  return {worker,check:cancel=>worker.recoverExistingScrape('job','org',cancel),state:()=>clone({job,used,businesses,starts,aborts,checks,commits}),expire:()=>{job.nextAttemptAt=old;},setStatus:s=>{providerStatus=s;},setMode:m=>{mode=m;}};
}
test('known completed provider run saves existing results, refunds only unused reservation, and never restarts',async()=>{
  const f=fixture();assert.equal(await f.check(false),'settled');const s=f.state();assert.equal(s.job.status,'COMPLETED');assert.equal(s.job.resultCount,1);assert.equal(s.job.reservedCount,0);assert.equal(s.used,21);assert.equal(s.businesses.length,1);assert.equal(s.starts,0);assert.equal(s.aborts,0);assert.equal(await f.check(true),'busy');assert.deepEqual(f.state(),s);
});
test('failed or aborted provider releases reservation once, even for two concurrent recovery calls',async()=>{
  for(const status of ['FAILED','TIMED-OUT','ABORTED']){const f=fixture({}, {status});const results=await Promise.all([f.check(false),f.check(true)]);assert.equal(results.filter(x=>x==='settled').length,1);const s=f.state();assert.equal(s.used,20);assert.equal(s.job.status,'FAILED');assert.equal(s.job.reservedCount,0);assert.equal(s.commits,1);assert.equal(s.aborts,0);assert.equal(s.starts,0);}
});
test('active provider is not cancelled by routine status polling; explicit cancellation waits for confirmed terminal state',async()=>{
  const f=fixture({}, {status:'RUNNING'});assert.equal(await f.check(false),'pending');assert.equal(f.state().aborts,0);assert.equal(f.state().used,30);f.expire();assert.equal(await f.check(true),'pending');assert.equal(f.state().aborts,1);assert.equal(f.state().job.status,'RUNNING');assert.equal(f.state().used,30);f.expire();f.setStatus('ABORTED');assert.equal(await f.check(false),'settled');assert.equal(f.state().used,20);assert.equal(f.state().aborts,1);
});
test('a provider that succeeds during cancellation is completed rather than refunded as failed',async()=>{
  const f=fixture({}, {status:'RUNNING',abortStatus:'SUCCEEDED'});assert.equal(await f.check(true),'settled');const s=f.state();assert.equal(s.job.status,'COMPLETED');assert.equal(s.used,21);assert.equal(s.businesses.length,1);
});
test('fresh lease, terminal status, foreign organization, or recent unstarted job cannot be claimed by routine recovery',async()=>{
  for(const overrides of [{nextAttemptAt:new Date(Date.now()+60000)},{status:'COMPLETED',reservedCount:0},{status:'PENDING',providerRunId:null,startIntentAt:null,createdAt:new Date()}]){const f=fixture(overrides);assert.equal(await f.check(false),'busy');assert.equal(f.state().checks,0);assert.equal(f.state().used,30);}
  const f=fixture();assert.equal(await f.worker.recoverExistingScrape('job','foreign',true),'busy');assert.equal(f.state().checks,0);assert.equal(f.state().used,30);
});
test('stale unstarted search can be released safely without starting provider; recent pending can be explicitly cancelled',async()=>{
  for(const cancel of [false,true]){const f=fixture({status:'PENDING',providerRunId:null,startIntentAt:null,createdAt:cancel?new Date():new Date(Date.now()-300000)});assert.equal(await f.check(cancel),'settled');assert.equal(f.state().used,20);assert.equal(f.state().checks,0);assert.equal(f.state().starts,0);assert.equal(f.state().job.status,'FAILED');}
});
test('ambiguous prior provider start follows existing no-replay policy',async()=>{
  const f=fixture({providerRunId:null});assert.equal(await f.check(false),'settled');assert.match(f.state().job.errorMessage,/Provider start unconfirmed/);assert.equal(f.state().starts,0);assert.equal(f.state().used,20);
});
test('missing provider status, token, or dataset and database failure preserve credits for later reconciliation',async()=>{
  for(const options of [{mode:'network'},{mode:'missing'},{mode:'dataset-fails'},{mode:'write-fails'},{env:{}}]){const f=fixture({},options);assert.equal(await f.check(false),'unconfirmed');const s=f.state();assert.equal(s.job.status,'RUNNING');assert.equal(s.job.reservedCount,10);assert.equal(s.used,30);assert.equal(s.businesses.length,0);assert.equal(s.starts,0);assert.equal(s.job.leaseToken,null);}
});
test('losing recovery lease cannot settle job or clear another worker lease',async()=>{
  const f=fixture({}, {mode:'lost-lease'});assert.equal(await f.check(false),'busy');const s=f.state();assert.equal(s.job.leaseToken,'new-owner');assert.equal(s.job.status,'RUNNING');assert.equal(s.used,30);assert.equal(s.businesses.length,0);
});
test('recovery eligibility uses original lease and refuses recent pending or terminal jobs',()=>{
  const f=fixture(),s=f.state().job;assert.equal(f.worker.canRecoverExistingScrape(s),true);assert.equal(f.worker.canRecoverExistingScrape({...s,status:'COMPLETED'}),false);assert.equal(f.worker.canRecoverExistingScrape({...s,nextAttemptAt:new Date(Date.now()+1000)}),false);assert.equal(f.worker.canRecoverExistingScrape({...s,providerRunId:null,startIntentAt:null,createdAt:new Date()}),false);
});
test('admin route retains authorization, origin guard, workspace scoping and serializable quota block',()=>{
  const source=read('app/api/admin/accounts/[id]/route.ts');assert.match(source,/requireAdmin\(\)/);assert.match(source,/readLimitedJson\(request, 8_192\)/);assert.match(source,/id: input\.jobId, organizationId: target\.organizationId/);assert.match(source,/status: \{in: \["PENDING","RUNNING"\]\}/);assert.match(source,/isolationLevel: "Serializable"/);assert.match(source,/if \(!applied\) return fail/);
});
test('both status routes scope reads to caller and only schedule existing-job recovery',()=>{
  for(const file of ['app/api/scrape/[jobId]/route.ts','app/api/chat/job-status/route.ts']){const source=read(file);assert.match(source,/chatAccess\(/);assert.match(source,/organizationId/);assert.match(source,/canRecoverExistingScrape\(job\)/);assert.match(source,/after\(/);assert.match(source,/recoverExistingScrape\(job\.id, organizationId\)/);assert.doesNotMatch(source,/runMockScrapeJob\(|startScrape\(/);}
});
