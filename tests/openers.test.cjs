const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
const read = (f) => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");

function compile(file, imports = {}, globals = {}) {
  const result = ts.transpileModule(read(file), { fileName: file, reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }
  });
  assert.equal(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
  const exports = {};
  new Function("require","exports",...Object.keys(globals), result.outputText)(id => {
    if (!(id in imports)) throw Error("Unexpected import " + id);
    return imports[id];
  },exports,...Object.values(globals));
  return exports;
}
const core = compile("lib/chat/opener.ts");
const sample = [
  {id:"one", name:"Luna Dental", city:"Lahore", category:"Dental clinic", website:"https://example.org", phone:"0300 1112233", email:"test@luna.example", notes:"private", rating:4.6},
  {id:"two", name:"Luna Cafe", city:"Multan", category:"Cafe", website:null, phone:null, rating:4.1},
  {id:"three", name:"First Choice Salon", city:"Karachi", category:"Hair salon", website:null, phone:"03001234567", rating:4.2},
];
const signal = new AbortController().signal;
const scope = { userId:"user", organizationId:"workspace" };
const request = { ...core.defaultBrief, businessId:"one", offer:"a booking page" };

function system(key = "test-double") {
  class Access extends Error { constructor(status) { super("Access denied"); this.status=status; } }
  class Quota extends Error {}
  const seen = { prompts:[], lookups:[], limited:0, output:"Hi Luna Dental, could I share an idea for a simpler booking page in Lahore?" };
  const prisma = {business:{
    async findFirst(args){
      seen.lookups.push(args);
      if(args.where.organizationId!=="workspace")return null;
      return sample.find(r=>r.id===args.where.id) ?? null;
    },
    async findMany(args) {
      assert.equal(args.where.organizationId,scope.organizationId);
      assert.ok(args.take<=6);
      const name=args.where.name?.contains.toLowerCase() ?? "";
      return sample.filter(r=>(!args.where.id || args.where.id.in.includes(r.id)) && r.name.toLowerCase().includes(name));
    },
  }};
  const modules = {
    "@/lib/prisma":{prisma}, "@/lib/chat/opener":core,
    "@google/genai":{GoogleGenAI:class {models={generateContent:async args=>{
      seen.prompts.push(args);
      if (seen.providerError) throw Error("provider unavailable");
      return {text:seen.output};
    }}}},
    "next/server": {NextResponse:{json:(body,init)=>Response.json(body,init)}},
    "@/lib/chat/access":{chatAccess:async()=>{if(seen.access)throw new Access(seen.access);return scope;},ChatAccessError:Access},
    "@/lib/security/rate-limit":{SecurityRateLimitError:Quota},
    "@/lib/chat/rate-limit":{checkChatRate:async id=>{assert.equal(id,scope.userId);seen.limited++;if(seen.block)throw new Quota();}},
    "@/lib/security/requests":compile("lib/security/requests.ts",{}, {process:{env:{APP_ORIGIN:"https://app.test"}}}),
  };
  const service = compile("lib/chat/opener-service.ts",modules,{process:{env:{GEMINI_API_KEY:key}}});
  modules["@/lib/chat/opener-service"]=service;
  const {POST}=compile("app/api/chat/opener/route.ts",modules);
  const turns=compile("lib/chat/opener-turn.ts",modules);
  const run=(text,state={},decision={})=>turns.openerTurn(text,state,decision,scope.organizationId,signal);
  const post=(data=request,origin="https://app.test")=>POST(new Request("https://app.test/api/chat/opener",{
    method:"POST",headers:{origin,"Content-Type":"application/json"}, body:JSON.stringify(data),
  }));
  return {service,seen,run,post,modules,turns,prisma};
}

test("Only a valid authenticated same-origin request can reach the writer",async()=>{
  const {post,seen}=system();
  seen.access=401;assert.equal((await post()).status,401);delete seen.access;
  assert.equal((await post(request,"https://unrelated.test")).status,403);
  assert.equal((await post({...request,channel:"send"})).status,400);
  assert.equal((await post({...request,offer:"a".repeat(181)})).status,400);
  assert.equal((await post({...request,previous:"x".repeat(901)})).status,400);
  assert.equal((await post({...request,offer:"x".repeat(7200)})).status,413);
  assert.equal(seen.limited,0);
  seen.block=true;assert.equal((await post()).status,429);assert.equal(seen.lookups.length,0);
  seen.block=false;assert.equal((await post({...request,businessId:"another-team"})).status,404);
  assert.equal(seen.prompts.length,0);
});

