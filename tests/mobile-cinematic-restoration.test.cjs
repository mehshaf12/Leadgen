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
function harness() {
  let active = false, serial = 0; const timers = new Map(), listeners = new Map(), effects = [], captures = new Set();
  const old = { window: global.window, document: global.document, Element: global.Element };
  class Target { constructor(interactive = false) { this.interactive = interactive; } closest() { return this.interactive ? this : null; } }
  const section = Object.assign(new Target(), { setPointerCapture(id) { captures.add(id); }, hasPointerCapture(id) { return captures.has(id); }, releasePointerCapture(id) { captures.delete(id); } });
  global.Element = Target;
  global.window = { setTimeout(fn,ms) { assert.equal(ms,gesture.TOUCH_HOLD_DELAY_MS); const id=++serial;timers.set(id,fn);return id; }, clearTimeout(id) { timers.delete(id); }, addEventListener(k,f) { listeners.set(k,f); }, removeEventListener(k) { listeners.delete(k); }, setInterval: () => 1, clearInterval: () => {} };
  global.document = { hidden:false, addEventListener(k,f) { listeners.set(k,f); }, removeEventListener(k) { listeners.delete(k); } };
  const react = { useEffect: f => effects.push(f), useRef: current => ({current}), useState: v => [v,()=>{}] };
  const mv = () => ({set() {},get(){return 0}});
  const motion = { motion: new Proxy({}, {get: (_,k)=>k}), AnimatePresence: 'AnimatePresence', useMotionValue:mv,useSpring:mv,useTransform:mv,useReducedMotion:()=>false };
  const jsx = (type,props)=>({type,props});
  const req = name => ({'react':react,'react/jsx-runtime':{jsx,jsxs:jsx},'framer-motion':motion,'next/link':{default:'Link'},'@/lib/hero-interaction':{setHeroHoldState: v=>{active=v;},useHeroHoldOnly:()=>active},'@/lib/hero-touch':gesture,'./use-lite-landing':{useLiteLanding:()=>true}}[name] || {});
  const tree = load('components/marketing/hero.tsx',req).default({}); const props=tree.props; props.ref.current=section;
  const cleanup=effects.map(f=>f()).filter(Boolean);
  const event=(opts={})=>({pointerId:1,isPrimary:true,button:0,pointerType:'touch',clientX:100,clientY:100,target:new Target(),currentTarget:section,...opts});
  return {props,event,Target,section,captures,listeners,fire(){const all=[...timers.values()];timers.clear();all.forEach(fn=>fn());},active:()=>active,pending:()=>timers.size,close(){cleanup.forEach(fn=>fn());Object.assign(global,old);}};
}
test('mobile long press activates only after delay and ends on release',()=>{const h=harness();try{h.props.onPointerDown(h.event());assert.equal(h.pending(),1);assert.equal(h.active(),false);h.fire();assert.equal(h.active(),true);h.props.onPointerUp(h.event());assert.equal(h.active(),false);assert.equal(h.captures.size,0);}finally{h.close();}});
test('quick tap and scroll gestures never activate walkthrough',()=>{const h=harness();try{h.props.onPointerDown(h.event());h.props.onPointerUp(h.event());h.fire();assert.equal(h.active(),false);h.props.onPointerDown(h.event());h.props.onPointerMove(h.event({clientY:130}));h.fire();assert.equal(h.active(),false);h.props.onPointerDown(h.event());h.listeners.get('scroll')();h.fire();assert.equal(h.active(),false);}finally{h.close();}});
test('cancellation, tab blur and lost capture release the walkthrough',()=>{const h=harness();try{for(const end of [()=>h.props.onPointerCancel(h.event()),()=>h.listeners.get('blur')(),()=>h.props.onLostPointerCapture(h.event({target:h.section}))]){h.props.onPointerDown(h.event());h.fire();assert.equal(h.active(),true);end();assert.equal(h.active(),false);assert.equal(h.pending(),0);}}finally{h.close();}});
test('interactive controls do not start hold; non-primary touches are ignored; desktop mouse still works',()=>{const h=harness();try{h.props.onPointerDown(h.event({target:new h.Target(true)}));h.props.onPointerDown(h.event({isPrimary:false}));h.fire();assert.equal(h.active(),false);h.props.onPointerDown(h.event({pointerType:'mouse'}));assert.equal(h.active(),true);h.props.onPointerUp(h.event({pointerType:'mouse'}));assert.equal(h.active(),false);}finally{h.close();}});
test('touch movement tolerance is 12 CSS pixels',()=>{assert.equal(gesture.movedBeyondHoldSlop(106,108,100,100),false);assert.equal(gesture.movedBeyondHoldSlop(113,100,100,100),true);});
test('restored mobile original renderers and third globe remain separate',()=>{const scene=fs.readFileSync(path.join(root,'components/marketing/scene-background.tsx'),'utf8');const discovery=fs.readFileSync(path.join(root,'components/marketing/discovery-workflow.tsx'),'utf8');assert.match(scene,/<MagicRings mobileSafe/);assert.match(scene,/<div className="leadgen-lite-globe" \/>/);assert.match(scene,/ringCount=\{lite \? 3 : 7\}/);assert.match(discovery,/<CrystalizedBall\s+mobileSafe=\{lite\}/);assert.match(discovery,/particleCount=\{lite \? 2800 : 12500\}/);assert.doesNotMatch(discovery,/className="leadgen-lite-orb"/);});
test('mobile agent demo runs through stages and Replay starts another run, reduced motion stays static',()=>{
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
  try{render();assert.equal(states[2],0);tick(420);assert.equal(states[2],1);tick(1080);assert.equal(states[2],2);tick(1850);assert.equal(states[2],3);visible=false;render();visible=true;let tree=render();assert.equal(states[2],3);assert.equal(timers.size,0);const replay=find(tree,n=>n.props?.['aria-label']==='Replay sample conversation');assert.ok(replay);replay.props.onClick();render();assert.equal(states[2],0);tick(1850);assert.equal(states[2],3);reduced=true;tree=render();find(tree,n=>n.props?.['aria-label']==='Replay sample conversation').props.onClick();render();assert.equal(states[2],3);assert.equal(timers.size,0);}finally{effects.forEach(e=>e.cleanup?.());global.window=old;}
});
