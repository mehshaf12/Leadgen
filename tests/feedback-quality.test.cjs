const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const D = 'app/dashboard/components/';
const quiet = { log() {}, warn() {}, error() {} };
function load(file, modules = {}, globals = {}) {
  const exports = {};
  const result = ts.transpileModule(read(file), { fileName: file, reportDiagnostics: true, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  assert.equal(result.diagnostics.filter(x => x.category === ts.DiagnosticCategory.Error).length, 0, file);
  vm.runInNewContext(result.outputText, { exports, require(id) { if (!(id in modules)) throw new Error(`Unexpected import ${id}`); return modules[id]; }, console: quiet, AbortController, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval, ...globals }, {filename:file});
  return exports;
}
const plain = value => JSON.parse(JSON.stringify(value));
const tick = () => new Promise(resolve => setImmediate(resolve));
const equalDeps = (a,b) => a && b && a.length === b.length && a.every((v,i)=>Object.is(v,b[i]));
// Small hook harness for executing the actual component handlers and hook state transitions.
// It does not model browser layout or React's complete scheduling semantics.
function harness() {
  let index = 0, pending = [];
  const slots = [];
  const react = {
    useState(initial) { const i=index++; if (!slots[i]) slots[i]={value:typeof initial==='function'?initial():initial}; return [slots[i].value, value=>{slots[i].value=typeof value==='function'?value(slots[i].value):value;}]; },
    useRef(initial) { const i=index++; return slots[i]??=( {current:initial} ); },
    useMemo(fn,deps) {const i=index++; if(!equalDeps(slots[i]?.deps,deps)) slots[i]={deps,value:fn()}; return slots[i].value;},
    useCallback(fn,deps) {return react.useMemo(()=>fn,deps);},
    useEffect(fn,deps) { const i=index++; if(!equalDeps(slots[i]?.deps,deps)) {const prev=slots[i]; slots[i]={deps}; pending.push(()=>{prev?.cleanup?.();slots[i].cleanup=fn();});} },
  };
  return {react, render(fn) {index=0;pending=[];const tree=fn();for(const run of pending) run();return tree;}, cleanup(){for(const slot of slots) slot?.cleanup?.();}};
}
const jsx = (type,props) => ({type,props:props??{}});
const runtime = {jsx,jsxs:jsx,Fragment:'Fragment'};
const proxyNames = new Proxy({}, {get:(_,key)=>String(key)});
const motion = new Proxy({}, {get:(_,key)=>`motion.${String(key)}`});
function componentModules(h, extras={}) {
  return {'@/components/city-options':{CityOptions:'CityOptions'},react:h.react,'react/jsx-runtime':runtime,'framer-motion':{motion,AnimatePresence:'AnimatePresence',useReducedMotion:()=>true},'lucide-react':proxyNames,'@/components/ui/button':{Button:'Button'},'@/components/ui/input':{Input:'Input'},'@/components/ui/label':{Label:'Label'},'@/components/ui/progress-ring':{ProgressRing:'ProgressRing'},...extras};
}
function nodes(tree,predicate,result=[]) {
  if(Array.isArray(tree)) {for(const child of tree)nodes(child,predicate,result);}
  else if(tree && typeof tree==='object'){if(predicate(tree))result.push(tree);nodes(tree.props?.children,predicate,result);}
  return result;
}
const find = (tree,predicate) => {const n=nodes(tree,predicate)[0];assert.ok(n,'expected node');return n;};
function textOf(tree){if(Array.isArray(tree))return tree.map(textOf).join(' ');if(tree && typeof tree==='object')return textOf(tree.props?.children);return typeof tree==='string'||typeof tree==='number'?String(tree):'';}
const submitEvent={preventDefault(){}};
const response=(body,status=200)=>({ok:status>=200&&status<300,status,json:async()=>body});

test('manual validation matches 120-character limits and preserves Unicode',()=>{
  const {manualSearchError}=load('lib/search-client.ts');
  for(const [a,b] of [['',''],['Austin','  '],['  ','dentists'],['x'.repeat(121),'dentists']]) assert.ok(manualSearchError(a,b));
  assert.equal(manualSearchError('São Paulo','clínicas dentárias'),null);
  assert.equal(manualSearchError('x'.repeat(120),'dentists'),null);
});
test('client request timeout aborts the body read and never resubmits a POST',async()=>{
  let calls=0;
  const {searchJson}=load('lib/search-client.ts',{}, {fetch:async (_url,init)=>{calls++;return {ok:true,status:200,json:()=>new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}))};}});
  await assert.rejects(searchJson('/api/scrape',{method:'POST'},10),/aborted/);assert.equal(calls,1);
});
test('failed non-JSON HTTP response remains distinguishable from successful response',async()=>{
  const {searchJson}=load('lib/search-client.ts',{}, {fetch:async()=>({ok:false,status:503,json:async()=>{throw Error('bad JSON');}})});
  const result=await searchJson('/api/scrape',{},50);assert.equal(result.response.status,503);assert.equal(result.body,null);
});
test('manual pagination loads 20 then 10 without IntersectionObserver, losing no records or issuing duplicate requests',async()=>{
  const h=harness(), calls=[];
  const leads=Array.from({length:30},(_,i)=>({id:String(i)}));
  const {useBusinesses}=load('lib/hooks/use-businesses.ts',{react:h.react},{fetch:async url=>{calls.push(url);return response(url.includes('cursor=')?{items:leads.slice(20),nextCursor:null}:{items:leads.slice(0,20),nextCursor:'19'});}});
  const render=()=>h.render(()=>useBusinesses(0));
  assert.equal(render().isInitialLoad,true);await tick();let state=render();assert.equal(state.data.length,20);assert.equal(state.hasMore,true);
  state.sentinelRef({});state=render();state.loadMore();state.loadMore();await tick();state=render();assert.deepEqual(plain(state.data),leads);assert.equal(state.hasMore,false);assert.equal(calls.length,2);h.cleanup();
});
test('failed next page leaves existing leads visible and retries the same cursor',async()=>{
  const h=harness();let calls=0;const first=Array.from({length:20},(_,i)=>({id:String(i)}));
  const {useBusinesses}=load('lib/hooks/use-businesses.ts',{react:h.react},{fetch:async()=>{calls++;return calls===1?response({items:first,nextCursor:'19'}):calls===2?response({},503):response({items:[{id:'20'}],nextCursor:null});}});
  const render=()=>h.render(()=>useBusinesses(0));render();await tick();render().loadMore();await tick();let s=render();assert.equal(s.data.length,20);assert.ok(s.error);s.loadMore();await tick();s=render();assert.equal(s.data.length,21);assert.equal(s.error,null);assert.equal(calls,3);h.cleanup();
});
test('both normal leads views expose a real Load more button and correct total',()=>{
  const h=harness();let loaded=0;const data=Array.from({length:20},(_,i)=>({id:String(i),category:'Dentist',city:'Austin'}));
  const {LeadsView}=load(D+'leads-view.tsx',componentModules(h,{'@/lib/hooks/use-businesses':{useBusinesses:()=>({data,isLoading:false,isInitialLoad:false,error:null,hasMore:true,sentinelRef:()=>{},loadMore:()=>loaded++})},'@/lib/utils':{buildBusinessQuery:()=>''},'./business-table':{BusinessTable:'BusinessTable'},'./business-grid':{BusinessGrid:'BusinessGrid'}}));
  const noop=()=>{}, props={filters:{minRating:0,niches:[],city:'',hasWebsite:false,hasEmail:false},totalLeads:30,refreshToken:0,onFiltersChange:noop,onRowClick:noop,onCategoriesChange:noop,onLocationsChange:noop,onFilteredBusinessesChange:noop,onOpenFilters:noop,activeFilterCount:0};
  const render=()=>h.render(()=>LeadsView(props));let tree=render();assert.match(textOf(tree),/Showing 20 of 30 leads/);find(tree,n=>n.type==='Button'&&textOf(n).includes('Load more leads')).props.onClick();assert.equal(loaded,1);find(tree,n=>n.props?.['aria-label']==='Table view').props.onClick();tree=render();assert.ok(nodes(tree,n=>n.type==='BusinessTable').length);find(tree,n=>n.type==='Button'&&textOf(n).includes('Load more leads')).props.onClick();assert.equal(loaded,2);
});
test('phone links are safe, visible, and retain original display text',()=>{
  const {dialablePhone}=load('lib/lead-presentation.ts');
  assert.equal(dialablePhone('+1 (512) 555-0101'),'tel:+15125550101');assert.equal(dialablePhone('0300 1234567'),'tel:03001234567');
  for(const value of [null,'','javascript:alert(1)','123;ext=9','*123#','1234567890123456','123'])assert.equal(dialablePhone(value),null);
  const {LeadPhone}=load(D+'lead-phone.tsx',{'react/jsx-runtime':runtime,'lucide-react':proxyNames,'@/lib/lead-presentation':{dialablePhone}});
  let tree=LeadPhone({phone:'+1 (512) 555-0101'});const anchor=find(tree,n=>n.type==='a');assert.equal(anchor.props.href,'tel:+15125550101');assert.match(textOf(tree),/\+1 \(512\) 555-0101/);let stopped=0;anchor.props.onClick({stopPropagation(){stopped++;}});assert.equal(stopped,1);
  assert.equal(nodes(LeadPhone({phone:'0300 1234567',interactive:false}),n=>n.type==='a').length,0);assert.match(textOf(LeadPhone({phone:null})),/Phone number not listed/);
});
test('table shows Phone and only shows Email when at least one displayed lead has email',()=>{
  const h=harness();let columns;
  const {BusinessTable}=load(D+'business-table.tsx',{react:h.react,'react/jsx-runtime':runtime,'lucide-react':proxyNames,'@tanstack/react-table':{useReactTable:opts=>{columns=opts.columns;return{getHeaderGroups:()=>[],getRowModel:()=>({rows:[]})};},getCoreRowModel:()=>null,flexRender:()=>null},'@/components/ui/table':proxyNames,'@/components/ui/badge':proxyNames,'@/components/ui/skeleton':proxyNames,'@/components/ui/favorite-button':proxyNames,'@/components/ui/checkbox':proxyNames,'./lead-phone':{LeadPhone:'LeadPhone'},'./lead-website':{LeadWebsite:'LeadWebsite'}});
  const props={isLoading:false,isInitialLoad:false,error:null,onRowClick(){},sentinelRef(){}};
  h.render(()=>BusinessTable({...props,data:[{id:'1',email:' '},{id:'2',email:null}]}));assert.ok(columns.some(c=>c.accessorKey==='phone'));assert.ok(!columns.some(c=>c.accessorKey==='email'));
  h.render(()=>BusinessTable({...props,data:[{id:'1',email:'a@example.com'}]}));assert.ok(columns.some(c=>c.accessorKey==='email'));assert.match(read(D+'business-grid.tsx'),/<LeadPhone phone=\{business.phone\}/);
});
function manualFixture(searchJson) {
  const h=harness(), timers=[];let completed=0;
  const {manualSearchError}=load('lib/search-client.ts');
  const {NewScrapeForm}=load(D+'new-scrape-form.tsx',componentModules(h,{"@/components/site-analytics":{AnalyticsChoice:()=>null,record:()=>{}},'@/lib/search-client':{manualSearchError,searchJson}}),{setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},setInterval:()=>1,clearInterval(){}});
  const props={onComplete:()=>completed++};const render=()=>h.render(()=>NewScrapeForm(props));
  function fill(){let tree=render();find(tree,n=>n.props?.id==='location').props.onChange({target:{value:' Austin '}});find(tree,n=>n.props?.id==='keyword').props.onChange({target:{value:'Dentists'}});return render();}
  return {h,render,fill,timers,get completed(){return completed;}};
}
test('empty manual fields disable submission, show a hint, and never call the scrape API',()=>{
  let calls=0;const f=manualFixture(async()=>{calls++;throw Error('unexpected');});let tree=f.render();assert.equal(find(tree,n=>n.type==='Button'&&n.props.type==='submit').props.disabled,true);assert.match(textOf(tree),/Enter a location and business type/);
  tree.props.onSubmit(submitEvent);tree=f.render();assert.equal(calls,0);assert.match(textOf(find(tree,n=>n.props?.role==='alert')),/Enter a location/);f.h.cleanup();
});
test('valid manual search starts once, retries only status checks, then completes',async()=>{
  const calls=[];let gets=0;const f=manualFixture(async(url,init)=>{calls.push({url,init});if(init.method==='POST')return {response:{ok:true,status:202},body:{jobId:'job'}};gets++;if(gets===1)throw Error('network');return {response:{ok:true,status:200},body:{status:'COMPLETED',resultCount:10}};});
  let tree=f.fill();assert.equal(find(tree,n=>n.type==='Button'&&n.props.type==='submit').props.disabled,false);tree.props.onSubmit(submitEvent);tree.props.onSubmit(submitEvent);await tick();tree=f.render();assert.equal(calls.filter(x=>x.init.method==='POST').length,1);assert.deepEqual(JSON.parse(calls[0].init.body),{location:'Austin',keyword:'Dentists',manual:true});assert.equal(find(tree,n=>n.type==='Button'&&n.props.type==='submit').props.disabled,true);f.timers.shift()();await tick();tree=f.render();assert.equal(f.completed,1);assert.match(textOf(tree),/Found\s+10\s+new leads/);assert.equal(calls.filter(x=>x.init.method==='POST').length,1);f.h.cleanup();
});
test('timed-out or uncertain manual POST displays recovery guidance without another paid request',async()=>{
  let calls=0;const f=manualFixture(async()=>{calls++;throw Error('timeout');});let tree=f.fill();tree.props.onSubmit(submitEvent);await tick();tree=f.render();assert.equal(calls,1);assert.match(textOf(find(tree,n=>n.props?.role==='alert')),/Check Recent activity/);assert.equal(find(tree,n=>n.type==='Button'&&n.props.type==='submit').props.disabled,false);f.h.cleanup();
});
test('AI client refuses partial responses and preserves real service error messages',async()=>{
  const h=harness();let parsed=0, calls=0;const replies=[{response:{ok:true},body:{location:'',keyword:'dentists'}},{response:{ok:false},body:{error:'AI search is temporarily unavailable.'}},{response:{ok:true},body:{location:'Austin',keyword:'dentists'}}];
  const {AiSearchBar}=load(D+'ai-search-bar.tsx',componentModules(h,{'@/lib/search-client':{...load('lib/search-client.ts'),searchJson:async()=>replies[calls++]}}));const props={onParsed:()=>parsed++};const render=()=>h.render(()=>AiSearchBar(props));let tree=render();find(tree,n=>n.type==='Input').props.onChange({target:{value:'dentists'}});tree=render();await find(tree,n=>n.type==='form').props.onSubmit(submitEvent);tree=render();assert.equal(parsed,0);assert.match(textOf(tree),/Which city or area/);await find(tree,n=>n.type==='form').props.onSubmit(submitEvent);tree=render();assert.match(textOf(tree),/temporarily unavailable/);assert.equal(parsed,0);await find(tree,n=>n.type==='form').props.onSubmit(submitEvent);assert.equal(parsed,1);h.cleanup();
});
function aiRoute(model, remaining=20) {
  const stats={calls:0,rates:[]};class ChatAccessError extends Error{};class RequestSecurityError extends Error{};class SecurityRateLimitError extends Error{};
  const chain={string(){return chain},trim(){return chain},min(){return chain},max(){return chain},object(){return {safeParse:body=>({success:true,data:{query:body.query.trim()}})}}};
  const {POST}=load('app/api/ai/parse-query/route.ts',{'next/server':{NextResponse:{json:(body,opt)=>({body,status:opt?.status??200})}},'@google/genai':{Type:{OBJECT:'OBJECT',STRING:'STRING'},GoogleGenAI:class{models={generateContent:async args=>{stats.calls++;return model(args);}}}},zod:{z:chain},'@/lib/chat/access':{chatAccess:async()=>({userId:'u',organizationId:'o'}),ChatAccessError},'@/lib/security/requests':{readLimitedJson:async req=>req,RequestSecurityError},'@/lib/security/rate-limit':{enforceSecurityRateLimit:async(...args)=>stats.rates.push(args),SecurityRateLimitError},'@/lib/usage':{getLeadUsage:async()=>({remaining,reached:remaining===0,limit:50,used:50-remaining})},'@/lib/search-client':load('lib/search-client.ts'),'@/lib/server/performance-trace':{performanceTrace:()=>({mark(){},measure:async(_name,fn)=>fn(),finish(){}})}},{process:{env:{GEMINI_API_KEY:'mock-only'}}});
  return {POST,stats};
}
test('AI route distinguishes gibberish, partial intent, malformed output and valid searches',async()=>{
  for(const [answer,expected,status] of [[{location:null,keyword:null},'NOTHING_FOUND',422],[{location:null,keyword:'dentists'},'MISSING_LOCATION',422],[{location:'Austin',keyword:null},'MISSING_KEYWORD',422],[{},'AI_UNREADABLE',502],[{location:'Austin',keyword:'dentists'},undefined,200]]){
    const f=aiRoute(async()=>({text:JSON.stringify(answer)}));const res=await f.POST({query:'example query'});assert.equal(res.status,status);assert.equal(res.body.code,expected);assert.equal(f.stats.calls,1);assert.deepEqual(plain(f.stats.rates),[['gemini-parse','o',10,60000],['gemini-user-day','u',60,86400000],['gemini-global-day','global',200,86400000]]);if(status===200)assert.equal(res.body.keyword,'dentists');
  }
});
test('AI rejects symbol-only input before spending quota; genuine Gemini outage remains 503',async()=>{
  const f=aiRoute(async()=>{throw Object.assign(Error('unavailable'),{status:503});});let res=await f.POST({query:'??? 123'});assert.equal(res.body.code,'NOTHING_FOUND');assert.equal(f.stats.calls,0);assert.equal(f.stats.rates.length,0);res=await f.POST({query:'dentists in Austin'});assert.equal(res.status,503);assert.equal(res.body.code,'AI_UNAVAILABLE');assert.equal(f.stats.calls,1);
});
test('AI quota exhausted never calls Gemini',async()=>{const f=aiRoute(async()=>{throw Error('unexpected');},0);const res=await f.POST({query:'dentists in Austin'});assert.equal(res.status,403);assert.equal(res.body.code,'LEAD_LIMIT_REACHED');assert.equal(f.stats.calls,0);});
test('allowance is always displayed from the authenticated endpoint, and refreshes on quota events',async()=>{
  const h=harness(),listeners=new Map();let remaining=50,limit=50,calls=0;
  const target={addEventListener:(n,fn)=>listeners.set(n,fn),removeEventListener:n=>listeners.delete(n)};
  const {ScrapeConsole}=load(D+'scrape-console.tsx',componentModules(h,{'next/link':{default:'Link'},'./ai-search-bar':{AiSearchBar:'AI'},'./new-scrape-form':{NewScrapeForm:'Manual'},'./recent-activity':{RecentActivity:'Recent'},'@/lib/search-client':{searchJson:async url=>{assert.equal(url,'/api/usage');calls++;return {response:{ok:true},body:{remaining,limit,used:limit-remaining,reached:remaining===0}};}}}),{window:{...target,location:{search:'',pathname:'/dashboard',hash:''}},document:{...target,visibilityState:'visible'},sessionStorage:{getItem:()=>null,removeItem(){}},URLSearchParams});
  const props={onComplete(){},onActivityChange(){},refreshToken:0,recentJobs:[]};const render=()=>h.render(()=>ScrapeConsole(props));render();await tick();let tree=render();assert.match(textOf(tree),/0\s*\/\s*50.*50\s+leads left/);assert.doesNotMatch(textOf(tree),/Working on your search/);remaining=20;listeners.get('leadgen:usage-changed')();render();await tick();tree=render();assert.match(textOf(tree),/30\s*\/\s*50.*20\s+leads left/);assert.equal(calls,2);limit=80;remaining=50;listeners.get("focus")();render();await tick();tree=render();assert.match(textOf(tree),/30\s*\/\s*80.*50\s+leads left/);assert.equal(find(tree,n=>n.props?.["aria-label"]==="Leads usage (includes reserved leads)").props["aria-valuenow"],38);limit=0;remaining=0;listeners.get("focus")();render();await tick();tree=render();assert.equal(find(tree,n=>n.props?.["aria-label"]==="Leads usage (includes reserved leads)").props["aria-valuenow"],100);h.cleanup();
});

