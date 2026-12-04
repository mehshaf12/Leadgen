const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const source = fs.readFileSync(path.join(__dirname,'../components/marketing/use-cases-section.tsx'),'utf8');
const css = fs.readFileSync(path.join(__dirname,'../app/globals.css'),'utf8');
const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
function renderNative() {
  let active=false, context=false, callback, observerOptions, disconnected=false, ref, effect;
  const jsx=(type,props)=>({type,props});
  const react={createContext:()=>({Provider:'provider'}),useContext:()=>context,useId:()=>':mock:',useRef:current=>(ref={current}),useState:initial=>[active||initial,v=>{active=v;}],useEffect:f=>{effect=f;},useSyncExternalStore:(_,get)=>get.name==='getNativeScene'};
  const motion=new Proxy({}, {get:(_,k)=>'motion.'+k});
  const modules={'react':react,'react/jsx-runtime':{jsx,jsxs:jsx},'framer-motion':{motion,MotionConfig:'MotionConfig',useReducedMotion:()=>false},'lucide-react':new Proxy({}, {get:(_,k)=>k})};
  const m={exports:{}};
  new Function('require','module','exports','IntersectionObserver',js)(id=>modules[id],m,m.exports,class {constructor(cb,opts){callback=cb;observerOptions=opts;}observe(){}disconnect(){disconnected=true;}});
  function nodes(n,predicate,result=[]){if(Array.isArray(n)){for(const c of n)nodes(c,predicate,result);return result;}if(!n||typeof n!=='object')return result;if(predicate(n))result.push(n);nodes(n.props?.children,predicate,result);return result;}
  const root=m.exports.UseCasesSection();const stack=nodes(root,n=>n.type?.name==='StackedUseCases')[0];const tree=stack.type(stack.props);const scenes=nodes(tree,n=>n.type?.name==='NativeMobileScene');
  function expand(n){if(Array.isArray(n))return n.map(expand);if(!n||typeof n!=='object')return n;if(typeof n.type==='function')return expand(n.type(n.props));if(n.type==='provider'){const prev=context;context=n.props.value;const c=expand(n.props.children);context=prev;return c;}return {...n,props:{...n.props,children:expand(n.props?.children)}};}
  return { scenes, tree, nodes, expand, run(index){const v=scenes[index].type(scenes[index].props);ref.current={};const cleanup=effect();return {v,cleanup,callback,observerOptions,active:()=>active,disconnected:()=>disconnected};} };
}
test('native phone scenes retain visible animated cards, progress bars, map pins and scan',()=>{const h=renderNative();assert.equal(h.scenes.length,4);const results=h.scenes.map(s=>h.expand(s));const count=(tree,key)=>h.nodes(tree,n=>key in (n.props||{})).length;assert.deepEqual(results.map(r=>count(r,'data-native-item')),[3,4,4,3]);assert.equal(count(results[2],'data-native-progress'),2);assert.equal(count(results[3],'data-native-pin'),9);assert.ok(results.every(r=>count(r,'data-native-scan')===1));assert.ok(results.every(r=>h.nodes(r,n=>typeof n.type==='string'&&n.type.startsWith('motion.')).length===0));assert.equal(h.nodes(h.tree,n=>n.type==='motion.article').length,4);});
test('mobile scene replays only after a full exit; tiny scroll boundary jitter is ignored',()=>{const h=renderNative(), r=h.run(0);assert.deepEqual(r.observerOptions.threshold,[0,.22]);r.callback([{intersectionRatio:.23,isIntersecting:true}]);assert.equal(r.active(),true);r.callback([{intersectionRatio:.21,isIntersecting:true}]);assert.equal(r.active(),true);r.callback([{intersectionRatio:0,isIntersecting:false}]);assert.equal(r.active(),false);r.callback([{intersectionRatio:.22,isIntersecting:true}]);assert.equal(r.active(),true);r.cleanup();assert.equal(r.disconnected(),true);});
test('desktop remains original Framer Motion and mobile keyframes preserve motion primitives',()=>{assert.match(source,/<SceneView key=\{current.id\} useCase=\{current\} active=\{stageVisible\}/);assert.match(source,/<CinematicHeadline text=\{useCase.headline\} stacked/);assert.match(source,/<Points points=\{useCase.points\} replay/);for(const key of ['scene','item','pin','progress','scan'])assert.match(css,new RegExp('@keyframes lg-native-'+key));assert.match(css,/lg-native-scene \.58s/);assert.match(css,/lg-native-scan \.85s/);assert.match(source,/max-width: 639px/);});
