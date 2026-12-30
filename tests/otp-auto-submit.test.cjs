const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const source=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const jsx=(type,props)=>({type,props:props||{}});
function nodes(tree){if(!tree||typeof tree!=='object')return[];if(Array.isArray(tree))return tree.flatMap(nodes);return[tree,...nodes(tree.props?.children)];}
function compile(p){const r=ts.transpileModule(source(p),{fileName:p,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});assert.deepEqual(r.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[]);return r.outputText;}
function harness({openChat=false,mode='register',statuses=[201],signins=[{ok:true}]}={}){
  const state=[],calls=[],logins=[],routes=[],exports={};let cursor=0;
  const navigation={};
  vm.runInNewContext(compile('lib/chat/navigation.ts'),{exports:navigation});
  const modules={"@/components/site-analytics":{AnalyticsChoice:()=>null,record:()=>{}},'@/lib/chat/navigation':navigation,react:{useState(init){const i=cursor++;if(!(i in state))state[i]=init;return[state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v;}];},useRef(init){const i=cursor++;if(!(i in state))state[i]={current:init};return state[i];},useEffect(){}},'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':'Link','next/navigation':{useRouter:()=>({push:x=>routes.push(x),refresh:()=>{}})},'next-auth/react':{signIn:async(...args)=>{logins.push(args);const result=signins.shift();if(result instanceof Error)throw result;return result;}},'lucide-react':new Proxy({},{get:(_,k)=>String(k)}),'@/components/auth/google-button':{GoogleButton:'GoogleButton'},'./auth-experience.module.css':new Proxy({},{get:(_,k)=>String(k)})};
  vm.runInNewContext(compile('components/auth/auth-experience.tsx'),{exports,require:id=>{assert.ok(id in modules,id);return modules[id];},window:{location:{assign:x=>routes.push(x)}},setTimeout:fn=>{fn();return 0;},fetch:async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body)});if(url.endsWith('/code'))return{ok:true,status:202,json:async()=>({challenge:'fixture-challenge'})};const status=statuses.shift()??201;return{ok:status===201,status,json:async()=>status===201?{ok:true}:{error:status===400?'Incorrect code':'Temporarily busy'}};}});
  function render(){cursor=0;return exports.default({mode,openChat});}
  function input(id){return nodes(render()).find(n=>n.props.id===id);}
  function change(id,value){input(id).props.onChange({target:{value}});}
  function submit(){nodes(render()).find(n=>n.type==='form').props.onSubmit({preventDefault(){}});}
  return{calls,logins,routes,render,input,change,submit,async begin(){change('email','new@example.com');change('password','password8');submit();await flush();}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('six digits or pasted OTP auto-submit once, then credentials login and dashboard navigation',async()=>{const h=harness();await h.begin();h.change('verification-code','01234');await flush();assert.equal(h.calls.length,1);h.change('verification-code','012 345');h.submit();await flush();assert.equal(h.calls.length,2);assert.equal(h.calls[1].body.code,'012345');assert.equal(h.logins.length,1);assert.deepEqual(h.routes,['/dashboard']);});
test('incorrect OTP clears input; entering correct code immediately verifies and signs in',async()=>{const h=harness({statuses:[400,201]});await h.begin();h.change('verification-code','111111');await flush();assert.equal(h.input('verification-code').props.value,'');assert.equal(h.logins.length,0);h.change('verification-code','222222');await flush();assert.equal(h.calls.length,3);assert.equal(h.logins.length,1);assert.deepEqual(h.routes,['/dashboard']);});
test('temporary registration error keeps code and permits deliberate manual retry',async()=>{const h=harness({statuses:[503,201]});await h.begin();h.change('verification-code','012345');await flush();assert.equal(h.input('verification-code').props.value,'012345');assert.equal(h.logins.length,0);h.submit();await flush();assert.equal(h.calls.length,3);assert.equal(h.logins.length,1);});
test('new account retries auto-login once without recreating account',async()=>{const h=harness({signins:[{error:'CredentialsSignin',ok:false},{ok:true}]});await h.begin();h.change('verification-code','012345');await flush();assert.equal(h.calls.length,2);assert.equal(h.logins.length,2);assert.deepEqual(h.routes,['/dashboard']);});
test('persistent login failure allows sign-in without OTP replay or account recreation',async()=>{const h=harness({signins:[{ok:false},{ok:false},{ok:true}]});await h.begin();h.change('verification-code','012345');await flush();assert.equal(h.input('verification-code'),undefined);assert.equal(h.calls.length,2);assert.equal(h.logins.length,2);h.submit();await flush();assert.equal(h.calls.length,2);assert.equal(h.logins.length,3);assert.deepEqual(h.routes,['/dashboard']);});
test('ordinary password login remains a single attempt with no registration request',async()=>{const h=harness({mode:'login',signins:[{ok:false}]});await h.begin();assert.equal(h.logins.length,1);assert.equal(h.calls.length,0);assert.equal(h.routes.length,0);});
test('install button has accessible icon-only label, fixed compact width, and no decorative shimmer',()=>{const ui=source('components/pwa/install-button.tsx'),css=source('components/pwa/install-button.module.css');assert.match(ui,/aria-label="Install LeadGen app" title="Install LeadGen app"/);assert.doesNotMatch(ui,/<span>Install/);assert.match(css,/width:44px;\s*height:44px/);assert.match(css,/width:36px;height:36px/);assert.doesNotMatch(css,/install-shine|install-nudge/);assert.doesNotMatch(ui,/styles\.sheen/);assert.match(css,/\.button:focus-visible/);assert.match(css,/prefers-reduced-motion/);});

test('the chat shortcut opens chat after sign-in without changing ordinary login',async()=>{
  for(const openChat of [true,false]){
    const h=harness({mode:'login',openChat});
    const form=nodes(h.render());
    assert.equal(form.find(n=>n.type==='GoogleButton').props.openChat,openChat);
    assert.ok(form.some(n=>n.props.href===(openChat?'/register?chat=1':'/register')));
    await h.begin();
    assert.deepEqual(h.routes,[openChat?'/dashboard?chat=1':'/dashboard']);
    assert.equal(h.logins.length,1);
  }
});
