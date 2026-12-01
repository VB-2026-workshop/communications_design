const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const origin='http://127.0.0.1:4187';
async function health(){try{const r=await fetch(origin+'/__health',{signal:AbortSignal.timeout(1800)});return r.ok?await r.json():{conflict:true};}catch{return null;}}
(async()=>{
  const current=await health();
  if(current){if(current.project!=='hollow_city'||path.resolve(current.root)!==path.join(root,'web'))throw new Error('Port 4187 belongs to another service; nothing was stopped.');console.log(`Reused healthy HOLLOW CITY: ${origin}`);return;}
  const dir=path.join(root,'data/preview');fs.mkdirSync(dir,{recursive:true});
  const out=fs.openSync(path.join(dir,'stdout.log'),'a'),err=fs.openSync(path.join(dir,'stderr.log'),'a');
  const child=spawn(process.execPath,[path.join(__dirname,'preview-server.cjs')],{cwd:root,detached:true,windowsHide:true,stdio:['ignore',out,err]});
  child.unref();fs.closeSync(out);fs.closeSync(err);
  fs.writeFileSync(path.join(dir,'service.json'),JSON.stringify({project:'hollow_city',origin,root,pid:child.pid,started:new Date().toISOString(),rebootPersistent:false},null,2));
  for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,250));const h=await health();if(h?.project==='hollow_city'&&path.resolve(h.root)===path.join(root,'web')){console.log(`Started independent HOLLOW CITY: ${origin}`);return;}if(h)throw new Error('Another service owns port 4187.');}
  throw new Error('Preview did not become healthy; inspect data/preview/stderr.log');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
