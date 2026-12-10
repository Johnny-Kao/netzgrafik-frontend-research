// Browser target only: no external browsing or production changes.
const fs=require("node:fs");
const path=require("node:path");
const {spawn}=require("node:child_process");
const {createRequire}=require("node:module");
const dir=path.resolve(process.argv[2]), out=path.resolve(process.argv[3]);
const port=Number(process.env.RESOURCE_CDP_PORT||9334);
const WebSocket=createRequire(path.join(dir,"package.json"))("ws");
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const assert=(cond,msg)=>{if(!cond)throw Error(msg)};
fs.mkdirSync(out,{recursive:true});
const config=path.join(dir,"karma.section-store-resource.cjs");
fs.writeFileSync(config,`const base=require("./karma.conf.cjs");
module.exports=function(config){base(config);config.set({
client:{clearContext:false,jasmine:{random:false}},
customLaunchers:{ResourceChrome:{base:"ChromeHeadless",flags:["--remote-debugging-port=${port}","--enable-precise-memory-info","--no-sandbox","--disable-dev-shm-usage"]}},
browsers:["ResourceChrome"],browserNoActivityTimeout:600000,
browserDisconnectTimeout:600000,reporters:["progress"]});};\n`);
const log=fs.createWriteStream(path.join(out,"browser.log"));
const child=spawn("npm",["test","--","--include=src/app/view/editor-main-view/data-views/section-store-resource.research.spec.ts","--watch=false","--code-coverage=false","--browsers=ResourceChrome","--karma-config=karma.section-store-resource.cjs"],{cwd:dir,env:process.env,stdio:["ignore","pipe","pipe"]});
child.stdout.pipe(log);child.stderr.pipe(log);
let exited=false,exitCode=null;child.on("exit",code=>{exited=true;exitCode=code});
let ws,seq=0;const pending=new Map();let trace=[],traceDone;
function send(method,params={}){
  return new Promise((resolve,reject)=>{
    const id=++seq;
    const timeout=setTimeout(()=>{pending.delete(id);reject(Error("CDP timeout "+method))},30000);
    pending.set(id,{resolve,reject,timeout});
    ws.send(JSON.stringify({id,method,params}));
  });
}
async function connect(){
  for(let i=0;i<600;i++){
    if(exited)throw Error("Browser test exited early: "+exitCode);
    try{
      const targets=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
      const t=targets.find(x=>x.type==="page"&&x.url.includes("9876"));
      if(t){
        ws=new WebSocket(t.webSocketDebuggerUrl);
        await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
        ws.on("message",data=>{
          const m=JSON.parse(data);
          if(m.id&&pending.has(m.id)){
            const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timeout);
            m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);
          }else if(m.method==="Tracing.dataCollected")trace.push(...m.params.value);
          else if(m.method==="Tracing.tracingComplete"&&traceDone)traceDone();
        });
        return;
      }
    }catch{}
    await delay(200);
  }
  throw Error("Could not connect to Karma Chrome target");
}
async function evaluate(expression){
  const r=await send("Runtime.evaluate",{expression,returnByValue:true});
  if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function metric(){
  return Object.fromEntries((await send("Performance.getMetrics")).metrics.map(x=>[x.name,x.value]));
}
function gcEvents(name){
  const start=trace.find(x=>x.name==="TimeStamp"&&x.args?.data?.message==="section1421-start:"+name);
  const end=trace.find(x=>x.name==="TimeStamp"&&x.args?.data?.message==="section1421-end:"+name);
  assert(start&&end,"Missing trace timestamps "+name);
  const events=trace.filter(x=>x.pid===start.pid&&x.tid===start.tid&&x.ts>=start.ts&&x.ts<=end.ts&&["X","B"].includes(x.ph));
  return {minor:events.filter(x=>x.name==="MinorGC").length,major:events.filter(x=>x.name==="MajorGC").length,observedGCNames:[...new Set(events.filter(x=>/GC|Scavenge|MarkCompact/i.test(x.name)).map(x=>x.name))],rendererPid:start.pid,rendererTid:start.tid};
}
(async()=>{
  const results=[];
  try{
    await connect();
    await send("Runtime.enable");await send("Performance.enable",{timeDomain:"threadTicks"});
    const begin=Date.now();
    while(Date.now()-begin<600000){
      if(exited)throw Error("Browser exited before completion: "+exitCode);
      const state=await evaluate("window.__section1421Resource?.state || 'waiting'");
      if(state==="done")break;
      if(state!=="ready"){await delay(30);continue;}
      const name=await evaluate("window.__section1421Resource.phase");
      await send("HeapProfiler.collectGarbage");
      const before=await metric();
      trace=[];
      await send("Tracing.start",{categories:"devtools.timeline,v8,disabled-by-default-v8.gc",options:"record-as-much-as-possible",transferMode:"ReportEvents"});
      await evaluate("window.__section1421Resource.state='go'");
      while(true){
        if(exited)throw Error("Browser exited during "+name);
        if(await evaluate("window.__section1421Resource.state")==="finished")break;
        await delay(50);
      }
      const after=await metric();
      const payload=await evaluate("({samples:window.__section1421Resource.samples,data:window.__section1421Resource.data})");
      const complete=new Promise(r=>{traceDone=r});
      await send("Tracing.end");await complete;traceDone=null;
      const gc=gcEvents(name);
      await send("HeapProfiler.collectGarbage");
      const retained=await metric();
      assert(Number.isFinite(before.TaskDuration)&&Number.isFinite(after.TaskDuration),"TaskDuration absent");
      assert(Number.isFinite(retained.JSHeapUsedSize),"heap metric absent");
      const result={name,...payload.data,samples:payload.samples,heapBeforeBytes:before.JSHeapUsedSize,heapAfterBytes:after.JSHeapUsedSize,retainedHeapBytes:retained.JSHeapUsedSize,taskCpuMs:(after.TaskDuration-before.TaskDuration)*1000,scriptCpuMs:(after.ScriptDuration-before.ScriptDuration)*1000,gc};
      results.push(result);
      fs.writeFileSync(path.join(out,"metrics.json"),JSON.stringify(results,null,2));
      console.log(name,"samples",result.samples.length,"heap",result.retainedHeapBytes,"cpu",result.taskCpuMs,"gc",gc.minor,gc.major,"edges",result.edges);
      await evaluate("window.__section1421Resource.state='continue'");
      if(results.length===10)break;
    }
    assert(results.length===10,"Incomplete phases: "+results.length);
    for(let i=0;i<600&&!exited;i++)await delay(100);
    assert(exited&&exitCode===0,"Karma did not pass: "+exitCode);
    console.log("RESOURCE PROBE PASS");
  }catch(e){console.error(e);process.exitCode=1}
  finally{if(ws)ws.close();if(!exited)child.kill("SIGTERM");log.end();}
})();