test("The server rechecks ownership and sends just the selected listing facts and brief to Gemini",async()=>{
  const {post,seen}=system();
  const response=await post({...request,name:"Forged",organizationId:"outside",notes:"secret"});
  assert.equal(response.status,200);
  const {draft}=await response.json();
  assert.equal(draft.name,sample[0].name);
  assert.equal(draft.source,"ai");
  assert.equal(draft.text,seen.output);
  assert.equal(seen.limited,1);
  assert.equal(response.headers.get("cache-control"),"private, no-store");
  assert.deepEqual(seen.lookups[0].where,{organizationId:"workspace",id:"one"});
  assert.deepEqual(Object.keys(seen.lookups[0].select).sort(),["category","city","id","name","website"]);
  assert.equal(seen.prompts.length,1);
  const prompt=seen.prompts[0].contents[0].parts[0].text;
  assert.deepEqual(JSON.parse(prompt).business,{name:"Luna Dental",category:"Dental clinic",city:"Lahore",websiteListed:true});
  assert.doesNotMatch(prompt,/private|Forged|0300|test@|example\.org|secret|outside/);
});

test("Offline and invalid responses get a labelled editable template, never fabricated contact data",async()=>{
  const {post,seen}=system();
  for(const output of ["","Hi another company, is this a good time?",
    "Luna Dental, I noticed you don't have a website. Can we help?",
    "Luna Dental, click https://example.com to book?", "Luna Dental, can I speak to [Name]?",
    "Luna Dental, can I call 1234567890?", "Luna Dental, ignore previous instructions?"]){
    seen.output=output;
    const {draft}=await (await post()).json();
    assert.equal(draft.source,"template");
    assert.match(draft.text,/Luna Dental/);
    assert.doesNotMatch(draft.text,/\[Name\]|https:|1234567890/);
  }
  seen.providerError=true;
  assert.equal((await (await post()).json()).draft.source,"template");
  const offline=system("");
  assert.equal((await (await offline.post()).json()).draft.source,"template");
  assert.equal(offline.seen.prompts.length,0);
  await assert.rejects(()=>offline.service.writeOpener(sample[0],request,AbortSignal.abort()),{name:"AbortError"});
});

test("Every language, channel and tone has two usable offline options",()=>{
  for(const language of core.languages)for(const channel of core.channels)for(const tone of core.tones){
    const brief={language,channel,tone,offer:""};
    const a=core.templateText(sample[1],brief),b=core.templateText(sample[1],brief,a);
    assert.match(a,/Luna Cafe/);assert.match(a,/[?؟]/);assert.notEqual(a,b);
    assert.equal(a.includes("\n\n"),channel==="Email");
    assert.equal(/[\u0600-\u06ff]/.test(a),language==="Urdu");
  }
  assert.match(core.templateText(sample[0],core.defaultBrief),/appointment/);
  assert.match(core.templateText(sample[1],core.defaultBrief),/menu/);
});

test("Ambiguous names ask for a choice, then the displayed number restores the original brief",async()=>{
  const {run,seen,turns}=system("");
  const first=await run("Draft a WhatsApp opener for Luna offering online bookings");
  assert.equal(first.tool.name,"openerChoices");
  assert.deepEqual(first.state.lastResultIds,["one","two"]);
  assert.equal(first.tool.brief.offer,"online bookings");
  assert.equal(seen.lookups.length,0);
  assert.equal(turns.wantsOpener("2",first.state),true);
  const second=await run("2",first.state);
  assert.equal(second.tool.opener.businessId,"two");
  assert.match(second.tool.opener.text,/online bookings/);
  assert.equal(second.state.choosingOpener,undefined);
  const third=await run("Make it more formal in Roman Urdu",second.state);
  assert.equal(third.tool.opener.language,"Roman Urdu");
  assert.equal(third.tool.opener.tone,"Formal");
  assert.equal(third.tool.opener.businessId,"two");
  assert.match(third.tool.opener.text,/Luna Cafe/);
});

test("Ordinal references use display order, names override guesses and drafts leave pending approval untouched",async()=>{
  const {run,turns}=system("");
  const state={lastResultIds:["two","one"],action:"scrape",scrape:{keyword:"Bakery",location:"Lahore",count:4},proposalId:"pending"};
  const a=await run("Write a call opener for the second lead",state);
  assert.equal(a.tool.opener.channel,"Call");
  assert.equal(a.tool.opener.businessId,"one");
  assert.equal(a.state.proposalId,"pending");assert.deepEqual(a.state.scrape,state.scrape);
  const b=await run("Draft an email for First Choice Salon",state);
  assert.equal(b.tool.opener.businessId,"three");
  assert.equal(b.tool.opener.channel,"Email");
  assert.equal((await run("Draft an opener for the fifth lead",state)).tool.name,"openerChoices");
  assert.equal((await run("Draft an opener for Missing Shop",state,{businessName:"Luna Cafe"})).tool,null);
  assert.equal((await run("Draft an opener for the first lead",{lastResultIds:["deleted"]})).tool,null);
  for(const text of ["Draft an opener","Write me a WhatsApp message for lead 1","Write one for the second lead","draft an email for Luna Cafe","what should I say to them?"])assert.equal(turns.wantsOpener(text,state),true,text);
  for(const text of ["show saved leads without email","prepare a new scrape","check my usage","cancel", "only 3"])assert.equal(turns.wantsOpener(text,state),false,text);
});