test('malformed business search is blocked but international names and address punctuation are accepted',()=>{
  const {manualSearchError,searchTextError}=load('lib/search-client.ts');
  for(const bad of ['d??...,>>','123456','<b>shops</b>','🚀 shops','shops\u0000','shop...','@shops','a\nb']) assert.ok(manualSearchError('Islamabad',bad),bad);
  for(const [city,niche] of [['I-8, Islamabad','coffee shops'],['São Paulo','clínicas dentárias'],['St. John’s','R&D services'],['北京','餐厅'],['Gulberg 3','mobile shops'],['اسلام آباد','ریستوران']]) assert.equal(manualSearchError(city,niche),null,`${city} ${niche}`);
  assert.ok(searchTextError('d??...,>> in Islamabad'));
});
test('invalid AI raw input does not reach Gemini and malformed extracted fields cannot initiate a scrape',async()=>{
  const f=aiRoute(async()=>({text:JSON.stringify({location:'Islamabad',keyword:'d??'})}));
  let res=await f.POST({query:'d??...,>> in Islamabad'});assert.equal(res.status,422);assert.equal(res.body.code,'INVALID_QUERY');assert.equal(f.stats.calls,0);assert.equal(f.stats.rates.length,0);
  res=await f.POST({query:'restaurants in Islamabad'});assert.equal(res.status,422);assert.equal(res.body.code,'INVALID_QUERY');assert.equal(f.stats.calls,1);
});
test('invalid manual query is blocked on submit even if the handler is invoked directly',async()=>{
  let calls=0;const f=manualFixture(async()=>{calls++;throw Error('unexpected');});let tree=f.fill();find(tree,n=>n.props?.id==='keyword').props.onChange({target:{value:'d??'}});tree=f.render();assert.equal(find(tree,n=>n.type==='Button'&&n.props.type==='submit').props.disabled,true);tree.props.onSubmit(submitEvent);await tick();assert.equal(calls,0);tree=f.render();assert.match(textOf(find(tree,n=>n.props?.role==='alert')),/unsupported symbols/);f.h.cleanup();
});

