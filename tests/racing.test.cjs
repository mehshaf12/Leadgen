const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const read = file => readFileSync(path.join(__dirname,"..",file),"utf8");
const styles = read("app/racing.css");

function luminance(hex) {
  const components = hex.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16)/255)
    .map(x=>x<=.04045 ? x/12.92 : Math.pow((x+.055)/1.055,2.4));
  return .2126*components[0]+.7152*components[1]+.0722*components[2];
}
test("Midnight headings, controls and captions have readable contrast on both dark surfaces",()=>{
  const colors=Object.fromEntries([...styles.matchAll(/--([a-z-]+):#([a-f0-9]{6});/gi)].map(m=>[m[1],luminance(m[2])]));
  for (const bg of ["track","canopy"]) for (const fg of ["signal","porcelain","sage"]) {
    const ratio=(colors[fg]+.05)/(colors[bg]+.05);
    assert.ok(ratio>=4.5,fg+" on "+bg+" has ratio "+ratio);
  }
});
test("The Folio hero keeps its demo and press gesture and replaces rings with a local globe",()=>{
  const hero = read("components/marketing/hero.tsx");
  const motion = read("components/marketing/atlas-motion.ts");
  assert.match(read("app/layout.tsx"),/import ".\/racing.css"/);
  assert.match(hero,/id="folio-hero"/);
  assert.match(hero,/href="#explore"/);
  assert.match(hero,/mountGlobe\(root.current\)/);
  assert.match(read("components/marketing/folio/globe.js"),/listen\(topArea, "pointerdown"/);
  assert.doesNotMatch(read("components/marketing/scene-background.tsx"),/<MagicRings/);
  assert.doesNotMatch(styles+hero+motion+read("app/atlas.css"),/orrery\.svg|orbit-arrival|atlas-waves|ridges\(|waveActive|heroOrbGradient|atlas-skip/);
});
test("Both globe placements and the touch fallback retain the new palette",()=>{
  const scene = read("components/marketing/scene-background.tsx");
  const workflow=read("components/marketing/discovery-workflow.tsx");
  assert.match(scene,/<CrystalizedBall/);
  assert.match(workflow,/<CrystalizedBall/);
  const drawings=scene+workflow+read("components/marketing/atlas-motion.ts")+read("components/marketing/mobile-cinematic-fallback.tsx");
  assert.doesNotMatch(drawings,/#(?:ffa69e|add9e1|222b3a|b8f2e8)|184,242,232/i);
  assert.match(read("app/folio.css"),/--ice: #98e6ff/i);
  assert.match(drawings,/rgba\(121,198,255,/);
});

