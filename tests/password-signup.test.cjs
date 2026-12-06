const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const source = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const js = ts.transpileModule(source('lib/auth/password-signup.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;

// Exercise the real signup service against transactional mocks. No real email or DB.
const crypto = require('node:crypto');
class SignupError extends Error { constructor(status,message){super(message);this.status=status;} }
class SecurityRateLimitError extends Error { constructor(){super("Too many requests");this.status=429;this.retryAfterSeconds=60;} }
const EMAIL='new@example.com', PASS='password8';
function fixture() {
  let users=[], tokens=[], rates=[], sent=[], hashCalls=0, time=Date.now(), flags={};
  class Clock extends Date { constructor(...args){super(...(args.length?args:[time]));} static now(){return time;} }
  class KnownError extends Error { constructor(code){super(code);this.code=code;} }
  function matches(row,where) {
    if(where.OR) return where.OR.some(w=>matches(row,w));
    return Object.entries(where).every(([k,v])=> typeof v==='object' && v!==null ?
      ('startsWith' in v ? row[k].startsWith(v.startsWith) : 'lte' in v ? row[k]<=v.lte : 'gt' in v ? row[k]>v.gt : false) : row[k]===v);
  }
  function rate(scope,principal,max,window) {
    if (flags.globalLimit && scope==='google-signup-global') throw new SecurityRateLimitError();
    if (flags.networkLimit && scope==='otp-verify-network') throw new SecurityRateLimitError();
    if(rates.filter(r=>r.scope===scope&&r.principal===principal&&r.at>=time-window).length>=max) throw new SecurityRateLimitError();
    rates.push({scope,principal,max,window,at:time});
  }
  const db={
    user:{async findFirst({where}){return users.find(u=>u.email.toLowerCase()===where.email.equals.toLowerCase())||null;},async create({data}){if(flags.uniqueConflict||users.some(u=>u.email===data.email))throw new KnownError('P2002');if(flags.createFails)throw Error('db unavailable');users.push(data);return data;}},
    verificationToken:{async deleteMany({where}){const before=tokens.length;tokens=tokens.filter(r=>!matches(r,where));return {count:before-tokens.length};},async create({data}){tokens.push(data);return data;},async findUnique({where}){return tokens.find(r=>matches(r,where))||null;}},
    async $transaction(fn,opts){assert.equal(opts.isolationLevel,'Serializable');if(flags.race){flags.race=false;users.push({email:EMAIL,passwordHash:null});}const previous=[users.slice(),tokens.slice(),rates.slice()];try{const result=await fn(db);if(flags.conflictScope&&rates.slice(previous[2].length).some(r=>r.scope===flags.conflictScope)&&flags.conflicts>0){flags.conflicts--;throw new KnownError('P2034');}if(flags.storeFailure&&rates.slice(previous[2].length).some(r=>r.scope===flags.storeFailure))throw new KnownError('P2024');return result;}catch(e){[users,tokens,rates]=previous;throw e;}},
  };
  const modules={
    'node:crypto':crypto,
    'bcryptjs':{async hash(password,rounds){hashCalls++;assert.equal(rounds,12);return `mock-hash-${password.length}`;}},
    '@prisma/client':{Prisma:{TransactionIsolationLevel:{Serializable:'Serializable'},PrismaClientKnownRequestError:KnownError}},
    '@/lib/prisma':{prisma:db},'@/lib/admin-email':{isAdminEmail:email=>email==='admin@example.com'},
    '@/lib/security/rate-limit':{SecurityRateLimitError,async enforceSecurityRateLimit(...args){rate(...args);},async enforceSecurityRateLimitInTx(tx,...args){assert.equal(tx,db);rate(...args);}},
    './signup-error':{SignupError},'./verification-email':{verificationEmailConfig(){if(flags.noConfig)throw new SignupError(503,'not configured');},async sendVerificationEmail(email,code,challenge){if(flags.sendFails)throw new SignupError(503,'delivery failed');sent.push({email,code,challenge});}},
  };
  const exports={};vm.runInNewContext(js,{exports,require:id=>{assert.ok(id in modules,id);return modules[id];},Buffer,console,Date:Clock,setTimeout,process:{env:{AUTH_SECRET:'fixture-only-secret-not-production'}}});
  return {api:exports,flags,advance:ms=>{time+=ms;},get users(){return users;},get tokens(){return tokens;},get rates(){return rates;},get sent(){return sent;},get hashCalls(){return hashCalls;},get slots(){return rates.filter(r=>r.scope==='google-signup-global').length;},async issue(email=EMAIL){const result=await exports.issuePasswordSignupCode(email,'ip');return {...result,code:sent.at(-1).code};},finish(challenge,code,email=EMAIL){return exports.completePasswordSignup(email,PASS,'ip',challenge,code);}};
}
test('normalizes email and keeps the existing password policy',()=>{const {api}=fixture();assert.equal(api.normalizeSignupEmail(' New@Example.com '),EMAIL);assert.equal(api.validateNewPassword('12345678'),'12345678');assert.equal(api.validateNewPassword('a'.repeat(72)),'a'.repeat(72));});
test('rejects malformed email, short password and bcrypt truncation',()=>{const {api}=fixture();for(const e of [null,'not-an-email','a..b@example.com','a\nb@example.com','a@foo-.com'])assert.throws(()=>api.normalizeSignupEmail(e));for(const p of [null,'short','x'.repeat(73),'é'.repeat(37),'abcd\0efgh'])assert.throws(()=>api.validateNewPassword(p));});
test('issuing an OTP creates no user or workspace and stores only a digest',async()=>{const f=fixture();const c=await f.issue();assert.match(c.code,/^\d{6}$/);assert.equal(c.expiresIn,600);assert.equal(c.resendAfter,60);assert.equal(f.users.length,0);assert.equal(f.slots,0);assert.equal(f.hashCalls,0);assert.equal(f.tokens.length,1);assert.match(f.tokens[0].token,/^[a-f0-9]{64}$/);assert.notEqual(f.tokens[0].token,c.code);assert.ok(!f.tokens[0].identifier.includes(EMAIL));});
test('direct registration without an OTP cannot create accounts',async()=>{const f=fixture();await assert.rejects(f.finish(undefined,undefined),e=>e.status===400);assert.equal(f.users.length,0);assert.equal(f.hashCalls,0);});
test('valid OTP creates exactly one verified user/workspace with existing shared limit',async()=>{const f=fixture();const c=await f.issue();await f.finish(c.challenge,c.code);assert.equal(f.users.length,1);const u=f.users[0];assert.equal(u.email,EMAIL);assert.ok(u.emailVerified instanceof Date);assert.equal(u.role,'OWNER');assert.ok(u.organization.create.slug.startsWith('workspace-'));assert.notEqual(u.passwordHash,PASS);assert.equal(f.hashCalls,1);assert.equal(f.slots,1);assert.equal(f.tokens.length,0);assert.ok(f.rates.some(r=>r.scope==='google-signup-global'&&r.max===100));await assert.rejects(f.finish(c.challenge,c.code));assert.equal(f.users.length,1);});
test('wrong email, wrong challenge and wrong code cannot create accounts',async()=>{const f=fixture();const c=await f.issue();for(const [challenge,code,email] of [[c.challenge,c.code,'other@example.com'],[crypto.randomUUID(),c.code,EMAIL],[c.challenge,c.code==='000000'?'000001':'000000',EMAIL]])await assert.rejects(f.finish(challenge,code,email),e=>e.status===400);assert.equal(f.users.length,0);assert.equal(f.hashCalls,0);});
test('OTP expires after ten minutes',async()=>{const f=fixture();const c=await f.issue();f.advance(600_001);await assert.rejects(f.finish(c.challenge,c.code),e=>e.status===400);assert.equal(f.users.length,0);});
test('resend cooldown and invalidation of old code; Auth.js unrelated tokens preserved',async()=>{const f=fixture();f.tokens.push({identifier:'ordinary-authjs-token',token:'unrelated',expires:new Date(0)});const old=await f.issue();await assert.rejects(f.issue(),e=>e.status===429);f.advance(60_001);const fresh=await f.issue();assert.equal(f.tokens.length,2);assert.ok(f.tokens.some(t=>t.token==='unrelated'));await assert.rejects(f.finish(old.challenge,old.code),e=>e.status===400);await f.finish(fresh.challenge,fresh.code);assert.equal(f.users.length,1);assert.equal(f.tokens.length,1);});
test('five failed guesses are enforced across resends',async()=>{const f=fixture();const c=await f.issue();const bad=c.code==='000000'?'000001':'000000';for(let i=0;i<5;i++)await assert.rejects(f.finish(c.challenge,bad),e=>e.status===400);f.advance(60_001);const fresh=await f.issue();await assert.rejects(f.finish(fresh.challenge,fresh.code),e=>e.status===429);assert.equal(f.users.length,0);});
test('existing and reserved admin accounts cannot request or complete signup',async()=>{const f=fixture();const c=await f.issue();f.users.push({email:EMAIL.toUpperCase(),passwordHash:null});await assert.rejects(f.issue(),e=>e.status===409);await assert.rejects(f.finish(c.challenge,c.code),e=>e.status===409);await assert.rejects(f.issue('admin@example.com'),e=>e.status===409);assert.equal(f.users[0].passwordHash,null);assert.equal(f.hashCalls,0);});
test('missing email config and provider failure fail closed with no user',async()=>{const f=fixture();f.flags.noConfig=true;await assert.rejects(f.issue(),e=>e.status===503);assert.equal(f.rates.length,0);f.flags.noConfig=false;f.flags.sendFails=true;await assert.rejects(f.issue(),e=>e.status===503);assert.equal(f.tokens.length,0);assert.equal(f.users.length,0);assert.equal(f.slots,0);});
test('transaction failure restores code and does not consume account quota',async()=>{for(const flag of ['globalLimit','uniqueConflict','createFails']){const f=fixture();const c=await f.issue();f.flags[flag]=true;await assert.rejects(f.finish(c.challenge,c.code));assert.equal(f.users.length,0);assert.equal(f.tokens.length,1);assert.equal(f.slots,0);}});
test('concurrent existing account is not overwritten',async()=>{const f=fixture();const c=await f.issue();f.flags.race=true;await assert.rejects(f.finish(c.challenge,c.code),e=>e.status===409);assert.equal(f.users.length,1);assert.equal(f.users[0].passwordHash,null);assert.equal(f.slots,0);});
test('both endpoints retain origin/body guards and UI requires verification before sign-in',()=>{const route=source('app/api/auth/register/route.ts'), issue=source('app/api/auth/register/code/route.ts'), ui=source('components/auth/auth-experience.tsx'), auth=source('auth.ts');for(const s of [route,issue]){assert.match(s,/readLimitedJson\(request, 2048\)/);assert.match(s,/normalizeSignupEmail/);assert.match(s,/validateNewPassword/);}assert.match(route,/body\?\.challenge, body\?\.code/);assert.match(ui,/if \(!challenge\) \{ await sendCode\(\); return; \}/);assert.match(ui,/signIn\("credentials"/);assert.match(ui,/<GoogleButton/);assert.match(auth,/allowDangerousEmailAccountLinking:\s*false/);});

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


test('verification counter write conflict retries once without consuming duplicate attempts',async()=>{const f=fixture();const c=await f.issue();f.flags.conflictScope='otp-verify-email';f.flags.conflicts=1;await f.finish(c.challenge,c.code);assert.equal(f.users.length,1);assert.equal(f.rates.filter(r=>r.scope==='otp-verify-email').length,1);assert.equal(f.slots,1);});
test('account transaction conflict restores token and counters then retries safely',async()=>{const f=fixture();const c=await f.issue();f.flags.conflictScope='google-signup-global';f.flags.conflicts=2;await f.finish(c.challenge,c.code);assert.equal(f.users.length,1);assert.equal(f.slots,1);assert.equal(f.hashCalls,1);assert.equal(f.tokens.length,0);assert.equal(f.rates.filter(r=>r.scope==='password-signup-email').length,1);});
test('repeated contention produces 503 and preserves OTP and account quota',async()=>{const f=fixture();const c=await f.issue();f.flags.conflictScope='google-signup-global';f.flags.conflicts=3;await assert.rejects(f.finish(c.challenge,c.code),e=>e.status===503);assert.equal(f.tokens.length,1);assert.equal(f.users.length,0);assert.equal(f.slots,0);f.flags.conflicts=0;await f.finish(c.challenge,c.code);assert.equal(f.users.length,1);});
test('non-conflict store failures are not disguised as quota failures or retried',async()=>{const f=fixture();const c=await f.issue();f.flags.storeFailure='otp-verify-email';await assert.rejects(f.finish(c.challenge,c.code),e=>e.code==='P2024');assert.equal(f.users.length,0);assert.equal(f.tokens.length,1);assert.equal(f.rates.filter(r=>r.scope==='otp-verify-email').length,0);});
test('genuine daily signup cap is still enforced and returns a distinct message',async()=>{const f=fixture();const c=await f.issue();f.flags.globalLimit=true;await assert.rejects(f.finish(c.challenge,c.code),e=>e.status===429&&/daily registration limit/.test(e.message));assert.equal(f.slots,0);assert.equal(f.tokens.length,1);});
