const {spawnSync} = require("node:child_process");
const fs = require("node:fs");
const {nativeFixture} = require("../tests/phase5-postgres.cjs");

function run(args, extra = {}) {
  const result = spawnSync(process.execPath,args,{stdio:"inherit",windowsHide:true,env:{
    ...process.env,DATABASE_URL:"postgresql://unused@127.0.0.1:1/unused",
    APIFY_API_TOKEN:"",GEMINI_API_KEY:"",NEXT_TELEMETRY_DISABLED:"1",...extra
  }});
  if (result.error || result.status !== 0) throw new Error("Gate failed at "+args[0]+" "+args[1]);
}

async function main() {
  if (!process.env.PHASE5_PG_BIN) throw new Error("Set PHASE5_PG_BIN to the PostgreSQL bin directory for disposable clusters.");
  run(["node_modules/prisma/build/index.js","validate"]);
  run(["node_modules/prisma/build/index.js","generate"]);
  run(["node_modules/typescript/bin/tsc","--noEmit"]);
  run(["--test",...fs.readdirSync("tests").filter(name=>name.endsWith(".test.cjs")).map(name=>"tests/"+name)]);
  const fixture = await nativeFixture(process.env.PHASE5_PG_BIN);
  try {
    await fixture.exec("CREATE DATABASE leadgen_phase4_test");
    const url = new URL(fixture.url);
    url.pathname="/leadgen_phase4_test";
    run(["scripts/phase4-local.mjs",".","--regression"],{PHASE4_TEST_URL:url.href});
  } finally {await fixture.close();}
  run(["node_modules/next/dist/bin/next","build"]);
  run(["scripts/phase5-http.cjs"]);
  console.log("Local deployment gate passed.");
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
