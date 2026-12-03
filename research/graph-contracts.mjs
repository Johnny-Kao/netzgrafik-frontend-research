// Research-only contract harness. Run from repo root: node research/graph-contracts.mjs
// Executes upstream graph and iterator source after removing type-only imports.
// Angular services and domain objects are represented by narrowly scoped doubles;
// this is not a native Angular integration test.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const load = (path) => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const noImports = (s) => s.replace(/^import\s[\s\S]*?;\s*$/gm, '');
const asModule = async (s) => {
  const dir=mkdtempSync(join(tmpdir(),'nge-contract-'));
  try {
    const input=join(dir,'source.mts');
    writeFileSync(input,s);
    execFileSync('tsc',[input,'--target','ES2022','--module','ESNext','--noCheck','--outDir',dir],{stdio:'pipe',cwd:dir});
    return await import('data:text/javascript;base64,' + readFileSync(join(dir,'source.mjs')).toString('base64'));
  } finally { rmSync(dir,{recursive:true,force:true}); }
};
const graph = await asModule(noImports(load('src/app/view/util/origin-destination-graph.ts')));
const {TrainrunIterator} = await asModule(noImports(load('src/app/services/util/trainrun.iterator.ts')));
const trainrunSource = load('src/app/services/data/trainrun.service.ts');
const rootStart = trainrunSource.indexOf('public getRootIterators()');
const rootEnd = trainrunSource.indexOf('\n  getBothEndNodesWithTrainrunId',rootStart);
if(rootStart < 0 || rootEnd < 0) throw Error('Root iterator source boundary changed');
const {RootService} = await asModule('export class RootService {\n' + trainrunSource.slice(rootStart,rootEnd) + '\n}');
const log = {error: (...args)=>{throw Error(String(args[0]));}};
const train = {getId:()=>1, getFrequency:()=>60, isRoundTrip:()=>true};
function network(ids, edges, nonStopNodes=[]) {
  const nodes = new Map(ids.map(id=>[id,{
    getId:()=>id, getConnectionTime:()=>5,
    isNonStop:()=>nonStopNodes.includes(id)
  }]));
  const sections=edges.map(([id,a,b,forwardDeparture,forwardArrival,backDeparture,backArrival])=>({
    getId:()=>id,getTrainrunId:()=>1,getTrainrun:()=>train,
    getSourceNode:()=>nodes.get(a),getTargetNode:()=>nodes.get(b),
    getSourceNodeId:()=>a,getTargetNodeId:()=>b,
    getSourceDepartureDto:()=>({consecutiveTime:forwardDeparture}),
    getTargetArrivalDto:()=>({consecutiveTime:forwardArrival}),
    getTargetDepartureDto:()=>({consecutiveTime:backDeparture}),
    getSourceArrivalDto:()=>({consecutiveTime:backArrival})
  }));
  nodes.forEach(n=>{
    n.getOppositeNode=s=>s.getSourceNode()===n?s.getTargetNode():s.getSourceNode();
    n.getNextTrainrunSection=s=>sections.find(other=>other!==s && (other.getSourceNode()===n || other.getTargetNode()===n));
  });
  const svc=new RootService();
  svc.trainrunSectionService={getTrainrunSections:()=>sections};
  svc.getIterator=(n,s)=>new TrainrunIterator(log,n,s);
  const [g,successor,expansion]=graph.buildEdges([...nodes.values()],[...nodes.values()],[train],0,svc,120);
  return {nodes,sections,g,successor,expansion};
}
function calculate(net,origin,sectionId){
  // Extract the actual section-constrained edge filter from AnalyticsService.
  const src=load('src/app/services/analytics/analytics.service.ts');
  const start=src.indexOf('const filteredEdges =');
  const end=src.indexOf('const neighbors =',start);
  if(start<0||end<0) throw Error('Analytics filter source boundary changed');
  const {filterEdges}=new Function('return {filterEdges:(edges,departureNodeId,startTrainrunSectionId)=>{'+src.slice(start,end)+'return filteredEdges;}}')();
  const edges=filterEdges(net.g,origin,sectionId);
  const neighbors=graph.computeNeighbors(edges);
  return graph.computeShortestPaths(origin,neighbors,graph.topoSort(neighbors),net.successor,net.expansion);
}
const express=network([1,2,3],[[11,1,2,0,10,40,50],[12,2,3,10,20,30,40]],[2]);
const local=network([1,2,3],[[11,1,2,0,10,40,50],[12,2,3,11,21,29,39]]);
const gaps=network([1,2,3,4],[[11,1,2,0,10,50,60],[12,3,4,20,30,40,50]]);
const checks=[
  ['NGE-01 stopping control',true,calculate(local,1,11).has(3)],
  ['NGE-01 express unconstrained control',true,calculate(express,1).has(3)],
  ['NGE-01 express first section forward',true,calculate(express,1,11).has(3)],
  ['NGE-01 express first section reverse',true,calculate(express,3,12).has(1)],
  ['NGE-03 forward section order',[11,12],calculate(express,1).get(3)?.[2]],
  ['NGE-03 reverse section order',[12,11],calculate(express,3).get(1)?.[2]],
  ['NGE-02 first disconnected part control',true,calculate(gaps,1).has(2)],
  ['NGE-02 second disconnected part reachable',true,calculate(gaps,3).has(4)],
  ['NGE-02 no fictitious bridge control',false,calculate(gaps,1).has(4)]
];
let failures=0;
for(const [name,expected,actual] of checks){
  const pass=JSON.stringify(expected)===JSON.stringify(actual);
  if(!pass) failures++;
  console.log(JSON.stringify({name,expected,actual,status:pass?'PASS':'FAIL'}));
}
console.log(JSON.stringify({checks:checks.length,failures,node:process.version}));
process.exitCode=failures?1:0;