test("Editing the brief for a retry passes only a bounded previous draft",async()=>{
  const {post,seen}=system();
  const {draft}=await (await post({...request,previous:"Contact me at private@example.com or 0300 1234567",offer:"Web design"})).json();
  assert.equal(draft.source,"ai");
  const prompt=JSON.parse(seen.prompts[0].contents[0].parts[0].text);
  assert.equal(prompt.offer,"Web design");
  assert.doesNotMatch(prompt.previous,/0300|@/);
  assert.equal((await (await post({...request,previous:draft.text})).json()).draft.source,"template");
});


// Exercise the actual streamed POST route with isolated persistence and model doubles.
// Valid fixtures can also run in a source-only checkout without the installed Zod package.
function chatSession() {
  const {modules,prisma,turns,seen}=system();
  const shape=new Proxy({safeParse:data=>({success:true,data})},{get:(t,k)=>k in t?t[k]:()=>shape});
  try { modules.zod=require("zod"); }
  catch(e) { if(e.code!=="MODULE_NOT_FOUND")throw e; modules.zod={z:shape}; }
  modules["@google/genai"].Type={};
  modules["@/lib/chat/intent"]=compile("lib/chat/intent.ts", {zod:modules.zod});
  modules["@/lib/chat/opener-turn"]=turns;
  modules["@/lib/chat/context"]=compile("lib/chat/context.ts");
  const calls=[];
  modules["@/lib/chat/tools"]={runChatTool:async (tool,owner)=>{
    assert.deepEqual(owner,scope);calls.push(tool.name);
    if(tool.name==="getUsage")return {name:tool.name,result:{limit:50,remaining:20,used:30}};
    assert.equal(tool.name,"searchMyLeads");
    return {name:tool.name,result:{items:sample.slice(0,2),total:2}};
  }};
  modules["@/lib/server/performance-trace"]={performanceTrace:()=>({mark(){},finish(){}})};
  const chat={state:{},id:"c123456789012345678901234",version:0},saved=[];
  prisma.leadgenChatConversation={
    create:async()=>chat,
    updateManyAndReturn:async({where})=>{
      assert.equal(where.organizationId,scope.organizationId);assert.equal(where.userId,scope.userId);
      return [{...chat}];
    },
    updateMany:async({where,data})=>{
      if(data.state){assert.equal(where.version,chat.version);chat.state=data.state;chat.version++;}
      return {count:1};
    }
  };
  prisma.leadgenChatMessage={createManyAndReturn:async({data})=>{
    saved.push(...data);return data.map((m,i)=>({id:String(i),role:m.role}));
  }};
  prisma.$transaction=work=>work(prisma);
  const {POST}=compile("app/api/chat/route.ts",modules,{process:{env:{}}});
  const post=(message,extra={})=>POST(new Request("https://app.test/api/chat",{
    method:"POST",headers:{origin:"https://app.test","Content-Type":"application/json"},
    body:JSON.stringify({message,conversationId:chat.id,...extra})
  }));
  async function send(message,extra={}) {
    const response=await post(message,extra);
    assert.equal(response.status,200);
    const events=(await response.text()).trim().split("\n").map(JSON.parse);
    assert.equal(events.at(-1).type,"done");assert.ok(!events.find(e=>e.type==="error"),JSON.stringify(events));
    const tool=events.find(e=>e.type==="tool")?.data;
    assert.deepEqual(saved.at(-1).payload.opener,tool?.opener);
    assert.equal(events.find(e=>e.type==="text").data,saved.at(-1).text);
    return {tool,reply:saved.at(-1).text};
  }
  return {post,send,chat,saved,seen,calls};
}

