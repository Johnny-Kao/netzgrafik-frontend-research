// Whole-system source inventory. Static evidence, NOT a semantic proof or runtime call graph.
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import assert from "node:assert/strict";

const [frontArg, backArg, researchArg, outputArg] = process.argv.slice(2);
assert(frontArg && backArg && researchArg && outputArg, "frontend backend research output required");
const front=path.resolve(frontArg), back=path.resolve(backArg), research=path.resolve(researchArg), output=path.resolve(outputArg);
const require=createRequire(path.join(front,"package.json"));
const ts=require("typescript");
const git=(root,...args)=>execFileSync("git",args,{cwd:root,encoding:"utf8"});
const frontSha=git(front,"rev-parse","HEAD").trim(), backSha=git(back,"rev-parse","HEAD").trim();
assert.equal(frontSha,"60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d");
assert.equal(backSha,"a103a56ebb6943e037fae2dc7f01941c9d4d129b");
const files=root=>git(root,"ls-files","-z").split("\0").filter(Boolean).sort();
const ff=files(front), bf=files(back);
const rel=f=>path.relative(front,f).split(path.sep).join("/");
const isLocal=f=>f.startsWith("src/")&&!f.startsWith("../");
const isTest=p=>/\.spec\.ts$|(^|\/)(integration-testing|test|testing)(\/|$)|\.benchmark\.ts$/.test(p);
const group=p=>{
  if(p.startsWith("src/app/services/"))return p.split("/").slice(0,4).join("/");
  if(p.startsWith("src/app/view/"))return p.split("/").slice(0,4).join("/");
  return p.split("/").slice(0,3).join("/");
};
const roots=ff.filter(p=>p.startsWith("src/")&&p.endsWith(".ts")&&!isTest(p));
const cfg=ts.readConfigFile(path.join(front,"tsconfig.json"),ts.sys.readFile);
assert(!cfg.error, "tsconfig must parse");
const parsed=ts.parseJsonConfigFileContent(cfg.config,ts.sys,front, {noEmit:true,skipLibCheck:true,types:[]});
const program=ts.createProgram(roots.map(p=>path.join(front,p)),parsed.options);
const checker=program.getTypeChecker();
const found=new Set(), imports=[], calls=[], fieldAccess=[], events=[], globals=[], declarations=[], templates=[];
const summaryByFile={};
function location(n){
  const sf=n.getSourceFile();const p=rel(sf.fileName);
  if(!isLocal(p))return null;
  return {file:p,line:sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1};
}
function nodeName(n){return n.name?.getText(n.getSourceFile())||"<anonymous>";}
function owner(n){
  for(let p=n.parent;p;p=p.parent){
    if(ts.isMethodDeclaration(p)||ts.isConstructorDeclaration(p)||ts.isFunctionDeclaration(p)||ts.isGetAccessorDeclaration(p)||ts.isSetAccessorDeclaration(p)){
      const loc=location(p);
      return {...loc,name:(p.parent&&ts.isClassLike(p.parent)?nodeName(p.parent)+".":"")+nodeName(p)};
    }
    if(ts.isPropertyDeclaration(p)&&(ts.isArrowFunction(p.initializer??{})||ts.isFunctionExpression(p.initializer??{})))return {...location(p),name:nodeName(p)};
  }
  return {...location(n),name:"<module-or-initializer>"};
}
const targetOf=d=>d&&location(d)?{...location(d),name:nodeName(d)}:null;
const isAssignment=k=>k>=ts.SyntaxKind.FirstAssignment&&k<=ts.SyntaxKind.LastAssignment;
function accessMode(n){
  let p=n.parent;
  if(ts.isBinaryExpression(p)&&p.left===n&&isAssignment(p.operatorToken.kind))return p.operatorToken.kind===ts.SyntaxKind.EqualsToken?"write":"read-write";
  if((ts.isPrefixUnaryExpression(p)||ts.isPostfixUnaryExpression(p))&&[ts.SyntaxKind.PlusPlusToken,ts.SyntaxKind.MinusMinusToken].includes(p.operator))return "read-write";
  if(ts.isDeleteExpression(p))return "write";
  return "read";
}
function visit(n,sf,stats){
  const loc=location(n);
  if(ts.isImportDeclaration(n)||ts.isExportDeclaration(n)){
    const spec=n.moduleSpecifier;
    if(spec&&ts.isStringLiteral(spec)){
      const resolved=ts.resolveModuleName(spec.text,sf.fileName,parsed.options,ts.sys).resolvedModule;
      const to=resolved?rel(resolved.resolvedFileName):null;
      imports.push({...loc,specifier:spec.text,target:to&&isLocal(to)?to:null,typeOnly:!!(n.isTypeOnly||n.importClause?.isTypeOnly),resolved:!!resolved});
    }
  }
  if(ts.isClassDeclaration(n)||ts.isInterfaceDeclaration(n)||ts.isFunctionDeclaration(n)||ts.isMethodDeclaration(n)||ts.isPropertyDeclaration(n)||ts.isConstructorDeclaration(n)||ts.isGetAccessorDeclaration(n)||ts.isSetAccessorDeclaration(n)){
    declarations.push({...loc,name:nodeName(n),kind:ts.SyntaxKind[n.kind],owner:owner(n).name,static:!!n.modifiers?.some(m=>m.kind===ts.SyntaxKind.StaticKeyword),readonly:!!n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ReadonlyKeyword)});
    stats.declarations++;
  }
  if(ts.isCallExpression(n)||ts.isNewExpression(n)){
    const expr=n.expression, method=ts.isPropertyAccessExpression(expr)?expr.name.text:expr.getText(sf).slice(0,160);
    const sig=checker.getResolvedSignature(n);
    const d=sig?.declaration;
    const target=targetOf(d);
    const from=owner(n);
    calls.push({...loc,owner:from.name,ownerLine:from.line,method,target,resolution:target?"project":d?"external-or-library":"unresolved"});
    stats.calls++;
    if(["next","emit","subscribe","pipe","combineLatest","merge","debounceTime","distinctUntilChanged","takeUntil"].includes(method)){
      events.push({...loc,owner:from.name,method,expression:expr.getText(sf).slice(0,240),target});
    }
    if(["push","pop","splice","shift","unshift","sort","reverse","fill","copyWithin","set","add","delete","clear"].includes(method)&&ts.isPropertyAccessExpression(expr)){
      fieldAccess.push({...loc,owner:from.name,mode:"possible-mutator-call",member:expr.expression.getText(sf).slice(0,160),method,target});
    }
  }
  if(ts.isPropertyAccessExpression(n)||ts.isElementAccessExpression(n)){
    const member=ts.isPropertyAccessExpression(n)?n.name:n.argumentExpression;
    if(member){
      const symbol=checker.getSymbolAtLocation(member);
      const ds=symbol?.declarations??[];
      const targets=ds.map(targetOf).filter(Boolean);
      const mode=accessMode(n);
      if(targets.length||mode!=="read"){
        fieldAccess.push({...loc,owner:owner(n).name,mode,member:member.getText(sf).slice(0,160),targets});
      }
    }
  }
  if(ts.isIdentifier(n)&&["window","document","localStorage","sessionStorage","CSSStyleSheet","navigator","history","requestAnimationFrame"].includes(n.text)){
    if(!(ts.isPropertyAccessExpression(n.parent)&&n.parent.name===n)){
      const symbol=checker.getSymbolAtLocation(n);
      const local=(symbol?.declarations??[]).some(d=>location(d));
      globals.push({...loc,owner:owner(n).name,identifier:n.text,resolution:local?"local-shadow-or-member":"possible-browser-global"});
    }
  }
  ts.forEachChild(n,c=>visit(c,sf,stats));
}
for(const p of roots){
  const sf=program.getSourceFile(path.join(front,p));
  assert(sf,"missing compiler source "+p);
  found.add(p);
  const stats={lines:sf.getLineStarts().length,declarations:0,calls:0,group:group(p)};
  summaryByFile[p]=stats;
  ts.forEachChild(sf,n=>visit(n,sf,stats));
}
assert.equal(found.size,roots.length);
for(const p of ff.filter(p=>p.startsWith("src/")&&p.endsWith(".html")&&!isTest(p))){
  const source=fs.readFileSync(path.join(front,p),"utf8");
  // Lexical template inventory; not Angular expression or directive resolution.
  const bindings=Array.from(source.matchAll(/(?:\(\s*([^)]+)\s*\)|\[\s*([^\]]+)\s*\])\s*=\s*(["'])([\s\S]*?)\3/g),m=>({line:source.slice(0,m.index).split("\n").length,kind:m[1]?"event":"input",name:m[1]??m[2],expression:m[4].slice(0,300)}));
  templates.push({file:p,lines:source.split("\n").length,bindings});
}
function counts(xs,key){
  const o={};for(const x of xs){const k=key(x);o[k]=(o[k]||0)+1;}return Object.fromEntries(Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])));
}
function moduleMatrix(edges){
  return counts(edges,e=>group(e.file)+" -> "+group(e.target.file??e.target));
}
function scc(nodes,edges){
  const adj=new Map(nodes.map(n=>[n,new Set()]));
  for(const [a,b] of edges)if(adj.has(a)&&adj.has(b))adj.get(a).add(b);
  let i=0;const index=new Map(),low=new Map(),stack=[],on=new Set(),out=[];
  function walk(v){
    index.set(v,i);low.set(v,i++);stack.push(v);on.add(v);
    for(const w of adj.get(v)){if(!index.has(w)){walk(w);low.set(v,Math.min(low.get(v),low.get(w)));}else if(on.has(w))low.set(v,Math.min(low.get(v),index.get(w)));}
    if(low.get(v)===index.get(v)){let w;const c=[];do{w=stack.pop();on.delete(w);c.push(w);}while(w!==v);if(c.length>1)out.push(c.sort());}
  }
  for(const v of nodes)if(!index.has(v))walk(v);
  return out.sort((a,b)=>b.length-a.length||a[0].localeCompare(b[0]));
}
const runtimeImports=imports.filter(e=>e.target&&!e.typeOnly);
const localCalls=calls.filter(e=>e.target);
const cycles=scc(roots,runtimeImports.map(e=>[e.file,e.target]));
const backend=bf.filter(p=>p.startsWith("src/main/")&&/\.(java|sql|yml)$/.test(p)).map(p=>{
  const s=fs.readFileSync(path.join(back,p),"utf8");
  return {file:p,lines:s.split("\n").length,anchors:s.split("\n").flatMap((line,i)=>/^\s*(?:@(?:Transactional|RequestMapping|GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping)\b|(?:public\s+)?(?:class|interface|record|enum)\b|CREATE TABLE\b|ALTER TABLE\b)/.test(line)?[{line:i+1,text:line.trim()}]:[])};
});
const evidence=path.join(research,"research/architecture-readiness/evidence");
const coverage=JSON.parse(fs.readFileSync(path.join(evidence,"R2H-coverage-review-05.json"),"utf8"));
const dependency=JSON.parse(fs.readFileSync(path.join(evidence,"R3B-dependency-review-02.json"),"utf8"));
const coverageMap=new Map(coverage.rows.map(x=>[x.id,x]));
assert.equal(coverageMap.size,89);assert.equal(dependency.rows.length,89);
const ledger=dependency.rows.map(r=>{assert(coverageMap.has(r.id),r.id);return {...r,acceptance:coverageMap.get(r.id),r4Status:"requires semantic call-path review; not certified by static indexing"};});
const result={frontSha,backSha,typescript:ts.version,frontendTrackedFiles:ff.length,backendTrackedFiles:bf.length,sourceTs:roots.length,sourceHtml:templates.length,backendMainFiles:backend.length,frontendTestTs:ff.filter(p=>p.endsWith(".ts")&&isTest(p)).length,modules:counts(roots,group),declarations:declarations.length,calls:counts(calls,e=>e.resolution),fieldAccess:counts(fieldAccess,e=>e.mode),eventSites:counts(events,e=>e.method),browserReferences:globals.length,importCycles:cycles.map(c=>({size:c.length,files:c})),crossModuleImports:moduleMatrix(runtimeImports.filter(e=>group(e.file)!==group(e.target))),crossModuleCalls:moduleMatrix(localCalls.filter(e=>group(e.file)!==group(e.target.file))),scenarios:ledger.length,acceptance:coverage.summary,dependencyCells:counts(ledger.flatMap(r=>Object.values(r.dependencies)),x=>x)};
assert(roots.length>100&&templates.length>20&&backend.length>20);
assert(events.some(x=>x.file.endsWith("data.service.ts")&&x.method==="subscribe"));
assert(calls.some(x=>x.file.endsWith("viewport.cull.service.ts")&&x.method==="nodesUpdated"&&x.target?.file.endsWith("node.service.ts")),"known cross-service edge must resolve");
assert(fieldAccess.some(x=>x.file.endsWith("node.model.ts")&&x.mode==="write"&&x.member==="positionX"),"known mutation must be indexed");
assert(globals.some(x=>x.file.endsWith("netzgrafikColoring.service.ts")&&x.identifier==="document"),"known browser dependency must be indexed");
fs.mkdirSync(output,{recursive:true});
for(const [name,value] of Object.entries({summary:result,sourceInventory:{frontend:ff,backend:bf,summaryByFile},imports,calls,fieldAccess,events,globals,declarations,templates,backend,ledger})){
  fs.writeFileSync(path.join(output,name+".json"),JSON.stringify(value,null,2)+"\n");
}
console.log("R4_SYSTEM_SUMMARY "+JSON.stringify({...result,importCycles:result.importCycles.map(c=>({size:c.size,files:c.files.slice(0,8)})),crossModuleCalls:Object.entries(result.crossModuleCalls).slice(0,25),crossModuleImports:Object.entries(result.crossModuleImports).slice(0,25)}));
console.log("PASS: source inventory, 89-family ledger reconciliation and three known-edge controls. Static candidates only.");
