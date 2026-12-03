const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const {spawnSync}=require('node:child_process');
const os=require('node:os');
const root=path.resolve(__dirname,'..');
function load(enabled=true){
  let clock=0;const logs=[];const exports={};
  const js=ts.transpileModule(fs.readFileSync(path.join(root,'lib/server/performance-trace.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:id=>{assert.equal(id,'node:perf_hooks');return {performance:{now:()=>clock}};},process:{env:{LEADGEN_PERF:enabled?'1':'0'}},console:{info:s=>logs.push(s)}});
  return {trace:exports.performanceTrace,logs,tick:n=>{clock+=n;}};
}
function row(log){return JSON.parse(log.slice('[leadgen-perf] '.length));}
test('disabled diagnostics preserve results and emit nothing',async()=>{const h=load(false),t=h.trace('chat');assert.equal(await t.measure('gemini',()=>42),42);t.mark('persist');t.finish('success');assert.equal(h.logs.length,0);});
test('timing checkpoints and provider measurement do not double count',async()=>{const h=load(),t=h.trace('chat');h.tick(10);t.mark('auth');await t.measure('gemini',()=>{h.tick(70);return 'private prompt';});h.tick(5);t.mark('intent');h.tick(15);t.mark('persist');t.finish('success');t.finish('failed');assert.equal(h.logs.length,1);assert.deepEqual(row(h.logs[0]),{version:1,operation:'chat',outcome:'success',totalMs:100,stages:{auth:10,gemini:70,intent:5,persist:15},counts:{},geminiCalls:1});assert.ok(!h.logs[0].includes('private prompt'));});
test('provider errors propagate unchanged and still record duration',async()=>{const h=load(),t=h.trace('parse_query'),err=new Error('private credential');await assert.rejects(t.measure('gemini',()=>{h.tick(120);throw err;}),e=>e===err);t.finish('failed');assert.equal(row(h.logs[0]).stages.gemini,120);assert.ok(!h.logs[0].includes('private credential'));});
test('concurrent independent traces are isolated',async()=>{const h=load(),a=h.trace('chat');h.tick(5);const b=h.trace('scrape_worker');h.tick(10);b.count('requested',5);b.count('inserted',3);b.count('fetched',NaN);b.finish('success');a.finish('not_completed');assert.deepEqual(row(h.logs[0]).counts,{requested:5,inserted:3});assert.equal(row(h.logs[1]).totalMs,15);assert.deepEqual(row(h.logs[1]).counts,{});});
test('report groups successful SDK and scrape timings; excludes failures and private log text',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'leadgen-perf-'));try{const file=path.join(dir,'log.txt');const make=(operation,outcome,totalMs,geminiCalls,counts={})=>'[leadgen-perf] '+JSON.stringify({version:1,operation,outcome,totalMs,geminiCalls,counts,stages:{}});fs.writeFileSync(file,['private credential',make('chat','success',100,1),make('chat','success',200,1),make('chat','failed',900,1),make('scrape_worker','success',3000,0,{requested:5}), '[leadgen-perf] malformed'].join('\n'));const r=spawnSync(process.execPath,[path.join(root,'scripts/phase4e-report.cjs'),file],{encoding:'utf8'});assert.equal(r.status,0);assert.match(r.stdout,/2\/3 successful/);assert.match(r.stdout,/150/);assert.match(r.stdout,/requested=5/);assert.match(r.stdout,/Ignored malformed timing records: 1/);assert.doesNotMatch(r.stdout,/private credential|900/);}finally{fs.rmSync(dir,{recursive:true,force:true});}});
