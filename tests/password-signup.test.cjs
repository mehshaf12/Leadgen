const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const source = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const js = ts.transpileModule(source('lib/auth/password-signup.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;

// Execute the real signup service against mocked Prisma, rate limiter and bcrypt.
// No real credentials, external provider or database calls.
function fixture({ globalLimit = false, networkLimit = false, race = false, uniqueConflict = false, createFails = false } = {}) {
  let users = [], rates = [], hashCalls = 0, txCalls = 0, committedSlots = 0;
  class KnownError extends Error { constructor(code){super(code);this.code=code;} }
  const db = {
    user: {
      async findFirst({where}) { return users.find(u => u.email.toLowerCase() === where.email.equals.toLowerCase()) || null; },
      async create({data}) { if(uniqueConflict || users.some(u=>u.email===data.email)) throw new KnownError('P2002'); if(createFails)throw Error('db unavailable'); users.push(data); return data; },
    },
    async $transaction(fn,opts) { txCalls++; assert.equal(opts.isolationLevel,'Serializable'); if(race)users.push({email:EMAIL,passwordHash:null}); const prev=users.slice(),slots=committedSlots; try{return await fn(db);}catch(e){users=prev;committedSlots=slots;throw e;} },
  };
  const modules = {
    'node:crypto': require('node:crypto'),
    'bcryptjs': { async hash(password,rounds){hashCalls++;assert.equal(rounds,12);return `mock-hash-${password.length}`;} },
    '@prisma/client': { Prisma:{TransactionIsolationLevel:{Serializable:'Serializable'},PrismaClientKnownRequestError:KnownError} },
    '@/lib/prisma': {prisma:db},
    '@/lib/admin-email': {isAdminEmail:email=>email==='admin@example.com'},
    '@/lib/security/rate-limit': {
      async enforceSecurityRateLimit(...args){rates.push(args);if(networkLimit)throw Error('network limit');},
      async enforceSecurityRateLimitInTx(tx,...args){assert.equal(tx,db);rates.push(args);if(globalLimit)throw Error('signup cap');committedSlots++;},
    },
  };
  const exports = {};
  vm.runInNewContext(js,{exports,require:id=>{if(!(id in modules))throw Error(id);return modules[id];},Buffer,console});
  return {api:exports,get users(){return users;},rates,get hashCalls(){return hashCalls;},get txCalls(){return txCalls;},get slots(){return committedSlots;}};
}
const EMAIL='new@example.com', PASS='password8';
test('normalizes email and accepts a simple 8-character password',()=>{const {api}=fixture();assert.equal(api.normalizeSignupEmail(' New@Example.com '),EMAIL);assert.equal(api.validateNewPassword('12345678'),'12345678');assert.equal(api.validateNewPassword('a'.repeat(72)),'a'.repeat(72));});
test('rejects malformed email, short password and bcrypt truncation',()=>{const {api}=fixture();for(const e of [null,'not-an-email','a..b@example.com','a\nb@example.com','a@foo-.com'])assert.throws(()=>api.normalizeSignupEmail(e));for(const p of [null,'short','x'.repeat(73),'é'.repeat(37),'abcd\0efgh'])assert.throws(()=>api.validateNewPassword(p));});
test('direct registration creates unverified user and workspace without any email service',async()=>{const f=fixture();await f.api.completePasswordSignup(EMAIL,PASS,'ip');assert.equal(f.users.length,1);const u=f.users[0];assert.equal(u.email,EMAIL);assert.equal(u.emailVerified,null);assert.equal(u.role,'OWNER');assert.ok(u.organization.create.slug.startsWith('workspace-'));assert.notEqual(u.passwordHash,PASS);assert.equal(f.hashCalls,1);assert.equal(f.slots,1);assert.ok(f.rates.some(r=>r[0]==='google-signup-global'&&r[2]===100));});
test('duplicates and Google-only accounts cannot be overwritten or assigned a password',async()=>{const f=fixture();f.users.push({email:EMAIL.toUpperCase(),passwordHash:null});await assert.rejects(f.api.completePasswordSignup(EMAIL,PASS,'ip'),e=>e.status===409);assert.equal(f.users.length,1);assert.equal(f.users[0].passwordHash,null);assert.equal(f.hashCalls,0);assert.equal(f.slots,0);});
test('reserved admin email cannot be registered',async()=>{const f=fixture();await assert.rejects(f.api.completePasswordSignup('admin@example.com',PASS,'ip'),e=>e.status===409);assert.equal(f.hashCalls,0);assert.equal(f.users.length,0);});
test('repeat signup cannot create another workspace or consume another successful slot',async()=>{const f=fixture();await f.api.completePasswordSignup(EMAIL,PASS,'ip');await assert.rejects(f.api.completePasswordSignup(EMAIL,PASS,'ip'),e=>e.status===409);assert.equal(f.users.length,1);assert.equal(f.slots,1);});
test('concurrent account appearing before transaction is rejected',async()=>{const f=fixture({race:true});await assert.rejects(f.api.completePasswordSignup(EMAIL,PASS,'ip'),e=>e.status===409);assert.equal(f.users.length,1);assert.equal(f.users[0].passwordHash,null);assert.equal(f.slots,0);});
test('database unique constraint conflict does not consume a slot',async()=>{const f=fixture({uniqueConflict:true});await assert.rejects(f.api.completePasswordSignup(EMAIL,PASS,'ip'),e=>e.status===409);assert.equal(f.users.length,0);assert.equal(f.slots,0);});
test('rate-limit and database failure prevent account creation',async()=>{for(const config of [{globalLimit:true},{networkLimit:true},{createFails:true}]){const f=fixture(config);await assert.rejects(f.api.completePasswordSignup(EMAIL,PASS,'ip'));assert.equal(f.users.length,0);assert.equal(f.slots,0);if(config.networkLimit)assert.equal(f.hashCalls,0);}});
test('registration endpoint retains origin/size guard; forms use direct email and password sign-in',()=>{const route=source('app/api/auth/register/route.ts'), ui=source('components/auth/auth-experience.tsx'), auth=source('auth.ts');assert.match(route,/readLimitedJson\(request, 2048\)/);assert.match(route,/normalizeSignupEmail/);assert.match(route,/validateNewPassword/);assert.match(ui,/JSON\.stringify\(\{ email, password \}\)/);assert.match(ui,/signIn\("credentials"/);assert.match(ui,/router\.push\("\/dashboard"\)/);assert.match(ui,/<GoogleButton/);assert.doesNotMatch(ui,/register\/code|codeSent|Verification code/);assert.match(auth,/allowDangerousEmailAccountLinking:\s*false/);assert.match(auth,/profile\?\.email_verified === true && isAdminEmail\(profile\.email\)/);assert.match(auth,/token\.isAdmin === true && token\.provider === "google"/);});

// Exercise the Auth.js callbacks with a mocked adapter and status store.
test('only a verified matching Google identity grants new admin sessions',async()=>{
  let config;
  let disabled=false;
  const modules={
    'next-auth':opts=>{config=opts;return {};},
    'next-auth/providers/credentials':opts=>opts,
    'next-auth/providers/google':opts=>opts,
    '@auth/prisma-adapter':{PrismaAdapter:()=>({})},
    'bcryptjs':{},
    'zod':{z:{object:()=>({}),string:()=>{const chain={trim:()=>chain,email:()=>chain,max:()=>chain,min:()=>chain,transform:()=>chain};return chain;}}},
    '@/lib/prisma':{prisma:{}},
    '@/lib/admin-email':{isAdminEmail:email=>email==='admin@example.com'},
    '@/lib/user-status':{getUserStatus:async()=>({exists:true,disabled,email:'admin@example.com',organizationId:'org',role:'OWNER'})},
    '@/lib/security/rate-limit':{enforceSecurityRateLimit:async()=>{},SecurityRateLimitError:class extends Error{}},
  };
  const js=ts.transpileModule(source('auth.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  vm.runInNewContext(js,{exports:{},require:id=>{if(!(id in modules))throw Error(id);return modules[id];},console});
  const jwt=config.callbacks.jwt,user={id:'u',email:'admin@example.com'};
  for(const [provider,profile] of [['credentials',undefined],['google',{email:'other@example.com',email_verified:true}],['google',{email:'admin@example.com',email_verified:false}]]){
    const t=await jwt({token:{},user,account:{provider},profile});assert.equal(t.isAdmin,false);assert.equal((await jwt({token:t})).isAdmin,false);
  }
  const admin=await jwt({token:{},user,account:{provider:'google'},profile:{email:'admin@example.com',email_verified:true}});assert.equal(admin.isAdmin,true);assert.equal((await jwt({token:admin})).isAdmin,true);disabled=true;assert.equal(await jwt({token:admin}),null);
});
