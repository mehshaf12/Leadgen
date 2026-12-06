const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const {PGlite} = require("@electric-sql/pglite");
const {PGLiteSocketServer} = require("@electric-sql/pglite-socket");
const {PrismaClient} = require("@prisma/client");
const {PrismaPg} = require("@prisma/adapter-pg");
const {NextRequest, NextResponse} = require("next/server");

// Run the application's route, transactions and worker with explicit test dependencies.
function loader(bindings) {
  function load(id) {
    if (id in bindings) return bindings[id];
    if (!id.startsWith("@/")) return require(id);
    const file = path.resolve(__dirname, "..", id.slice(2) + ".ts");
    const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}
    }).outputText;
    const exports = {};
    Function("require", "exports", js)(load, exports);
    return bindings[id] = exports;
  }
  return load;
}

test("scrape routes, recovery and accounting on disposable PostgreSQL-compatible storage", async t => {
  const native = process.env.PHASE5_PG_BIN;
  let fixture;
  if (native) {
    fixture = await require("./phase5-postgres.cjs").nativeFixture(native);
  } else {
    const db = await PGlite.create();
    const server = new PGLiteSocketServer({db, host:"127.0.0.1", port:0});
    await server.start();
    fixture = {url:"postgresql://postgres@" + server.getServerConn() + "/postgres",
      exec:sql=>db.exec(sql), close:async()=>{await server.stop();await db.close();}};
  }
  const prisma = new PrismaClient({adapter:new PrismaPg({connectionString:fixture.url, max:native ? 8 : 1})});
  t.after(async () => {await prisma.$disconnect(); await fixture.close();});
  for (const dir of fs.readdirSync("prisma/migrations", {withFileTypes:true}).filter(d => d.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))) {
    await fixture.exec(fs.readFileSync(path.join("prisma/migrations", dir.name, "migration.sql"), "utf8"));
  }
  const org = await prisma.organization.create({data:{name:"Test",slug:"test",leadLimit:2}});
  const user = await prisma.user.create({data:{email:"test@example.invalid",organizationId:org.id}});
  let scope = {organizationId:org.id, userId:user.id};
  let starts = 0, mode = "running", aborts = 0, adminEnabled = true;
  const scheduled = [];
  class FakeApify {
    actor() {return {start:async () => {
      starts++;
      if (mode === "lost-response") throw new Error("simulated network loss");
      return {id:"provider-" + starts};
    }};}
    run(id) {return {get:async () => {
      assert.match(id,/^provider-\d+$/);
      return {status:mode === "running" ? "RUNNING" : mode === "aborting" ? "ABORTING" : mode === "aborted" ? "ABORTED" : "SUCCEEDED",defaultDatasetId:"dataset"};
    },abort:async () => {aborts++;mode="aborting";return {status:"ABORTING"};},waitForFinish:async () => {
      assert.match(id,/^provider-\d+$/);
      if (mode === "expired-worker") {
        mode = "success";
        await prisma.scrapeJob.updateMany({where:{providerRunId:id},data:{nextAttemptAt:new Date(0)}});
        await reconcile();
        return {status:"FAILED"}; // The old lease must never undo the newer commit.
      }
      return {status:mode === "running" ? "RUNNING" : "SUCCEEDED", defaultDatasetId:"dataset"};
    }};}
    dataset() {return {listItems:async () => ({items:[{title:"Test",placeId:mode === "success-new" ? "p2" : "p1",city:"Lahore",countryCode:"PK"}]})};}
  }
  process.env.APIFY_API_TOKEN = "fake-provider";
  process.env.AUTH_SECRET = "test-only";
  process.env.CRON_SECRET = "s".repeat(32);
  const load = loader({
    "@/lib/prisma":{prisma}, "apify-client":{ApifyClient:FakeApify},
    "next/server":{NextResponse,after:fn=>scheduled.push(fn)}, // original starts remain deliberately unscheduled
    "@/lib/chat/access":{chatAccess:async()=>scope,ChatAccessError:class extends Error{}},
    "@/lib/admin":{requireAdmin:async()=>adminEnabled ? {user:{}} : null},
    "@/lib/user-status":{clearUserStatus:()=>{}}
  });
  const request = (url, method, data) => new NextRequest("http://localhost"+url,{method,
    headers:{"origin":"http://localhost","content-type":"application/json"},body:JSON.stringify(data)});
  const post = count => load("@/app/api/scrape/route").POST(request("/api/scrape","POST",{keyword:"dentists",location:"Lahore",count}));
  const getJob = id => load("@/app/api/scrape/[jobId]/route").GET(null,{params:Promise.resolve({jobId:id})});
  const remainingUsed = async () => (await prisma.organization.findUniqueOrThrow({where:{id:org.id}})).leadsGenerated;
  const attempts = await Promise.all([post(2),post(2)]);
  assert.equal(attempts.filter(r=>r.status===202).length,1);
  assert.ok(attempts.some(r=>[403,409].includes(r.status)));
  const {jobId} = await attempts.find(r=>r.status===202).json();
  assert.equal(await remainingUsed(),2);
  assert.equal(await prisma.securityRateEvent.count(),3);

  const admin = load("@/app/api/admin/accounts/[id]/route");
  const reset = () => admin.PATCH(request("/api/admin/accounts/"+user.id,"PATCH",{action:"update",resetLeads:true}),{params:Promise.resolve({id:user.id})});
  assert.equal((await reset()).status,409);
  scope = {...scope,organizationId:"other"};
  assert.equal((await getJob(jobId)).status,404);
  scope = {...scope,organizationId:org.id};

  const cron = load("@/app/api/cron/reconcile-scrapes/route").GET;
  const reconcile = () => cron(new Request("http://localhost",{headers:{authorization:"Bearer "+process.env.CRON_SECRET}}));
  assert.equal((await cron(new Request("http://localhost"))).status,404);
  await Promise.all([reconcile(),reconcile()]);
  assert.equal(starts,1);
  const saved = await prisma.scrapeJob.findUniqueOrThrow({where:{id:jobId}});
  assert.equal(saved.providerRunId,"provider-1");
  const expire = id => prisma.scrapeJob.update({where:{id},data:{nextAttemptAt:new Date(0)}});
  await expire(jobId);
  mode = "success";
  await Promise.all([reconcile(),reconcile()]);
  assert.equal(starts,1);
  assert.equal((await (await getJob(jobId)).json()).status,"COMPLETED");
  assert.equal(await remainingUsed(),1);
  assert.equal(await prisma.business.count(),1);

  mode = "lost-response";
  const lost = await (await post(1)).json();
  await reconcile();
  assert.equal(starts,2);
  await expire(lost.jobId);
  await Promise.all([reconcile(),reconcile()]);
  assert.equal(starts,2);
  assert.equal((await (await getJob(lost.jobId)).json()).status,"FAILED");
  assert.equal(await remainingUsed(),1);
  assert.equal((await reset()).status,200);
  assert.equal(await remainingUsed(),0);
  mode = "expired-worker";
  const stale = await (await post(2)).json();
  await reconcile();
  const settled = await (await getJob(stale.jobId)).json();
  assert.equal(settled.status,"COMPLETED");
  assert.equal(settled.resultCount,0); // Duplicate place is free.
  assert.equal(await remainingUsed(),0);
  assert.equal(await prisma.business.count(),1);
  assert.equal(starts,3);
  const disabled = await (await post(2)).json();
  await prisma.user.update({where:{id:user.id},data:{disabledAt:new Date()}});
  await reconcile();
  assert.equal((await (await getJob(disabled.jobId)).json()).status,"FAILED");
  assert.equal(await remainingUsed(),0);
  assert.equal(starts,3);

  // Recovery is limited to existing jobs; do not replay a paid actor start.
  await prisma.user.update({where:{id:user.id},data:{disabledAt:null}});
  const action = (id, jobId, cancel=false) => admin.PATCH(request("/api/admin/accounts/"+id,"PATCH",{action:"recover-search",jobId,cancel}),{params:Promise.resolve({id})});
  mode = "running";
  const interrupted = await (await post(2)).json();
  await reconcile();
  assert.equal(starts,4);
  await expire(interrupted.jobId);
  assert.equal((await action(user.id,interrupted.jobId)).status,409);
  assert.equal(await remainingUsed(),2);
  assert.equal(aborts,0);
  await expire(interrupted.jobId);
  mode = "success-new";
  const before = scheduled.length;
  assert.equal((await (await getJob(interrupted.jobId)).json()).status,"RUNNING");
  assert.equal(scheduled.length,before+1);
  await scheduled.at(-1)();
  assert.equal((await (await getJob(interrupted.jobId)).json()).status,"COMPLETED");
  assert.equal(await remainingUsed(),1);
  assert.equal(await prisma.business.count(),2);
  assert.equal(starts,4);
  assert.equal((await action(user.id,interrupted.jobId,true)).status,200);
  assert.equal(await remainingUsed(),1);
  assert.equal(aborts,0);
  mode = "running";
  const cancel = await (await post(1)).json();
  await reconcile();
  assert.equal(starts,5);
  await expire(cancel.jobId);
  adminEnabled=false;
  assert.equal((await action(user.id,cancel.jobId,true)).status,404);
  adminEnabled=true;
  const foreign = await prisma.organization.create({data:{name:"Foreign",slug:"foreign"}});
  const other = await prisma.user.create({data:{email:"other@example.invalid",organizationId:foreign.id}});
  assert.equal((await action(other.id,cancel.jobId,true)).status,404);
  assert.equal(aborts,0);
  assert.equal((await action(user.id,cancel.jobId,true)).status,409); // still aborting
  assert.equal(aborts,1);
  assert.equal(await remainingUsed(),2);
  assert.equal((await reset()).status,409);
  await expire(cancel.jobId);
  mode = "aborted";
  assert.equal((await action(user.id,cancel.jobId)).status,200);
  assert.equal((await action(user.id,cancel.jobId,true)).status,200);
  assert.equal(await remainingUsed(),1);
  assert.equal(starts,5);
  assert.equal(aborts,1);
  assert.equal((await reset()).status,200);
  assert.equal(await remainingUsed(),0);
});
