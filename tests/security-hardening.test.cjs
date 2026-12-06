const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
let ts; try { ts = require('typescript'); } catch { ts = require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript'); }
const root = path.resolve(__dirname, '..');
function source(p) { return fs.readFileSync(path.join(root,p),'utf8'); }
function pureModule(p) {
  const src = source(p);
  const js = ts.transpileModule(src,{fileName:p,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports = {};
  vm.runInNewContext(js,{exports, URL, Buffer, console, TextDecoder, ReadableStream, process},{filename:p});
  return exports;
}
test('external URL sanitizer rejects executable and credential-bearing URLs',()=>{
  const {safeExternalUrl} = pureModule('lib/security/urls.ts');
  assert.equal(safeExternalUrl('javascript:alert(1)'),null);
  assert.equal(safeExternalUrl('data:text/html,evil'),null);
  assert.equal(safeExternalUrl('https://user:password@example.com'),null);
  assert.equal(safeExternalUrl('https://example.com/'), 'https://example.com/');
  assert.equal(safeExternalUrl('http://example.com'), 'http://example.com/');
  assert.equal(safeExternalUrl('https://example.com\n@evil.test'), null);
});
test('CSV formula injection and quoting are escaped',()=>{
  const {spreadsheetSafeCsvCell:f} = pureModule('lib/security/csv.ts');
  for(const s of ['=1+2','+SUM(A1:A2)','-1+2','@SUM(1)','  =2+3','\t=1+1']) assert.ok(f(s).startsWith("'"));
  assert.equal(f('Jane, "Dentist"'), '"Jane, ""Dentist"""');
  assert.equal(f('Normal business'), 'Normal business');
});
test('Favorites GET and POST enforce organization ownership',()=>{
  const s=source('app/api/favorites/route.ts');
  assert.match(s,/business:\s*\{\s*organizationId\s*\}/);
  assert.match(s,/where:\s*\{\s*id:\s*businessId,\s*organizationId\s*\}/);
});
test('Google account auto linking must remain disabled',()=>{
  assert.match(source('auth.ts'),/allowDangerousEmailAccountLinking:\s*false/);
  assert.doesNotMatch(source('auth.ts'),/allowDangerousEmailAccountLinking:\s*true/);
});
test('Password signup is validated, origin guarded, hashed and verified only after a code',()=>{
  assert.match(source('app/api/auth/register/route.ts'),/readLimitedJson\(request, 2048\)/);
  const s=source('lib/auth/password-signup.ts');
  assert.match(s,/bcrypt\.hash\(password, 12\)/);
  assert.match(s,/emailVerified: new Date\(\)/);
  assert.match(s,/consumed.count !== 1/);
  assert.match(s,/isAdminEmail\(email\)/);
  assert.match(s,/enforceSecurityRateLimitInTx/);
});
test('Scrape count and organization limits remain server enforced',()=>{
  const s=source('lib/scrape/start-scrape.ts');
  assert.match(s,/requestedCount\s*>\s*10/);
  assert.match(s,/org\.leadLimit\s*-\s*org\.leadsGenerated/);
  assert.match(s,/Math\.min\(10, remaining\)/);
  assert.match(s,/remaining\s*<\s*count/);
  assert.match(s,/enforceSecurityRateLimitInTx\(tx, "scrape-org"/);
});
test('Security events are shared in Prisma database',()=>{
  assert.match(source('prisma/schema.prisma'),/model SecurityRateEvent/);
  assert.match(source('lib/security/rate-limit.ts'),/TransactionIsolationLevel\.Serializable/);
});
test('Git ignores local credentials',()=>{
  assert.match(source('.gitignore'), /(?:^|\n)\.env\*(?:\n|$)/);
});

test('JSON mutation guard rejects cross-origin and oversize bodies',async()=>{
  const {readLimitedJson, RequestSecurityError} = pureModule('lib/security/requests.ts');
  const mk = (origin,text) => {
    const req = new Request('http://localhost:3000/api/favorites', {
      method:'POST',headers:{'content-type':'application/json','origin':origin},body:text,
    });
    return {nextUrl:new URL(req.url),headers:req.headers,body:req.body};
  };
  await assert.rejects(readLimitedJson(mk('https://evil.example','{}')), e=>e.status===403);
  await assert.rejects(readLimitedJson(mk('http://localhost:3000','x'.repeat(1000)), 20), e=>e.status===413);
  assert.deepEqual(JSON.parse(JSON.stringify(await readLimitedJson(mk('http://localhost:3000','{"ok":true}')))), {ok:true});
});

// Execute the real startScrape function against an isolated in-memory transaction.
// No network, database, API token or paid scraping call is used.
function fakeScrape(remaining) {
  const created = [], workerCalls = [];
  const tx = {
    organization: { update: async () => {}, findUnique: async () => ({ leadLimit: 50, leadsGenerated: 50 - remaining }) },
    scrapeJob: { count: async () => 0, create: async ({data}) => { created.push(data); return {...data,id:'test-job'}; } },
  };
  class SecurityRateLimitError extends Error {}
  const searchExports = {};
  Function('exports', ts.transpileModule(source('lib/search-client.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(searchExports);
  const modules = {
    '@/lib/search-client': searchExports,
    'next/server': {after: callback => callback()},
    '@prisma/client': {Prisma:{TransactionIsolationLevel:{Serializable:'Serializable'}}},
    '@/lib/prisma': {prisma:{$transaction:async fn=>fn(tx)}},
    '@/lib/usage': {getLeadUsage:async()=>({remaining})},
    '@/lib/security/rate-limit': {SecurityRateLimitError,enforceSecurityRateLimitInTx:async()=>{}},
    '@/lib/mock-scraper': {runMockScrapeJob:async id=>{workerCalls.push(id);}},
  };
  const exports = {};
  const js = ts.transpileModule(source('lib/scrape/start-scrape.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(js,{exports,require:id=>{if(!(id in modules)) throw new Error('Unexpected dependency: '+id);return modules[id];},console});
  return {run: count=>exports.startScrape({userId:'test-user',organizationId:'test-org',keyword:'dentist',location:'Lahore',count}), created,workerCalls};
}
test('manual scrape with five remaining slots requests five',async()=>{
  const mock=fakeScrape(5); await mock.run(undefined);
  assert.equal(mock.created[0].requestedCount,5);assert.equal(mock.workerCalls.length,1);
});
test('manual scrape never requests more than ten',async()=>{
  const mock=fakeScrape(50); await mock.run(undefined);assert.equal(mock.created[0].requestedCount,10);
});
test('invalid or unaffordable explicit count never starts a worker',async()=>{
  const mock=fakeScrape(5);
  await assert.rejects(mock.run(11),e=>e.status===400);
  await assert.rejects(mock.run(6),e=>e.status===403);
  assert.equal(mock.created.length,0);assert.equal(mock.workerCalls.length,0);
});
test('zero remaining slots prevent manual scrape',async()=>{
  const mock=fakeScrape(0);await assert.rejects(mock.run(undefined),e=>e.status===403);assert.equal(mock.workerCalls.length,0);
});