test('AI input rejects unsupported symbols on the client without contacting the parser',async()=>{
  const h=harness();let calls=0;const {AiSearchBar}=load(D+'ai-search-bar.tsx',componentModules(h,{'@/lib/search-client':{...load('lib/search-client.ts'),searchJson:async()=>{calls++;throw Error('unexpected')}}}));
  const props={onParsed(){throw Error('unexpected')}};const render=()=>h.render(()=>AiSearchBar(props));let tree=render();find(tree,n=>n.type==='Input').props.onChange({target:{value:'d??...,>> in Islamabad'}});tree=render();assert.equal(find(tree,n=>n.type==='Button'&&n.props.type==='submit').props.disabled,true);assert.match(textOf(tree),/unsupported symbols/);await find(tree,n=>n.type==='form').props.onSubmit(submitEvent);assert.equal(calls,0);h.cleanup();
});

function websiteFixture() {
  const {safeExternalUrl}=load('lib/security/urls.ts',{}, {URL});
  const {LeadWebsite}=load(D+'lead-website.tsx',{'react/jsx-runtime':runtime,'lucide-react':proxyNames,'@/lib/security/urls':{safeExternalUrl}}, {URL});
  return {LeadWebsite,safeExternalUrl};
}
test('website availability displays explicit text and the true domain with a safe external link',()=>{
  const {LeadWebsite}=websiteFixture();
  for(const website of [null,'','  ']){const tree=LeadWebsite({website});assert.match(textOf(tree),/Website not listed/);assert.equal(nodes(tree,n=>n.type==='a').length,0);}
  const tree=LeadWebsite({website:'https://example.com/contact?q=lead'});const link=find(tree,n=>n.type==='a');
  assert.match(textOf(tree),/example\.com/);assert.equal(link.props.href,'https://example.com/contact?q=lead');assert.equal(link.props.target,'_blank');assert.match(link.props.rel,/noopener/);assert.match(link.props.rel,/noreferrer/);
  let stopped=0;link.props.onClick({stopPropagation(){stopped++;}});link.props.onKeyDown({stopPropagation(){stopped++;}});assert.equal(stopped,2);
});
test('unsafe and malformed website links are never clickable or represented as confirmed absent',()=>{
  const {LeadWebsite}=websiteFixture();
  for(const website of ['javascript:alert(1)','data:text/html,evil','https://user:password@example.com','https://example.com\n@evil.test','not a URL']){
    const tree=LeadWebsite({website});assert.match(textOf(tree),/Website link unavailable/);assert.equal(nodes(tree,n=>n.type==='a').length,0);
  }
});
test('selection mode preserves website visibility without navigation or copy side effects',()=>{
  const {LeadWebsite}=websiteFixture();const tree=LeadWebsite({website:'https://example.com',interactive:false});assert.match(textOf(tree),/example\.com/);assert.equal(nodes(tree,n=>n.type==='a').length,0);
  assert.match(read(D+'business-grid.tsx'),/<LeadWebsite website=\{business.website\} interactive=\{!selectionMode\}/);
  assert.match(read(D+'business-table.tsx'),/<LeadWebsite website=\{row.original.website\} interactive=\{!selectionMode\}/);
  assert.match(read(D+'business-grid.tsx'),/!selectionMode && business.phone\?\.trim\(\) && <LeadCopy/);
});
test('copy feedback is reported only after the clipboard succeeds, and does not open the card',async()=>{
  const h=harness();let captured,stopped=0;const timers=[];
  const {LeadCopy}=load(D+'lead-copy.tsx',{react:h.react,'react/jsx-runtime':runtime,'lucide-react':proxyNames},{navigator:{clipboard:{writeText:async v=>{captured=v;}}},setTimeout:fn=>{timers.push(fn);return 1;},clearTimeout(){}});
  const render=()=>h.render(()=>LeadCopy({value:'+92 300 1234567',label:'phone number'}));let tree=render();assert.equal(tree.props['data-copied'],false);
  await tree.props.onClick({stopPropagation(){stopped++;}});tree=render();assert.equal(captured,'+92 300 1234567');assert.equal(stopped,1);assert.equal(tree.props['data-copied'],true);assert.match(textOf(tree),/phone number copied/);timers[0]();assert.equal(render().props['data-copied'],false);h.cleanup();
});
test('clipboard rejection is visibly reported without a false copied state',async()=>{
  const h=harness();const {LeadCopy}=load(D+'lead-copy.tsx',{react:h.react,'react/jsx-runtime':runtime,'lucide-react':proxyNames},{navigator:{clipboard:{writeText:async()=>{throw Error('denied');}}},setTimeout:()=>1,clearTimeout(){}});
  const render=()=>h.render(()=>LeadCopy({value:'example.com',label:'website URL'}));await render().props.onClick({stopPropagation(){}});const tree=render();assert.equal(tree.props['data-copied'],false);assert.match(textOf(tree),/Copy failed/);h.cleanup();
});
test('drawer preserves existing details and uses the actual safe website and dialable phone',()=>{
  const h=harness(), {safeExternalUrl}=websiteFixture();const {dialablePhone}=load('lib/lead-presentation.ts');
  const {BusinessDrawer}=load(D+'business-drawer.tsx',componentModules(h,{'@/components/chat/opener-composer':{OpenerComposer:'OpenerComposer'},'@/lib/security/urls':{safeExternalUrl},'@/lib/lead-presentation':{dialablePhone},'@/components/ui/sheet':proxyNames,'@/components/ui/badge':proxyNames,'@/components/ui/lead-image':proxyNames,'@/components/ui/map-preview':proxyNames,'@/components/ui/favorite-button':proxyNames,'./business-table':{statusVariant:{NEW:'secondary'}},'./lead-phone':{LeadPhone:'LeadPhone'},'./lead-website':{LeadWebsite:'LeadWebsite'},'./lead-copy':{LeadCopy:'LeadCopy'}}));
  const business={id:'1',name:'Example Cafe',category:'Cafe',city:'Islamabad',country:'Pakistan',status:'NEW',website:'https://example.com/contact',phone:'+92 300 1234567',email:'hello@example.com',rating:4.3,reviewCount:15,address:'Example street',notes:'Existing note',enrichedContacts:[{id:'c1',fullName:'Example contact',seniority:'OWNER',confidence:.8,phone:null}]};let close=false;
  const render=(b)=>h.render(()=>BusinessDrawer({business:b,open:true,onOpenChange:v=>{close=!v;}}));let tree=render(business);const str=textOf(tree);assert.match(str,/Example Cafe/);assert.equal(find(tree,n=>n.type==='OpenerComposer').props.lead.id,business.id);assert.match(str,/Existing note/);assert.match(str,/Example contact/);assert.match(str,/15\s+reviews/);assert.ok(str.indexOf('Contact information')<str.indexOf('Location'));assert.ok(nodes(tree,n=>n.type==='MapPreview').length);assert.ok(nodes(tree,n=>n.type==='a'&&n.props.href==='tel:+923001234567').length);assert.ok(nodes(tree,n=>n.type==='a'&&n.props.href==='https://example.com/contact').length);assert.ok(nodes(tree,n=>n.type==='LeadWebsite'&&n.props.website===business.website).length);find(tree,n=>n.props?.['aria-label']==='Close panel').props.onClick();assert.equal(close,true);
  tree=render({...business,phone:'bad phone',website:'javascript:alert(1)',email:null});assert.equal(nodes(tree,n=>n.type==='a'&&/^(javascript:|tel:)/.test(n.props.href)).length,0);assert.match(textOf(tree),/Email address not listed/);assert.equal(nodes(tree,n=>n.type==='LeadCopy'&&n.props.label==='website URL').length,0);
});

