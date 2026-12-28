const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');

function load(file, modules = {}) {
  const code = fs.readFileSync(path.join(__dirname, '../components/marketing', file), 'utf8');
  const result = ts.transpileModule(code, { fileName: file, compilerOptions: {
    module: ts.ModuleKind.CommonJS, esModuleInterop:false, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022
  }});
  const exports = {};
  new Function('require','exports',result.outputText)(name => modules[name] || {}, exports);
  return exports;
}
const markets = load('sample-markets.ts');
const jsx = (type,props) => ({type,props});
function all(tree,tag) {
  if (!tree?.props) return [];
  return [...(tree.type===tag ? [tree.props] : []),
    ...[tree.props.children].flat(Infinity).flatMap(n=>all(n,tag))];
}
function setup() {
  const states=[];
  let cursor, market=0;
  const react = {
    useMemo: fn=>fn(), useEffect:()=>{}, useCallback:fn=>fn,
    useState(value) {
      const i=cursor++;
      if (!(i in states)) states[i]=value;
      return [states[i],v=>states[i]=typeof v==='function'?v(states[i]):v];
    }
  };
  const {DiscoveryWorkflow} = load('discovery-workflow.tsx', {
    react, './sample-markets': markets, 'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':{default:'a'}
  });
  return tag=>{
    cursor=0;
    return all(DiscoveryWorkflow({sampleIndex:market,onMarket:i=>market=i}),tag);
  };
}
test('market change resets the filters and carries the correct query into the workspace',()=>{
  const get=setup();
  get('select')[0].onChange({target:{value:'with'}});
  assert.equal(get('input').length,2);
  get('button')[1].onClick();
  assert.equal(get('input').length,3);
  assert.equal(get('a')[0].href,'/dashboard?location=Islamabad&keyword=Restaurants');
  assert.ok(get('input').every(x=>x.checked));
});
test('filters and selection disable an empty export and reset restores all rows',()=>{
  const get=setup();
  get('select')[0].onChange({target:{value:'without'}});
  get('select')[1].onChange({target:{value:'with'}});
  assert.equal(get('input').length,0);
  assert.equal(get('button').find(b=>b.className==='sample-export').disabled,true);
  get('button').find(b=>b['aria-label']==='Reset shortlist').onClick();
  for(const item of get('input')) item.onChange();
  assert.equal(get('button').find(b=>b.className==='sample-export').disabled,true);
  get('input')[0].onChange();
  assert.equal(get('button').find(b=>b.className==='sample-export').disabled,false);
});
test('CSV contains only selected, visible sample records',async()=>{
  const get=setup();
  get('button')[1].onClick();
  get('select')[0].onChange({target:{value:'with'}});
  get('input')[0].onChange();
  let blob;
  const saved = { create:URL.createObjectURL,document:global.document };
  try {
    URL.createObjectURL = value => {blob=value;return 'blob:sample'};
    global.document={createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}};
    get('button').find(b=>b.className==='sample-export').onClick();
    const lines=(await blob.text()).split('\r\n');
    assert.equal(lines.length,2);
    assert.match(lines[1],/North Market Cafe/);
    assert.doesNotMatch(lines.join(''),/Cedar Kitchen|The Terrace Table/);
  } finally {
    URL.createObjectURL=saved.create;
    global.document=saved.document;
  }
});

function atlas(saveSampleCsv) {
  let sent = null;
  return load('atlas-scenes.tsx', {
    'react/jsx-runtime': {jsx, jsxs:jsx},
    react: {useState: () => [sent, value => { sent=value; }]},
    './sample-markets': markets,
    './discovery-workflow': {saveSampleCsv}
  });
}

test('map pins inspect one business and each city has a direct selection control', () => {
  const {CityFinder} = atlas();
  let index = 0, active = 0;
  const view = () => CityFinder({index,active,changeCity:n=>{index=n;active=0;},inspect:n=>{active=n;}});
  const buttons = () => all(view(),'button');
  for (const market of markets.SAMPLES) {
    buttons().find(b=>b.className==='coast-tab' && b.children===market.territory).onClick();
    assert.equal(markets.SAMPLES[index],market);
    assert.equal(active,0);
    for (const item of market.records) {
      buttons().find(b=>b['aria-label']===item.name).onClick();
      assert.equal(all(view(),'h3')[0].children,item.name);
      assert.equal(buttons().filter(b=>b.className==='atlas-pin' && b['aria-pressed']).length,1);
      assert.equal(buttons().filter(b=>b.className==='coast-tab' && b['aria-pressed']).length,1);
    }
  }
});

test('folder reflects only the current selection and handles an empty list', () => {
  let exported;
  const {Dispatch} = atlas((rows,name)=>{exported={rows,name};});
  const market = markets.SAMPLES[1];
  const records = market.records.slice(2);
  const render = rows => Dispatch({market,records:rows});
  assert.equal(all(render([]),'button').filter(b=>b.className!=='coast-real').length,0);
  assert.deepEqual(all(render(records),'strong').map(el=>el.children),['North Market Cafe']);
  all(render(records),'button')[0].onClick();
  assert.deepEqual(exported,{rows:records,name:'islamabad-sample.csv'});
  const status = rows => all(render(rows),'small').find(p=>p.role==='status').children;
  assert.match(status(records), /prepared/);
  assert.equal(status(market.records),'');
});

test('three projected pins fit phone and desktop maps and the route retraces on reverse scroll', () => {
  const src = fs.readFileSync(path.join(__dirname,'../components/marketing/atlas-motion.ts'),'utf8');
  const js = ts.transpileModule(src+'\nexport {paperCity};',{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022
  }}).outputText;
  const api = {};
  new Function('exports',js)(api);
  const noop = () => {};
  for (const [w,h] of [[344,300],[410,389],[900,768],[1260,1000]]) {
    function draw(progress) {
      const arcs = [];
      const pins = Array.from({length:3},()=>({style:{}}));
      const ctx = {beginPath:noop,closePath:noop,lineTo:noop,moveTo:noop,fill:noop,stroke:noop,
        save:noop,restore:noop,ellipse:noop,fillRect:noop,arc:noop,setLineDash:noop,
        quadraticCurveTo:(...coords)=>arcs.push(coords)};
      api.paperCity(ctx,w,h,progress,1,pins);
      const positions = pins.map(({style})=>[parseFloat(style.left),parseFloat(style.top)]);
      for (const [x,y] of positions) {
        assert.ok(x>30 && x<w-30 && y>60 && y<h-10);
      }
      assert.equal(new Set(positions.map(String)).size,3);
      return {positions,arcs};
    }
    const start = draw(0);
    const mid = draw(.8);
    const end = draw(1);
    assert.equal(start.arcs.length,0);
    assert.equal(mid.arcs.length,1);
    assert.equal(end.arcs.length,2);
    assert.deepEqual(end.arcs[1].slice(-2),end.positions[1]);
    assert.deepEqual(draw(.8),mid);
    assert.deepEqual(draw(0),start);
  }
});
