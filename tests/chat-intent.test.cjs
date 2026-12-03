// Run with: node --test tests/chat-intent.test.cjs
const { test }=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const pathToSource=path.resolve(__dirname,'../lib/chat/intent.ts');
const transpiled=ts.transpileModule(fs.readFileSync(pathToSource,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const compiled=new Module(pathToSource,module); compiled.filename=pathToSource;compiled.paths=Module._nodeModulePaths(path.dirname(pathToSource));compiled._compile(transpiled,pathToSource);
const { actionToDecision, mergeFilters, decisionSchema, stateSchema }=compiled.exports;
test('quick action requests city rather than executing broad search',()=>{
  const action=actionToDecision('choose_city');assert.equal(action.intent,'search');assert.equal(action.askForCity,true);
});
test('no-website quick action is a negative filter',()=>{
  const action=actionToDecision('no_website');assert.equal(action.filters.hasWebsite,false);
});
test('remaining quota quick action is not a saved lead search',()=>{
  assert.equal(actionToDecision('usage').intent,'usage');
});
test('favorites quick action reads favorites instead of navigating',()=>{
  assert.equal(actionToDecision('favorites').intent,'favorites');
});
test('navigation has fixed allowed destinations',()=>{
  assert.equal(actionToDecision('nav_insights').destination,'insights');
  assert.equal(actionToDecision('nav_favorites').destination,'favorites');
});
test('follow-up filters retain city and apply website absence',()=>{
  assert.deepEqual(mergeFilters({city:'Islamabad'}, {hasWebsite:false}),{city:'Islamabad',hasWebsite:false});
});
test('explicit filter clearing removes old conditions',()=>{
  assert.deepEqual(mergeFilters({city:'Lahore',hasWebsite:false},{city:null}),{hasWebsite:false});
});
test('negative website filter is not overwritten by another unmentioned field',()=>{
  assert.equal(mergeFilters({hasWebsite:false},{niche:'plumb'}).hasWebsite,false);
});
test('invalid city and rating values are rejected before querying DB',()=>{
  assert.equal(decisionSchema.safeParse({intent:'search',filters:{minRating:7},askForCity:false}).success,false);
  assert.equal(stateSchema.safeParse({pending:'bogus'}).success,false);
});
test('scraping never uses a quick-action start-scrape command',()=>{
  assert.equal(actionToDecision('prepare_scrape').intent,'scrape');
  assert.equal(actionToDecision('prepare_scrape').count,undefined);
});
