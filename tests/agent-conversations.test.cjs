const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname,"..");
const scope = {userId:"user-a",organizationId:"org-a"};
const cid = "c123456789012345678901234";
function harness() {
  const messages=[], proposals=new Map(), calls=[], prompts=[];
  const conversation={id:cid,state:{},version:0,leaseUntil:null};
  const mock={remaining:7,model:async()=>{throw Error("Unexpected Gemini call")}};
  const prisma={
    leadgenChatConversation:{
      findFirst:async({where})=>where.id===cid && where.userId===scope.userId && where.organizationId===scope.organizationId ? {...conversation} : null,
      updateManyAndReturn:async({where,data})=>{
        if (where.id!==cid || where.userId!==scope.userId || where.organizationId!==scope.organizationId || conversation.leaseUntil) return [];
        Object.assign(conversation,data);return [{...conversation}];
      },
      updateMany:async({where,data})=>{
        assert.equal(where.id,cid);
        if (where.OR && conversation.leaseUntil) return {count:0};
        if (where.version!==conversation.version) return {count:0};
        if (data.state) {assert.deepEqual(where.leaseUntil,conversation.leaseUntil);conversation.state=data.state;conversation.version++;}
        conversation.leaseUntil=data.leaseUntil;return {count:1};
      },
    },
    leadgenChatMessage:{
      findFirst:async({where})=>{assert.deepEqual(where.conversation.is,scope);return messages.find(m=>m.id===where.id && m.role===where.role);},
      createManyAndReturn:async({data})=>Promise.all(data.map(row=>prisma.leadgenChatMessage.create({data:row}))),
      create:async({data})=>{const m={id:"c"+String(messages.length+1000).padStart(24,"0"),...data};messages.push(m);return m;},
      findMany:async({where,take})=>{
        assert.equal(where.conversationId,cid);assert.deepEqual(where.conversation,scope);
        return messages.filter(m=>!where.role || m.role===where.role).slice().reverse().slice(0,take??messages.length);
      },
      update:async({where,data})=>Object.assign(messages.find(m=>m.id===where.id),data),
    },
    chatScrapeProposal:{
      findFirst:async({where})=>{assert.equal(where.organizationId,scope.organizationId);return proposals.get(where.id);},
      updateMany:async({where,data})=>{
        assert.equal(where.organizationId,scope.organizationId);assert.equal(where.userId,scope.userId);
        const row=proposals.get(where.id);
        if (row?.status!==where.status) return {count:0};
        Object.assign(row,data);return {count:1};
      },
    },
    $transaction:async fn=>fn(prisma),
  };
  async function runChatTool(tool,owner) {
    assert.deepEqual(owner,scope);calls.push(tool);
    if (tool.name==="proposeScrape") {
      const id="c"+String(proposals.size+1).padStart(24,"0");
      const proposal={...tool,id,count:Math.min(tool.count,mock.remaining)};
      proposals.set(id,{...proposal,status:"PENDING",expiresAt:new Date(Date.now()+600000)});
      return {name:tool.name,proposal};
    }
    if (tool.name==="getUsage") return {name:tool.name,result:{limit:50,used:43,remaining:mock.remaining}};
    assert.ok(["listFavorites","searchMyLeads","prioritizeLeads"].includes(tool.name));
    return {name:tool.name,result:{items:[],total:0}};
  }
  const mocks={
    "@/lib/scrape/start-scrape":{ScrapeStartError:class extends Error {},startScrape:async()=>{throw Error("Unexpected paid operation")}},
    "@/lib/prisma":{prisma}, "@/lib/chat/tools":{runChatTool},
    "@/lib/chat/access":{chatAccess:async()=>scope,ChatAccessError:class extends Error {}},
    "@/lib/chat/rate-limit":{checkChatRate:async()=>{}},
    "@/lib/security/rate-limit":{enforceSecurityRateLimit:async()=>{},SecurityRateLimitError:class extends Error {}},
    "@google/genai":{Type:{},GoogleGenAI:class {models={generateContent:async args=>{
      prompts.push(args.contents[0].parts[0].text);return {text:JSON.stringify(await mock.model())};
    }}}},
  };
  const cache={};
  function load(file) {
    const filename=path.join(root,file+".ts");
    if (cache[file]) return cache[file];
    const module=new Module(filename); module.filename=filename;module.paths=Module._nodeModulePaths(path.dirname(filename));
    module.require=id=>mocks[id]??(id.startsWith("@/")?load(id.slice(2)):require(id));
    module._compile(ts.transpileModule(fs.readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
    return cache[file]=module.exports;
  }
  const {POST}=load("app/api/chat/route");
  const request=(message,extra={},signal)=>POST(new (require("next/server").NextRequest)("http://localhost/api/chat",{method:"POST",headers:{"Content-Type":"application/json",origin:"http://localhost"},body:JSON.stringify({message,conversationId:cid,...extra}),signal}));
  async function turn(message,extra) {
    const r=await request(message,extra);assert.equal(r.status,200);
    const events=(await r.text()).trim().split("\n").map(JSON.parse);assert.equal(events.at(-1).type,"done");assert.ok(!events.some(e=>e.type==="error"),JSON.stringify(events));
    return events.find(e=>e.type==="text").data;
  }
  return {load,turn,request,conversation,proposals,calls,prompts,mock,messages};
}
process.env.GEMINI_API_KEY="offline-test-double";
test("reported transcript, correction, quota, replacement, repeat and cancellation",async()=>{
  const h=harness();
  assert.match(await h.turn("find computer shops in isb"),/No matching saved leads.*Islamabad/);
  assert.match(await h.turn("prepare new scrape"),/How many computer shops in Islamabad/);
  assert.match(await h.turn("told u above"),/How many computer shops in Islamabad/);
  assert.equal(h.proposals.size,0);
  assert.match(await h.turn("actually rawalpindi instead, only 5"),/up to 5 computer shops in Rawalpindi/);
  const [first]=h.proposals.values();
  assert.match(await h.turn("wait how many credits do i have"),/7 remain.*up to 5/);
  assert.match(await h.turn("only 3"),/up to 3/);
  assert.equal(first.status,"REVOKED");assert.equal(h.messages.filter(m=>m.payload?.proposal).length,1);
  await h.turn("told u above");assert.equal(h.proposals.size,2);
  await h.turn("leave it, dont scrape");
  assert.deepEqual([...h.proposals.values()].map(x=>x.status),["REVOKED","REVOKED"]);
  assert.equal(h.messages.filter(m=>m.payload?.proposal).length,0);
  assert.equal(h.conversation.state.action,null);assert.equal(h.prompts.length,0);
});
test("ask only for missing facts; read interruption and invalid count preserve draft",async()=>{
  const h=harness();
  await h.turn("find dentists in lhr");await h.turn("yes");await h.turn("show my favorites");
  assert.match(await h.turn("0"),/How many dentists in Lahore/);
  await h.turn("21");assert.equal(h.proposals.size,0);
  assert.match(await h.turn("20"),/up to 7 dentists in Lahore/);
});
test("compound saved lookup and discovery uses the first tool's context",async()=>{
  const h=harness();const reply=await h.turn("find computer shops in isb and then prepare new scrape");
  assert.match(reply,/No matching saved leads[\s\S]*How many computer shops in Islamabad/);
});
test("bounded recent history reaches Gemini; conversational slots are independently rejected",async()=>{
  const h=harness();await h.turn("prepare new scrape");
  h.mock.model=async()=>({intent:"scrape",contextMode:"refine",keyword:"told u above",location:"isb",count:10});
  assert.match(await h.turn("as mentioned"),/Which kind of business/);
  assert.match(h.prompts[0],/RECENT TRANSCRIPT.*prepare new scrape/);
  assert.equal(h.conversation.state.scrape.count,undefined);
  assert.equal(h.proposals.size,0);
});
test("legacy draft can recover facts from saved filters",async()=>{
  const h=harness();h.conversation.state={action:"scrape",pending:"scrapeKeyword",filters:{niche:"computer shops",city:"isb"}};
  assert.match(await h.turn("told u above"),/computer shops in Islamabad/);
});
test("lease and inaccessible conversation yield HTTP errors before any stream",async()=>{
  const h=harness();assert.equal((await h.request("credits",{conversationId:"c999999999999999999999999"})).status,404);
  h.conversation.leaseUntil=new Date();assert.equal((await h.request("credits")).status,409);assert.equal(h.calls.length,0);
});
test("progress arrives before a delayed provider returns; provider failure releases lease",async()=>{
  const h=harness();let release;
  h.mock.model=()=>new Promise((_,reject)=>{release=()=>reject(Error("offline"));});
  const r=await h.request("an ambiguous request");const reader=r.body.getReader();
  const first=await reader.read();assert.match(Buffer.from(first.value).toString(),/conversation/);
  const second=await reader.read();assert.match(Buffer.from(second.value).toString(),/status/);
  release();let rest="";for (;;) {const {value,done}=await reader.read();if(done) break;rest+=Buffer.from(value);}
  assert.match(rest,/"error"/);assert.equal(h.messages.length,0);assert.equal(h.conversation.leaseUntil,null);
});


test("a stale approval click fails after cancellation, including for an older chat state",async()=>{
  const h=harness();
  await h.turn("find dentists in isb");await h.turn("yes");await h.turn("3");
  const card=h.messages.at(-1);
  const proposalId=card.payload.proposal.id;
  h.conversation.state={filters:{city:"Islamabad",niche:"dentists"}};
  await h.turn("cancel");
  const confirm=h.load("app/api/chat/confirm-scrape/route").POST;
  const response=await confirm(new (require("next/server").NextRequest)("http://localhost/api/chat/confirm-scrape",{
    method:"POST",headers:{origin:"http://localhost","Content-Type":"application/json"},body:JSON.stringify({messageId:card.id,proposalId}),
  }));
  assert.equal(response.status,403);
  assert.equal(h.proposals.get(proposalId).status,"REVOKED");
});
test("aborting during planning releases the lease without storing an actionable message",async()=>{
  const h=harness();let finish;
  h.mock.model=()=>new Promise(resolve=>{finish=resolve;});
  const abort=new AbortController();
  const r=await h.request("please discover dentists in Lahore",{},abort.signal);
  abort.abort();
  finish({intent:"scrape",keyword:"dentists",location:"Lahore"});
  await r.text();assert.equal(h.proposals.size,0);assert.equal(h.messages.length,0);
  assert.equal(h.conversation.leaseUntil,null);
});
test("a confirmed job is preserved when cancellation races with approval",async()=>{
  const h=harness();await h.turn("find plumbers in isb");await h.turn("prepare new scrape");await h.turn("2");
  const proposal=[...h.proposals.values()][0];proposal.status="COMPLETED";proposal.jobId="job-1";
  assert.match(await h.turn("told u above"),/already been confirmed/);
  await h.turn("cancel");assert.equal(proposal.status,"COMPLETED");assert.equal(proposal.jobId,"job-1");
});
test("a provider-planned secondary read uses verified quota without another model call",async()=>{
  const h=harness();h.mock.model=async()=>({intent:"favorites",additionalRead:"usage",filters:{}});
  const reply=await h.turn("favorites plus my remaining allowance");
  assert.deepEqual(h.calls.map(x=>x.name),["listFavorites","getUsage"]);
  assert.match(reply,/7 remain/);assert.equal(h.prompts.length,1);
});
test("an explicit reference can recover targets from a previous user message when structured memory is missing",async()=>{
  const h=harness();await h.turn("find computer shops in isb");
  h.conversation.state={action:"scrape",pending:"scrapeKeyword"};
  h.mock.model=async()=>({intent:"scrape",contextMode:"refine",keyword:"computer shops",location:"Islamabad"});
  assert.match(await h.turn("told u above"),/How many computer shops in Islamabad/);
  assert.equal(h.proposals.size,0);
});
test("a plausible invented city and model-default quantity cannot create a proposal",async()=>{
  const h=harness();h.mock.model=async()=>({intent:"scrape",keyword:"dentists",location:"Paris",count:10});
  assert.match(await h.turn("discover dentists"),/Where should I look/);
  assert.equal(h.conversation.state.scrape.count,undefined);assert.equal(h.proposals.size,0);
});
