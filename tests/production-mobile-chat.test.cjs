const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ts=require('typescript');
function load(relative){const file=path.resolve(__dirname,'..',relative);const output=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const m={exports:{}};new Function('module','exports',output)(m,m.exports);return m.exports;}
const {localDecision,entity}=load('lib/chat/context.ts');
const {hasSavedTurn,fetchSavedTurn}=load('lib/chat/recovery.ts');
const pending={action:'scrape',pending:'scrapeLocation',scrape:{keyword:'Chinese restaurant'}};
test('known Lahore typo is canonicalized',()=>{assert.equal(entity('Lahre','city'),'Lahore');assert.equal(localDecision('Lahre',pending).location,'Lahore');});
test('combined correction and explicit count preserves refine intent',()=>{const d=localDecision('Lahore. 5',{...pending,pending:'scrapeCount'});assert.equal(d.location,'Lahore');assert.equal(d.count,5);assert.equal(d.contextMode,'refine');});
test('known location can be corrected during count collection',()=>assert.equal(localDecision('Lahore',{...pending,pending:'scrapeCount'}).location,'Lahore'));
test('simple niche accepted but references and compound directions do not bypass reasoning',()=>{const s={action:'scrape',pending:'scrapeKeyword'};assert.equal(localDecision('Chinese restaurants',s).keyword,'Chinese restaurants');for(const x of ['told u above','find shops','shops in Lahore','not restaurants']) assert.equal(localDecision(x,s),null);});
test('sorry during a draft clarifies instead of consuming a slot',()=>assert.equal(localDecision('Sorry??',pending).intent,'clarify'));
test('recovery requires exact paired ID, not repeated text or another reply',()=>{assert.equal(hasSavedTurn([{role:'user',requestId:'a'},{role:'assistant',requestId:'b'}],'a'),false);assert.equal(hasSavedTurn([{role:'user',requestId:'a'},{role:'assistant',requestId:'a'}],'a'),true);assert.equal(hasSavedTurn([{role:'assistant',requestId:'a'}],'a'),false);});
test('recovery only sends GET and passes cancellation',async()=>{const old=global.fetch;try{global.fetch=async(url,opts)=>{assert.equal(opts.method,'GET');assert.equal(opts.cache,'no-store');assert.equal(opts.signal.aborted,true);return new Response('{}');};const c=new AbortController();c.abort();await fetchSavedTurn('/api/chat/conversations?requestId=test',c.signal);}finally{global.fetch=old;}});
