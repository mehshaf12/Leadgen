/* Runs exclusively on a new schema in a loopback database named leadgen_phase4_test.
 * Pass a separate extracted source tree to repeat this measurement on the baseline. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module, {createRequire} from "node:module";
import {randomUUID} from "node:crypto";
import ts from "typescript";
import pg from "pg";
import {PrismaClient} from "@prisma/client";
import {PrismaPg} from "@prisma/adapter-pg";
import {NextRequest} from "next/server.js";

const loadDependency = createRequire(import.meta.url);
const root = path.resolve(process.argv[2] || ".");
const url = new URL(process.env.PHASE4_TEST_URL || "postgresql://phase4@127.0.0.1:55483/leadgen_phase4_test");
assert.equal(url.hostname,"127.0.0.1");
assert.equal(url.protocol,"postgresql:");
assert.equal(url.pathname,"/leadgen_phase4_test");
assert.equal(url.search,"");
const delay = Number(process.env.PHASE4_QUERY_DELAY_MS || 0);
assert.ok(Number.isInteger(delay) && delay>=0 && delay<=200);
const schema = "phase4_" + randomUUID().replaceAll("-","");
const median = values => {
  const a = [...values].sort((a,b)=>a-b);
  return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
};
async function main() {
  const admin = new pg.Client({connectionString:url.href});
  await admin.connect();
  const pool = new pg.Pool({connectionString:url.href,options:"-c search_path="+schema});
  const prisma = new PrismaClient({adapter:new PrismaPg(pool,{schema})});
  process.env.AUTH_SECRET=randomUUID();
  process.env.LEADGEN_PERF="1";
  let user;
  let calls=0;
  const samples=[];
  const rawInfo=console.info;
  const rawQuery=pg.Client.prototype.query;
  const loaderCache=new Map();
  const actor={status:"SUCCEEDED",items:[],starts:0};
  const doubles={
    "@/lib/prisma":{prisma},
    "next-auth": config=>({auth:async()=>{
      const token=await config.callbacks.jwt({token:{userId:user.id}});
      return token ? config.callbacks.session({token,session:{user:{}}}) : null;
    }}),
    "next-auth/providers/credentials":()=>({}), "next-auth/providers/google":()=>({}),
    "@auth/prisma-adapter":{PrismaAdapter:()=>({})},
    "@google/genai":{Type:{},GoogleGenAI:class {constructor(){throw Error("Unexpected Gemini");}}},
    "apify-client":{ApifyClient:class {
      actor(id){assert.equal(id,"compass/google-maps-extractor");const start=async(input,options)=>{
        actor.starts++;assert.equal(input.locationQuery,"Islamabad, Pakistan");
        assert.deepEqual(input.searchStringsArray,["gaming shops"]);assert.equal(input.maxCrawledPlacesPerSearch,5);
        assert.equal(options.restartOnError,false);return {id:"fixture-"+actor.starts,status:actor.status,defaultDatasetId:"mock"};
      };return {start,call:start};}
      run(){return {waitForFinish:async()=>({status:actor.status,defaultDatasetId:"mock"})};}
      dataset(){return {listItems:async({limit})=>({items:actor.items.slice(0,limit)})};}
    }},
  };
  function load(filename) {
    if (loaderCache.has(filename)) return loaderCache.get(filename);
    const m=new Module(filename);
    m.require=id=>{
      if(Object.hasOwn(doubles,id)) return doubles[id];
      if(id.startsWith("@/")) return load(path.join(root,id.slice(2)+".ts"));
      if(id.startsWith(".")) return load(path.resolve(path.dirname(filename),id+".ts"));
      return loadDependency(id);
    };
    m._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
    loaderCache.set(filename,m.exports);
    return m.exports;
  }
  try {
    await admin.query('CREATE SCHEMA '+schema);
    const migrations=path.join(root,"prisma/migrations");
    for(const dir of fs.readdirSync(migrations,{withFileTypes:true}).filter(d=>d.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name)))
      await pool.query(fs.readFileSync(path.join(migrations,dir.name,"migration.sql"),"utf8"));
    const {POST}=load(path.join(root,"app/api/chat/route.ts"));
    const org=await prisma.organization.create({data:{name:"Fixture",slug:"test"}});
    async function member(index,organizationId=org.id) {
      return prisma.user.create({data:{email:index+"@example.invalid",organizationId}});
    }
    const owner=await member("owner");
    async function send(id) {
      const response=await POST(new NextRequest("http://localhost/api/chat",{method:"POST",
        headers:{origin:"http://localhost","content-type":"application/json"},
        body:JSON.stringify({message:"check my quota",action:"usage",conversationId:id})}));
      return {status:response.status,body:await response.text()};
    }
    pg.Client.prototype.query=function(...args) {
      calls++;
      const last=args.length-1;
      if (delay && typeof args[last]==="function") {
        const callback=args[last];
        args[last]=(...values)=>setTimeout(()=>callback(...values),delay);
        return rawQuery.apply(this,args);
      }
      const ret=rawQuery.apply(this,args);
      return delay && ret?.then ? ret.then(async result=>{
        await new Promise(resolve=>setTimeout(resolve,delay));return result;
      }) : ret;
    };
    console.info=(line,...rest)=>{
      if(typeof line==="string" && line.startsWith("[leadgen-perf] ")) samples.push(JSON.parse(line.slice(15)));
      else rawInfo(line,...rest);
    };
    const totals=[];
    for(let i=0;i<25;i++) {
      user=await member(i);
      const c=await prisma.leadgenChatConversation.create({data:{userId:user.id,organizationId:org.id}});
      calls=0;
      const result=await send(c.id);
      assert.equal(result.status,200);assert.match(result.body,/"type":"text"/);
      const trace=samples.at(-1);
      assert.equal(trace.outcome,"success");assert.equal(trace.geminiCalls,0);
      if(i>=5) totals.push({...trace.stages,totalMs:trace.totalMs,driverQueries:calls});
    }
    console.log(JSON.stringify({successful:totals.length,warmups:5,delayPerDriverQueryMs:delay,
      median:Object.fromEntries(Object.keys(totals[0]).map(k=>[k,median(totals.map(r=>r[k]))]))}));
    if(process.argv.includes("--regression")) {
      pg.Client.prototype.query=rawQuery;
      const {checkChatRate}=load(path.join(root,"lib/chat/rate-limit.ts"));
      const {validatedKey}=load(path.join(root,"lib/security/rate-limit.ts"));
      const key=validatedKey("chat-global-day","global",3000,86_400_000);
      await prisma.chatRateEvent.createMany({data:Array.from({length:29},()=>({userId:owner.id}))});
      const parallel=await Promise.allSettled(Array.from({length:12},()=>checkChatRate(owner.id)));
      assert.equal(parallel.filter(r=>r.status==="fulfilled").length,1);
      assert.equal(await prisma.chatRateEvent.count({where:{userId:owner.id}}),30);
      const yesterday=new Date(Date.now()-3_600_000);
      await prisma.chatRateEvent.createMany({data:Array.from({length:300},()=>({userId:"daily",createdAt:yesterday}))});
      await assert.rejects(checkChatRate("daily"));
      await prisma.securityRateEvent.deleteMany({where:{key}});
      await prisma.securityRateEvent.createMany({data:Array.from({length:2999},()=>({key}))});
      const global=await Promise.allSettled(Array.from({length:10},(_,i)=>checkChatRate("global-"+i)));
      assert.equal(global.filter(r=>r.status==="fulfilled").length,1);
      assert.equal(await prisma.securityRateEvent.count({where:{key}}),3000);
      await assert.rejects(checkChatRate("globally-denied"));
      assert.equal(await prisma.chatRateEvent.count({where:{userId:"globally-denied"}}),1);
      await prisma.securityRateEvent.deleteMany({where:{key}});
      const c=await prisma.leadgenChatConversation.create({data:{userId:owner.id,organizationId:org.id}});
      const otherOrg=await prisma.organization.create({data:{name:"Other",slug:"other"}});
      user=await member("outside",otherOrg.id);
      assert.equal((await send(c.id)).status,404);
      await prisma.user.update({where:{id:user.id},data:{disabledAt:new Date()}});
      assert.equal((await send(c.id)).status,401);
      await prisma.user.update({where:{id:user.id},data:{disabledAt:null,role:"ADMIN"}});
      assert.equal((await send(c.id)).status,403);
      user=await member("same-org");
      assert.equal((await send(c.id)).status,404);
      const mine=await prisma.leadgenChatConversation.create({data:{userId:user.id,organizationId:org.id,leaseUntil:new Date(Date.now()+60000)}});
      assert.equal((await send(mine.id)).status,409);
      await prisma.leadgenChatConversation.update({where:{id:mine.id},data:{leaseUntil:new Date(0)}});
      await pool.query(`CREATE FUNCTION fail_save() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'test-only rejection'; END $$;
        CREATE TRIGGER reject_save BEFORE UPDATE OF state ON "LeadgenChatConversation"
        FOR EACH ROW EXECUTE FUNCTION fail_save()`);
      const failedSave=await send(mine.id);
      assert.match(failedSave.body,/"type":"error"/);
      assert.equal(await prisma.leadgenChatMessage.count({where:{conversationId:mine.id}}),0);
      assert.equal((await prisma.leadgenChatConversation.findUniqueOrThrow({where:{id:mine.id}})).leaseUntil,null);
      await pool.query('DROP TRIGGER reject_save ON "LeadgenChatConversation"');
      const resumed=await send(mine.id);assert.match(resumed.body,/"type":"text"/);
      const history=await prisma.leadgenChatMessage.findMany({where:{conversationId:mine.id},orderBy:[{createdAt:"asc"},{id:"asc"}]});
      assert.deepEqual(history.map(m=>m.role),["user","assistant"]);
      const fresh=await send(null);assert.match(fresh.body,/"type":"text"/);
      await pool.query('ALTER TABLE "ChatRateEvent" RENAME TO "offline_meter"');
      await assert.rejects(checkChatRate("outage"));
      await pool.query('ALTER TABLE "offline_meter" RENAME TO "ChatRateEvent"');
      const {mapsInput}=load(path.join(root,"lib/scrape/maps-input.ts"));
      assert.equal(mapsInput("games","Paris, Texas",3).locationQuery,"Paris, Texas");
      assert.throws(()=>mapsInput("games","Islamabad",21));
      const worker=load(path.join(root,"lib/mock-scraper.ts")).runMockScrapeJob;
      process.env.APIFY_API_TOKEN="fixture-only";
      const durable = fs.existsSync(path.join(migrations,"20261203000000_durable_scrapes"));
      async function job(){
        return prisma.$transaction(async tx=>{
          if(durable) await tx.organization.update({where:{id:org.id},data:{leadsGenerated:{increment:5}}});
          return tx.scrapeJob.create({data:{createdById:owner.id,organizationId:org.id,
            keyword:"gaming shops",location:"Islamabad",requestedCount:5,...(durable?{reservedCount:5}:{})}});
        });
      }
      const good={title:"Fixture",city:"Islamabad",countryCode:"PK",placeId:"fixture"};
      actor.items=[good,good,{...good,placeId:"foreign",countryCode:"US"},{...good,placeId:"neighbor",city:"Rawalpindi"},{...good,placeId:"unknown",city:null}];
      const first=await job();await Promise.all([worker(first.id),worker(first.id)]);
      assert.equal(actor.starts,1);
      assert.equal((await prisma.scrapeJob.findUniqueOrThrow({where:{id:first.id}})).resultCount,1);
      actor.status="FAILED";const second=await job();await worker(second.id);
      assert.equal((await prisma.scrapeJob.findUniqueOrThrow({where:{id:second.id}})).status,"FAILED");
      assert.equal((await prisma.organization.findUniqueOrThrow({where:{id:org.id}})).leadsGenerated,1);
      assert.equal(await prisma.business.count({where:{organizationId:otherOrg.id}}),0);
      console.log("Passed concurrent limits, authoritative auth, tenant isolation, duplicate dispatch, geography, deduplication and failure refunds.");
    }
  } finally {
    pg.Client.prototype.query=rawQuery; console.info=rawInfo;
    await prisma.$disconnect();await pool.end();
    await admin.query("DROP SCHEMA IF EXISTS "+schema+" CASCADE");await admin.end();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
