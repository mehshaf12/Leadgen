const {execFileSync} = require("node:child_process");
const {randomBytes} = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const {Client} = require("pg");

// Always initialize a fresh cluster. Never accept a connection URL from the environment.
exports.nativeFixture = async function nativeFixture(bin) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),"leadgen-pg-"));
  const data = path.join(root,"data");
  const password = randomBytes(32).toString("hex");
  const pwfile = path.join(root,"pw");
  fs.writeFileSync(pwfile,password,{mode:0o600});
  const command = (name,args) => execFileSync(path.join(bin,name + (process.platform==="win32"?".exe":"")),args,
    {windowsHide:true, stdio:"ignore", timeout:60000});
  let started = false;
  async function close() {
    if (started) command("pg_ctl",["-D",data,"-m","fast","-w","stop"]);
    fs.rmSync(root,{force:true,recursive:true});
  }
  try {
    command("initdb",["-D",data,"-U","phase5","-A","scram-sha-256","--pwfile",pwfile,"--no-locale","-E","UTF8"]);
    fs.unlinkSync(pwfile);
    const socket = net.createServer();
    await new Promise((resolve,reject)=>socket.once("error",reject).listen(0,"127.0.0.1",resolve));
    const port=socket.address().port;
    await new Promise(resolve=>socket.close(resolve));
    command("pg_ctl",["-D",data,"-l",path.join(root,"server.log"),"-o","-h 127.0.0.1 -p "+port,"-w","start"]);
    started = true;
    const url = "postgresql://phase5:"+password+"@127.0.0.1:"+port+"/postgres";
    const client = new Client({connectionString:url});
    await client.connect();
    return {url,exec:sql=>client.query(sql),close:async()=>{await client.end();await close();}};
  } catch (error) {
    await close();
    throw error;
  }
};
