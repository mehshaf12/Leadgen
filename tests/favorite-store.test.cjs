const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
const fs=require('node:fs');
const path=require('node:path');
function load(name, deps={}) {
  const src=fs.readFileSync(path.join(__dirname,'..',name),'utf8');
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const target={};
  new Function('exports','require',js)(target, key=>deps[key]);
  return target;
}
const {createFavoriteStore}=load('lib/favorite-store.ts');
const tick=()=>new Promise(r=>setImmediate(r));
function setup(){
  const writes=[],errors=[],events=[];
  const store=createFavoriteStore((id,target)=>new Promise((yes,no)=>writes.push({id,target,yes,no})),e=>errors.push(e));
  store.onSettled((id,saved)=>events.push([id,saved]));
  return {store,errors,writes,events,tap:(initial=false,id='a')=>store.set(id,initial,!store.read(id,initial))};
}
for(const initial of [false,true]) test('immediate second tap reverses pending '+(initial?'remove':'add'),async()=>{
  const {store,tap,events,writes}=setup();
  tap(initial);assert.equal(store.read('a',initial),!initial);
  tap(initial);assert.equal(store.read('a',initial),initial);
  assert.equal(writes.length,1);
  writes[0].yes(!initial);await tick();
  assert.deepEqual(events,[]);
  assert.equal(writes[1].target,initial);
  writes[1].yes(initial);await tick();
  assert.equal(store.pending('a'),false);
  assert.deepEqual(events,[['a',initial]]);
  assert.equal(store.read('a',!initial),initial);
});
test('triple tap coalesces and another business can save at the same time',async()=>{
  const {writes,store,tap}=setup();
  tap();tap();tap();tap(false,'b');
  writes[1].yes(true);await tick();assert.equal(store.pending('b'),false);
  writes[0].yes(true);await tick();assert.equal(writes.length,2);
  assert.equal(store.saved('a',false),true);
});
test('dropped response still sends newer intent, failed save reverts to confirmed state',async()=>{
  const {tap,writes,store,errors}=setup();
  tap();tap();writes[0].no(Error());await tick();
  assert.equal(writes[1].target,false);writes[1].yes(false);await tick();
  assert.equal(errors.length,0);
  tap();writes[2].no(Error('rate-limit'));await tick();
  assert.match(errors[0],/minute/);assert.equal(store.read('a',true),false);
  tap();writes[3].yes(true);await tick();assert.equal(store.read('a',false),true);
});
test('drawer and grid subscribe to the same record, unsubscribe safely, and undo restores it',async()=>{
  const {store,writes,tap}=setup();let grid,drawer;
  const off=store.subscribe(()=>grid=store.read('a',true));
  store.subscribe(()=>drawer=store.read('a',false));
  tap(true);assert.equal(grid,false);assert.equal(drawer,false);
  writes[0].yes(false);await tick();off();store.set('a',false,true);
  assert.equal(drawer,true);assert.equal(grid,false);
  writes[1].yes(true);await tick();assert.equal(store.saved('a',false),true);
});
test('route sets explicit favorite state idempotently, scopes writes and keeps old clients working',async()=>{
  const db=new Set();let sameOrg=true;
  const chain={cuid(){return this},optional(){return this},strict(){return this},safeParse:data=>({success:true,data})};
  const {POST}=load('app/api/favorites/route.ts',{
    'next/server':{NextResponse:{json:(body,opts)=>({body,status:opts.status||200})}},
    'zod':{z:{object:()=>chain,string:()=>chain,boolean:()=>chain}},
    '@/lib/security/requests':{readLimitedJson:async r=>r},
    '@/lib/security/rate-limit':{enforceSecurityRateLimit:async()=>{}},
    '@/lib/chat/access':{chatAccess:async()=>({userId:'me',organizationId:'org'})},
    '@/lib/prisma':{prisma:{
      business:{findFirst:async q=>sameOrg && q.where.organizationId==='org'?{id:'a'}:null},
      favorite:{
        findUnique:async()=>db.has('a')?{id:'f'}:null,
        create:async ({data})=>{assert.equal(data.userId,'me');if(db.has(data.businessId))throw {code:'P2002'};db.add(data.businessId)},
        deleteMany:async ({where})=>{assert.deepEqual(where,{businessId:'a',business:{organizationId:'org'},userId:'me'});db.delete(where.businessId)}
      }
    }}
  });
  for(const favorited of [true,true,false,false]){
    assert.equal((await POST({businessId:'a',favorited})).body.favorited,favorited);
    assert.equal(db.has('a'),favorited);
  }
  assert.equal((await POST({businessId:'a'})).body.favorited,true);
  sameOrg=false;
  assert.equal((await POST({businessId:'a',favorited:false})).status,404);
  assert.equal(db.has('a'),true);
});

