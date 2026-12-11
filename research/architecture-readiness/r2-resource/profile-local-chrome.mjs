// Local CI browser profiler. No external endpoints or production data.
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
const output=resolve("../r2f-profiles");
await mkdir(output,{recursive:true});
let socket,seq=0,current=null;
const pending=new Map();
async function connect(){
  if(socket?.readyState===WebSocket.OPEN)return;
  const targets=await (await fetch("http://127.0.0.1:9222/json/list")).json();
  const page=targets.find(t=>t.type==="page"&&t.url.includes("9876"))??targets.find(t=>t.type==="page");
  if(!page)throw Error("No local Karma page");
  socket=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{socket.addEventListener("open",res,{once:true});socket.addEventListener("error",rej,{once:true});});
  socket.addEventListener("message",e=>{
    const m=JSON.parse(e.data);
    if(!m.id)return;
    const q=pending.get(m.id);if(!q)return;
    pending.delete(m.id);clearTimeout(q.timer);
    if(m.error)q.reject(Error(JSON.stringify(m.error)));else q.resolve(m.result);
  });
}
function call(method,params={}){
  return new Promise((resolve,reject)=>{
    const id=++seq;
    const timer=setTimeout(()=>{pending.delete(id);reject(Error("CDP timeout "+method));},15000);
    pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));
  });
}
const completed=new Set();
let queue=Promise.resolve(),failure=false;
function marker(line){
  const m=line.match(/R2F_CPU_(START|END) (demo_(?:1x|10x))/);
  if(!m)return;
  queue=queue.then(async()=>{
    const [,phase,name]=m;
    if(phase==="START"){
      if(current===name||completed.has(name))return;
      if(current)throw Error("Overlapping profile");
      await connect();await call("Profiler.enable");
      await call("Profiler.setSamplingInterval",{interval:1000});
      await call("Profiler.start");current=name;
      console.log("R2F_CDP_STARTED "+name);
    }else{
      if(completed.has(name))return;
      if(current!==name)throw Error("Missing start marker for "+name);
      const {profile}=await call("Profiler.stop");current=null;
      await writeFile(resolve(output,name+".cpuprofile"),JSON.stringify(profile));
      const nodes=new Map(profile.nodes.map(n=>[n.id,n]));
      const times=new Map();
      for(let i=0;i<(profile.samples?.length??0);i++){
        const n=nodes.get(profile.samples[i]);if(!n)continue;
        const f=n.callFrame;
        const key=f.functionName+" | "+f.url+":"+f.lineNumber;
        times.set(key,(times.get(key)??0)+(profile.timeDeltas?.[i]??1000)/1000);
      }
      const entries=[...times].map(([method,ms])=>({method,ms})).sort((a,b)=>b.ms-a.ms);
      const summary={dataset:name,samples:profile.samples?.length??0,durationMs:(profile.endTime-profile.startTime)/1000,top:entries.slice(0,30)};
      await writeFile(resolve(output,name+".json"),JSON.stringify(summary,null,2));
      console.log("R2F_CDP "+JSON.stringify(summary));completed.add(name);
    }
  }).catch(e=>{failure=true;console.error("R2F_CDP_ERROR",e.message);});
}
const child=spawn("npm",["test","--","--include=src/app/services/ui/architecture-resource.spec.ts","--code-coverage=false","--reporters=dots","--browsers=ResearchChrome"],{stdio:["ignore","pipe","pipe"]});
let buffer="";
child.stdout.on("data",b=>{process.stdout.write(b);buffer+=b.toString();const lines=buffer.split(/\r?\n/);buffer=lines.pop()??"";for(const l of lines)marker(l);});
child.stderr.on("data",b=>process.stderr.write(b));
const code=await new Promise((res,rej)=>{child.on("error",rej);child.on("close",res);});
if(buffer)marker(buffer);await queue;
socket?.close();
if(code!==0||failure||completed.size!==2){console.error("R2F incomplete CPU evidence",code,completed.size);process.exitCode=1;}