test("Phone coverage follows loaded matches and ignores blanks, nulls and legacy email counts",()=>{
  const h=harness();
  const {StatsOverview}=load(D+"stats-overview.tsx",componentModules(h,{
    "@/components/ui/animated-number":{AnimatedNumber:"Value"},"@/components/ui/skeleton":{Skeleton:"Skeleton"}
  }));
  const stats={totalLeads:8,withWebsite:5,withEmail:0,withPhone:6,avgRating:4};
  const render=filtered=>h.render(()=>StatsOverview({stats,isLoading:false,isFiltered:!!filtered,filteredBusinesses:filtered||[]}));
  const percentage=tree=>nodes(tree,n=>n.type==="Value")[2].props.value;
  assert.match(textOf(render()),/With phone/);
  assert.doesNotMatch(textOf(render()),/With email/);
  assert.equal(percentage(render()),75);
  assert.equal(percentage(render([" ","0300 0000000",null].map(phone=>({phone,rating:null})))),33);
  assert.equal(percentage(render([{phone:" 123 ",rating:4}])),100);
  assert.match(textOf(render([])),/—/);
});

test("The editor uses the latest offer, copies manual edits, prevents double submissions and restores the previous version",async()=>{
  const h=harness(),sent=[],copies=[];
  const {OpenerComposer}=load("components/chat/opener-composer.tsx",componentModules(h,{
    "@/lib/chat/opener":load("lib/chat/opener.ts")
  }),{window:{setTimeout,clearTimeout},navigator:{clipboard:{writeText:async text=>copies.push(text)}},
    fetch:async (url,opts)=>{
      assert.equal(url,"/api/chat/opener"); const data=JSON.parse(opts.body);sent.push(data);
      return response({draft:{...data,name:"Dental",source:"ai",text:"Draft "+sent.length}});
    }});
  const render=()=>h.render(()=>OpenerComposer({lead:{id:"one",name:"Dental"}}));
  const click=label=>find(render(),n=>n.type==="button"&&textOf(n).includes(label)).props.onClick();
  const field=tag=>find(render(),n=>n.type===tag).props;
  click("Draft opener");
  field("input").onChange({target:{value:"a patient booking page"}});
  const write=find(render(),n=>n.type==="button"&&textOf(n).includes("Write opener")).props.onClick;
  await Promise.all([write(),write()]);
  assert.equal(sent.length,1);assert.equal(sent[0].offer,"a patient booking page");
  field("textarea").onChange({target:{value:"My edit"}});
  await click("Copy opener");assert.deepEqual(copies,["My edit"]);
  await click("Try another");assert.equal(sent[1].previous,"My edit");
  assert.equal(field("textarea").value,"Draft 2");
  click("Switch to previous version");assert.equal(field("textarea").value,"My edit");
  h.cleanup();
});


