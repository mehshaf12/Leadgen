const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function load(file, resolver = require) {
  const result = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  const m = { exports: {} }; new Function('require','module','exports',result.outputText)(resolver,m,m.exports); return m.exports;
}
const gesture = load('lib/hero-touch.ts');
test('touch movement tolerance is 12 CSS pixels',()=>{assert.equal(gesture.movedBeyondHoldSlop(106,108,100,100),false);assert.equal(gesture.movedBeyondHoldSlop(113,100,100,100),true);});
test('restored mobile original renderers and third globe remain separate',()=>{const scene=fs.readFileSync(path.join(root,'components/marketing/scene-background.tsx'),'utf8');const discovery=fs.readFileSync(path.join(root,'components/marketing/discovery-workflow.tsx'),'utf8');assert.doesNotMatch(scene,/<MagicRings/);assert.match(scene,/<div className="leadgen-lite-globe" \/>/);assert.match(scene,/scene === "globe"/);assert.match(discovery,/<CrystalizedBall\s+mobileSafe=\{lite\}/);assert.match(discovery,/particleCount=\{lite \? 2800 : 12500\}/);assert.doesNotMatch(discovery,/className="leadgen-lite-orb"/);});
test('mobile agent demo runs through stages and changing the question starts another run, reduced motion stays static',()=>{
  const old=global.window;
  const states=[], refs=[], effects=[], timers=new Map(); let si=0,ri=0,ei=0,next=0,visible=true,reduced=false;
  global.window={setTimeout(fn,ms){timers.set(++next,{fn,ms});return next;},clearTimeout(id){timers.delete(id);}};
  const react={useState(v){const i=si++;if(!(i in states))states[i]=v;return [states[i],v=>{states[i]=typeof v==='function'?v(states[i]):v;}];},useRef(v){const i=ri++;return refs[i]??=( {current:v} );},useEffect(f,deps){const i=ei++;const prev=effects[i];if(!prev||deps.some((d,j)=>!Object.is(d,prev.deps[j]))){prev?.cleanup?.();effects[i]={deps,cleanup:f()};}}};
  const jsx=(type,props)=>({type,props}); const motion=new Proxy({}, {get:(_,k)=>k});
  const req=name=>({'react':react,'react/jsx-runtime':{jsx,jsxs:jsx},'framer-motion':{motion,AnimatePresence:'AnimatePresence',useInView:()=>visible,useReducedMotion:()=>reduced},'./use-lite-landing':{useLiteLanding:()=>true},'next/link':{default:'Link'}}[name]||new Proxy({}, {get:(_,k)=>k}));
  const Agent=load('components/marketing/cinematic-agent.tsx',req).AgentShowcase;
  const render=()=>{si=ri=ei=0;return Agent({isAuthenticated:false});};
  const find=(node,fn)=>{if(!node||typeof node!=='object')return null;if(fn(node))return node;for(const child of [node.props?.children].flat(Infinity)){const match=find(child,fn);if(match)return match;}return null;};
  const tick=ms=>{for(const [id,t] of [...timers])if(t.ms===ms){timers.delete(id);t.fn();}};
  try{render();assert.equal(states[2],0);tick(420);assert.equal(states[2],1);tick(1080);assert.equal(states[2],2);tick(1850);assert.equal(states[2],3);visible=false;render();visible=true;let tree=render();assert.equal(states[2],3);assert.equal(timers.size,0);assert.ok(!find(tree,n=>n.props?.['aria-label']==='Replay Leadgen AI'));
  const question=()=>find(tree,n=>n.type==='button' && typeof n.props?.['aria-pressed']==='boolean' && !n.props['aria-pressed']);
  question().props.onClick();render();assert.equal(states[2],0);tick(1850);assert.equal(states[2],3);
  reduced=true;tree=render();question().props.onClick();render();assert.equal(states[2],3);assert.equal(timers.size,0);}finally{effects.forEach(e=>e.cleanup?.());global.window=old;}
});
