// Run from the LeadGen repository root. No network, provider calls or database writes.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync,spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const manifest = require('./manifest.json');
const run = (...args) => execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024,windowsHide:true});
const sha = content => createHash('sha256').update(content.replace(/\r\n/g,'\n')).digest('hex');
const stop = message => { throw new Error(message); };
const quiet = (...args) => spawnSync('git',args,{windowsHide:true,stdio:'ignore'}).status===0;
try {
  const root=run('rev-parse','--show-toplevel').trim();
  if(path.resolve(root)!==path.resolve(process.cwd())) stop('Run from the repository root.');
  if(!quiet('diff','--quiet')||!quiet('diff','--cached','--quiet')) stop('Tracked changes are present. Nothing was changed. Save or stash them before retrying.');
  const head=run('rev-parse','HEAD').trim();
  const subject=run('log','-1','--format=%s').trim();
  if(subject!=='Raise LeadGen operational limits') stop('Expected the failed commit at HEAD: Raise LeadGen operational limits. Found: '+subject+'. Nothing was changed.');
  const parents=run('rev-list','--parents','-n','1',head).trim().split(/\s+/);
  if(parents.length!==2) stop('Expected one parent commit. Nothing was changed.');
  const baseline=parents[1];
  const changed=run('diff','--name-only','--no-renames',baseline,head).trim().split(/\r?\n/).filter(Boolean);
  const allowed=new Set(manifest.allowedChangedFiles);
  for(const file of changed) if(!allowed.has(file)) stop('Unexpected changed path in failed commit: '+file+'. Nothing was changed.');
  for(const [file,hashes] of Object.entries(manifest.baselineHashes)){
    const actual=sha(run('show',baseline+':'+file));
    if(!hashes.includes(actual)) stop('Parent source differs from reviewed versions: '+file+'. Nothing was changed.');
  }
  for(const [file,hash] of Object.entries(manifest.patchFiles)){
    const source=path.join(__dirname,'payload',file);
    if(sha(fs.readFileSync(source,'utf8'))!==hash) stop('Patch integrity check failed: '+file+'. Nothing was changed.');
    if(!quiet('cat-file','-e',baseline+':'+file)&&fs.existsSync(path.join(root,file))) stop('New patch path already exists: '+file+'. Nothing was changed.');
  }
  if(process.argv[2]){
    const selected=run('rev-parse',process.argv[2]+'^{commit}').trim();
    if(selected!==baseline)stop('The supplied Vercel rollback commit is not the parent of the failed commit. Nothing was changed.');
  }
  console.log('Failed commit: '+head+'\nRecovery baseline: '+baseline);
  console.log('Reverting only the failed commit, without making a commit or pushing.');
  run('revert','--no-commit',head);
  if(!quiet('diff','--cached','--quiet',baseline,'--')||!quiet('diff','--quiet')) stop('Revert does not exactly match the baseline. Do not commit or push.');
  for(const file of Object.keys(manifest.patchFiles)){
    const target=path.join(root,file);fs.mkdirSync(path.dirname(target),{recursive:true});
    const payload=fs.readFileSync(path.join(__dirname,'payload',file),'utf8');
    const original=quiet('cat-file','-e',baseline+':'+file)?run('show',baseline+':'+file):'';
    // Preserve the baseline blob's line endings where possible. Git's own attributes still apply.
    fs.writeFileSync(target,original.includes('\r\n')?payload.replace(/\r?\n/g,'\r\n'):payload,'utf8');
  }
  run('add','--',...Object.keys(manifest.patchFiles));
  const finalChanged=run('diff','--cached','--name-only',baseline,'--').trim().split(/\r?\n/).filter(Boolean).sort();
  const expected=Object.keys(manifest.patchFiles).sort();
  if(JSON.stringify(finalChanged)!==JSON.stringify(expected))stop('Final diff does not match the five intended patch files. Do not commit or push.');
  console.log('\nRecovery prepared and staged. Compared to the working parent, only these files differ:\n'+finalChanged.join('\n'));
  console.log('\nConfirm the printed recovery baseline matches the active Vercel rollback commit. Run the checks in README.md before committing. No database or environment changes were made.');
}catch(error){console.error('RECOVERY STOPPED: '+(error instanceof Error?error.message:String(error)));process.exitCode=1;}