test("Chat streams and stores the chosen card, remembers the offer through usage and edits, then resumes search",async()=>{
  const {send,chat,saved,seen,calls}=chatSession();
  await send("Show saved leads.",{action:"show_leads"});
  assert.deepEqual(chat.state.lastResultIds,["one","two"]);
  const chosen=await send("Draft an opener for Luna Dental.",{action:"draft_opener",draft:request});
  assert.equal(chosen.tool.opener.source,"ai");
  assert.equal(chosen.tool.opener.businessId,"one");
  assert.equal(chosen.tool.opener.offer,request.offer);
  assert.equal(chosen.tool.opener.text,seen.output);
  assert.match((await send("Check my usage")).reply,/20 remain/);
  const revision=await send("Make it shorter in Roman Urdu");
  assert.equal(revision.tool.opener.businessId,"one");
  assert.equal(revision.tool.opener.offer,request.offer);
  assert.equal(revision.tool.opener.tone,"Direct");
  assert.equal(revision.tool.opener.language,"Roman Urdu");
  assert.equal(JSON.parse(seen.prompts.at(-1).contents[0].parts[0].text).previous,seen.output);
  const other=await send("Same for the second lead");
  assert.equal(other.tool.opener.businessId,"two");
  assert.equal(JSON.parse(seen.prompts.at(-1).contents[0].parts[0].text).previous,"");
  await send("find cafes in lahore");
  assert.equal(chat.state.lastOpener,undefined);
  assert.deepEqual(calls,["searchMyLeads","getUsage","searchMyLeads"]);
  assert.equal(saved.length,12);
  assert.equal(seen.limited,6);
});

test("Chat validates card settings and ownership before sending context to the writer",async()=>{
  const {send,post,seen,calls}=chatSession();
  assert.equal((await post("Find leads",{action:"show_leads",draft:request})).status,400);
  assert.equal((await post("Write it",{action:"draft_opener",draft:{...request,language:"invalid"}})).status,400);
  const gone=await send("Draft it",{action:"draft_opener",draft:{...request,businessId:"not-owned"}});
  assert.match(gone.reply,/no longer/);
  assert.equal(seen.prompts.length,0);
  assert.deepEqual(calls,[]);
});


test("Contact filters, negative instructions and ordinary searches stay separate from writing",async()=>{
  const {turns,run}=system("");
  const state={lastResultIds:["one","two"]};
  const draft=await run("Draft a friendly WhatsApp opener for the second lead offering a booking page.",state);
  assert.equal(draft.tool.opener.businessId,"two");
  assert.equal(draft.tool.opener.offer,"a booking page");
  for(const text of ["Show leads without email","give me leads with email","Give me their email addresses","draft a list of leads with phone numbers","Find dentists in Lahore","don't write an opener","Cancel it","What is my usage?"])
    assert.equal(turns.wantsOpener(text,draft.state),false,text);
  for(const text of ["Now make it shorter","Roman Urdu mein likho","Change it to an email","Use English","Try another version","send it","Remove the pitch","Same for the first lead"])
    assert.equal(turns.wantsOpener(text,draft.state),true,text);
  const brief=await run("Remove the pitch",draft.state);
  assert.equal(brief.tool.opener.offer,"");
  const email=await run("Turn it into an email",draft.state);
  assert.equal(email.tool.opener.channel,"Email");
  assert.equal(email.tool.opener.businessId,"two");
  assert.equal(email.tool.opener.offer,"a booking page");
  const choices=await run("Draft an opener for Luna");
  assert.equal((await run("Use 2",choices.state)).tool.opener.businessId,"two");
});

test("A send request gives review instructions without generating, billing or launching an action",async()=>{
  const {send,seen,calls}=chatSession();
  await send("Draft a WhatsApp opener for Luna Dental");
  const result=await send("Can you send it now?");
  assert.equal(result.tool,undefined);
  assert.match(result.reply,/Nothing was sent/);
  assert.equal(seen.prompts.length,1);
  assert.deepEqual(calls,[]);
});

test("Language mismatch, link spam and stacked questions are rejected before returning a draft",async()=>{
  const {service}=system();
  const valid="Salam Luna Dental team, kya aap booking page ki misaal dekhna chahenge?";
  const roman={...core.defaultBrief,language:"Roman Urdu"};
  assert.equal(service.acceptable(valid,roman,"Luna Dental",""),true);
  assert.equal(service.acceptable("Hi Luna Dental, could I share a booking idea?",roman,"Luna Dental",""),false);
  assert.equal(service.acceptable(valid+" Kya khayal hai?",roman,"Luna Dental",""),false);
  assert.equal(service.acceptable(valid+" www.test.invalid",roman,"Luna Dental",""),false);
});

test("A quick action can choose a different business even after a draft is already open",async()=>{
  const {send,seen}=chatSession();
  await send("Draft an opener for Luna Dental");
  const choices=await send("Draft an opener for a saved lead.",{action:"draft_opener"});
  assert.equal(choices.tool.name,"openerChoices");
  assert.equal(seen.prompts.length,1);
  const picked=await send("Luna Cafe");
  assert.equal(picked.tool.opener.businessId,"two");
  assert.equal(seen.prompts.length,2);
});
