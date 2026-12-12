import {writeFileSync} from "node:fs";
import "@angular/compiler";
import "@angular/localize/init";
import {UndoService} from "./src/app/services/data/undo.service";
import {DataService} from "./src/app/services/data/data.service";
import {NodeService} from "./src/app/services/data/node.service";
import {ResourceService} from "./src/app/services/data/resource.service";
import {TrainrunService} from "./src/app/services/data/trainrun.service";
import {TrainrunSectionService} from "./src/app/services/data/trainrunsection.service";
import {BaseDataService} from "./src/app/services/data/basedata.service";
import {NoteService} from "./src/app/services/data/note.service";
import {LogService} from "./src/app/logger/log.service";
import {LogPublishersService} from "./src/app/logger/log.publishers.service";
import {LabelGroupService} from "./src/app/services/data/labelgroup.service";
import {LabelService} from "./src/app/services/data/label.service";
import {FilterService} from "./src/app/services/ui/filter.service";
import {NetzgrafikColoringService} from "./src/app/services/data/netzgrafikColoring.service";
import {NetzgrafikUnitTesting} from "./src/integration-testing/netzgrafik.unit.testing";
import {OriginDestinationService} from "./src/app/services/analytics/origin-destination/components/origin-destination.service";

if (typeof document !== "undefined" || typeof window !== "undefined") throw new Error("Not a true no-browser environment");
let stage="construct services";
let data:DataService|undefined,section:TrainrunSectionService|undefined,filter:FilterService|undefined;
try {
  const base=new BaseDataService(),resource=new ResourceService(),groups=new LabelGroupService(),labels=new LabelService(groups);
  filter=new FilterService(labels,groups);
  const train=new TrainrunService(new LogService(new LogPublishersService()),labels,filter);
  section=new TrainrunSectionService(train,filter);
  const node=new NodeService(resource,train,section,labels,filter),note=new NoteService(labels,filter),coloring=new NetzgrafikColoringService();
  data=new DataService(resource,node,section,train,base,note,labels,groups,filter,coloring);
  stage="load actual fixture";
  const input=NetzgrafikUnitTesting.getUnitTestNetzgrafik();
  if(input.nodes.length===0||input.trainrunSections.length===0)throw new Error("Empty fixture");
  data.loadNetzgrafikDto(input,false,false);
  stage="explicit OD query";
  const od=new OriginDestinationService(node,data,train);
  const ids=node.getNodes().map(n=>n.getId()),trains=train.getTrainruns().map(t=>t.getId());
  const result=od.originDestinationData({nodeIds:ids,trainrunIds:trains,connectionPenalty:5});
  if(result.length!==ids.length*(ids.length-1)||!result.some(r=>r.found))throw new Error("Unexpected OD result");
  stage="explicit scenario mutation";
  const before=JSON.stringify(data.getNetzgrafikDto()),n=node.getNodes()[0];
  node.changeConnectionTime(n.getId(),n.getConnectionTime()+7);
  if(JSON.stringify(data.getNetzgrafikDto())===before)throw new Error("Mutation did not persist");
  stage="parameterized create and delete lifecycle";
  const newNodes=[0,1,2].map(i=>node.addNodeWithPosition(3300+640*i,3300,"H"+i,"Headless "+i));
  const a=section.createTrainrunSection(newNodes[0].getId(),newNodes[1].getId(),false,{kind:"new"});
  const tid=a.getTrainrunId(),b=section.createTrainrunSection(newNodes[1].getId(),newNodes[2].getId(),false,{kind:"existing",trainrunId:tid});
  const q={nodeIds:newNodes.map(n=>n.getId()),trainrunIds:[tid],connectionPenalty:5};
  const rows=od.originDestinationData(q);
  if(rows.length!==6||rows.some(r=>!r.found))throw Error("Headless new train has incomplete OD");
  const tr=train.getTrainrunFromId(tid),freq=data.getTrainrunFrequencies().find(f=>f.id!==tr.getTrainrunFrequency().id&&f.frequency>7);
  if(!freq)throw Error("Missing frequency control");
  train.updateTrainrunFrequency(tr,freq,7);
  const edited=JSON.stringify(data.getNetzgrafikDto()),expected=od.originDestinationData(q);
  // Transfer the actual Node-produced candidate to a separate browser test runtime.
  writeFileSync("r5-headless-result.json",JSON.stringify({dto:JSON.parse(edited),query:q,rows:expected,trainrunId:tid,sectionIds:[a.getId(),b.getId()],nodeIds:q.nodeIds}));
  stage="serialize and reload";
  data.loadNetzgrafikDto(JSON.parse(edited),false,false);
  if(JSON.stringify(od.originDestinationData(q))!==JSON.stringify(expected))throw Error("Reload OD mismatch");
  if(train.getTrainrunFromId(tid).getTrainrunFrequency().id!==freq.id)throw Error("Reload frequency mismatch");
  section.deleteTrainrunSection(b.getId());
  if(section.getTrainrunSectionFromId(b.getId())||node.getNodes().some(n=>n.getPorts().some(p=>p.getTrainrunSection().getId()===b.getId())))throw Error("Stale deleted section");
  stage="complete";
  console.log("R5_HEADLESS "+JSON.stringify({document:typeof document,window:typeof window,stage,blocked:false,nodes:ids.length,rows:result.length,candidateRows:rows.length,createdSections:2,frequencyEdit:true,reloadODParity:true,deletedSectionCleanup:true,scope:"one scenario with explicitly disabled stylesheet installation; no DOM shim; no multi-scenario or general undo guarantee"}));
  // Characterize whether the existing UndoService respects headless load mode.
  // Its current internal reload does not pass the per-call styles flag.
  const undo=new UndoService(data,train,filter);
  try{
    undo.reset(987);
    await new Promise(r=>setTimeout(r,60));
    const original=JSON.stringify(data.getNetzgrafikDto());
    const victim=node.getNodes()[0];
    node.changeConnectionTime(victim.getId(),victim.getConnectionTime()+13);
    await new Promise(r=>setTimeout(r,80));
    if(JSON.stringify(data.getNetzgrafikDto())===original)throw Error("Undo positive control did not change data");
    try{
      undo.undo();
      if(JSON.stringify(data.getNetzgrafikDto())!==original)throw Error("Undo did not restore DTO");
      console.log("R5_HEADLESS_UNDO "+JSON.stringify({blocked:false,restored:true}));
    }catch(e){
      const error=e as Error;
      console.log("R5_HEADLESS_UNDO "+JSON.stringify({blocked:true,error:error.message,scope:"existing UndoService reload path; not full rollback acceptance"}));
      if(!(error instanceof ReferenceError)||!/document|CSSStyleSheet/.test(error.message))throw error;
    }
  }finally{undo.ngOnDestroy();}
} catch(error) {
  const e=error as Error;
  console.log("R5_HEADLESS "+JSON.stringify({document:typeof document,window:typeof window,stage,blocked:true,name:e.name,message:e.message,stack:e.stack?.split("\n").slice(0,7),scope:"real Node runtime and service graph, no DOM polyfill"}));
  throw e;
} finally {
  section?.ngOnDestroy();filter?.ngOnDestroy();data?.ngOnDestroy();
}