test('signed-in shortcut creates one job on double submit and dashboard only polls it',async()=>{
  const calls=[],paths=[],target={addEventListener(){},removeEventListener(){},dispatchEvent(){}};
  const location={search:'',hash:'',pathname:'/dashboard',assign:x=>paths.push(x)};
  const g={window:{...target,location,history:{replaceState(){location.hash=''}}},document:{...target,visibilityState:'visible'},sessionStorage:{getItem:()=>null,removeItem(){}},Event};
  const searchJson=async(url,init)=>{
    calls.push([url,init.method || 'GET']);
    if(url==='/api/scrape')return {response:{ok:true,status:202},body:{jobId:'test_42'}};
    if(url==='/api/usage')return {response:{ok:true},body:{used:76,limit:80,remaining:4,reached:false}};
    return {response:{ok:true,status:200},body:{location:'Dera Ghazi Khan',keyword:'Dentists',status:'COMPLETED',resultCount:4}};
  };
  const api={...load('lib/search-client.ts'),searchJson};
  const b=harness(),h=harness(),f=harness();
  const {SearchBridge}=load('components/marketing/search-bridge.tsx',componentModules(b,{'next/navigation':{useRouter:()=>({push:location.assign})},'@/lib/search-client':api}),g);
  const form=find(b.render(()=>SearchBridge({isAuthenticated:true})),n=>n.type==='form');
  const submit={preventDefault(){},currentTarget:{reportValidity:()=>true,elements:{namedItem:k=>({value:k==='location'?'dgkhan':'Dentists'})}}};
  await Promise.all([form.props.onSubmit(submit),form.props.onSubmit(submit)]);
  assert.deepEqual(paths,['/dashboard#search-job=test_42']);
  location.hash='#search-job=test_42';
  const {ScrapeConsole}=load(D+'scrape-console.tsx',componentModules(h,{'next/link':{default:'Link'},'./ai-search-bar':{AiSearchBar:'AI'},'./new-scrape-form':{NewScrapeForm:'Manual'},'./recent-activity':{RecentActivity:'Recent'},'@/lib/search-client':api}),g);
  let completed=0;
  const render=()=>h.render(()=>ScrapeConsole({onComplete(){completed++},onActivityChange(){},refreshToken:0,recentJobs:[]}));
  render();await tick();
  const props=find(render(),n=>n.type==='Manual').props;
  assert.equal(location.hash,'');
  assert.equal(props.prefill.existingJob,'test_42');
  const {NewScrapeForm}=load(D+'new-scrape-form.tsx',componentModules(f,{'@/components/site-analytics':{record(){}},'@/lib/search-client':api}),g);
  f.render(()=>NewScrapeForm(props));await tick();f.render(()=>NewScrapeForm(props));
  f.cleanup();h.cleanup();b.cleanup();
  assert.equal(completed,1);
  assert.deepEqual(calls.filter(([url])=>url.startsWith('/api/scrape')),[['/api/scrape','POST'],['/api/scrape/test_42','GET']]);
});
