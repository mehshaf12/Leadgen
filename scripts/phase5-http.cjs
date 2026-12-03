const {spawn} = require("node:child_process");
const {once} = require("node:events");
const {randomBytes} = require("node:crypto");
const {setTimeout:delay} = require("node:timers/promises");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const {nativeFixture} = require("../tests/phase5-postgres.cjs");

// Production build over HTTP. Only a freshly initialized local cluster can be selected.
async function main() {
  if (!process.env.PHASE5_PG_BIN) throw new Error("Set PHASE5_PG_BIN to the local PostgreSQL bin directory.");
  const db = await nativeFixture(process.env.PHASE5_PG_BIN);
  let child;
  let exited;
  try {
    for (const dir of fs.readdirSync("prisma/migrations",{withFileTypes:true}).filter(d=>d.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))) {
      await db.exec(fs.readFileSync(path.join("prisma/migrations",dir.name,"migration.sql"),"utf8"));
    }
    await db.exec(`INSERT INTO "Organization"(id,name,slug,"updatedAt") VALUES ('o1','Test','one',now()),('o2','Test','two',now());
      INSERT INTO "User"(id,email,"organizationId","updatedAt") VALUES ('u1','one@example.invalid','o1',now()),('u2','two@example.invalid','o2',now());`);
    const secret = randomBytes(32).toString("hex");
    const env = {...process.env,DATABASE_URL:db.url,AUTH_SECRET:secret,CRON_SECRET:secret,
      AUTH_TRUST_HOST:"true",APIFY_API_TOKEN:"",GEMINI_API_KEY:"",NEXT_TELEMETRY_DISABLED:"1",NODE_ENV:"production"};
    // Bind to an OS-assigned loopback port and report the bound address over IPC.
    const host = `const http=require("node:http");const next=require("next")({dev:false,hostname:"127.0.0.1"});
      next.prepare().then(()=>{const server=http.createServer(next.getRequestHandler());
        server.listen(0,"127.0.0.1",()=>{process.env.APP_ORIGIN="http://127.0.0.1:"+server.address().port;process.send(server.address().port)});});`;
    child = spawn(process.execPath,["-e",host],{env,windowsHide:true,stdio:["ignore","ignore","inherit","ipc"]});
    exited = once(child,"exit");
    const port = await Promise.race([once(child,"message").then(([port])=>port),
      exited.then(()=>{throw Error("App exited during startup");}),
      delay(60000,null,{ref:false}).then(()=>{throw Error("App startup timed out");})]);
    const origin = "http://127.0.0.1:"+port;
    const get = (route,headers={}) => fetch(origin+route,{headers,redirect:"manual",signal:AbortSignal.timeout(15000)});
    assert.equal((await get("/api/usage")).status,401);
    assert.equal((await get("/api/cron/reconcile-scrapes")).status,404);
    assert.equal((await get("/api/cron/security-maintenance")).status,404);
    const headers = {authorization:"Bearer "+secret};
    assert.equal((await get("/api/health",headers)).status,200);
    const {encode} = await import("next-auth/jwt");
    const salt = "authjs.session-token";
    const cookie = async userId => salt+"="+await encode({secret,salt,token:{userId,sub:userId,provider:"credentials"}});
    const first = {cookie:await cookie("u1")};
    const second = {cookie:await cookie("u2")};
    const post = async (route,body) => fetch(origin+route,{method:"POST",headers:{...first,origin,"content-type":"application/json"},
      body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    assert.equal((await get("/api/usage",first)).status,200);
    const chat = await post("/api/chat/conversations",{newChat:true});
    assert.equal(chat.status,200);
    const {conversationId} = await chat.json();
    const other = await (await get("/api/chat/conversations?id="+conversationId,second)).json();
    assert.equal(other.conversationId,null);
    const scrape = await post("/api/scrape",{keyword:"test",location:"Lahore",count:1});
    assert.equal(scrape.status,202);
    const {jobId} = await scrape.json();
    assert.equal((await get("/api/scrape/"+jobId,second)).status,404);
    let state;
    for (let attempt=0;attempt<15;attempt++) {
      assert.equal((await get("/api/cron/reconcile-scrapes",headers)).status,200);
      state = await (await get("/api/scrape/"+jobId,first)).json();
      if (state.status==="FAILED") break;
      await delay(250);
    }
    assert.equal(state.status,"FAILED");
    const quota = await db.exec(`SELECT "leadsGenerated" FROM "Organization" WHERE id='o1'`);
    assert.equal(quota.rows[0].leadsGenerated,0);
    await db.exec(`UPDATE "User" SET "disabledAt"=now() WHERE id='u1'`);
    assert.equal((await get("/api/usage",first)).status,401);
    console.log("PASS production HTTP smoke: auth, tenant isolation, conversations, job admission, failure refund, maintenance, disabled session");
  } finally {
    if (child && child.exitCode===null && child.signalCode===null) {child.kill();await exited;}
    await db.close();
  }
}
main().catch(error=>{console.error(error.stack);process.exitCode=1;});


