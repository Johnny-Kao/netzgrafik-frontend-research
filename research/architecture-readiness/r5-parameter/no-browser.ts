import "@angular/compiler";
import "@angular/localize/init";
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
  data.loadNetzgrafikDto(input);
  stage="explicit OD query";
  const od=new OriginDestinationService(node,data,train);
  const ids=node.getNodes().map(n=>n.getId()),trains=train.getTrainruns().map(t=>t.getId());
  const result=od.originDestinationData({nodeIds:ids,trainrunIds:trains,connectionPenalty:5});
  if(result.length!==ids.length*(ids.length-1)||!result.some(r=>r.found))throw new Error("Unexpected OD result");
  stage="explicit scenario mutation";
  const before=JSON.stringify(data.getNetzgrafikDto()),n=node.getNodes()[0];
  node.changeConnectionTime(n.getId(),n.getConnectionTime()+7);
  if(JSON.stringify(data.getNetzgrafikDto())===before)throw new Error("Mutation did not persist");
  console.log("R5_HEADLESS "+JSON.stringify({document:typeof document,window:typeof window,stage,blocked:false,nodes:ids.length,rows:result.length,scope:"real service graph, load, explicit query and mutation; not complete headless acceptance"}));
} catch(error) {
  const e=error as Error;
  console.log("R5_HEADLESS "+JSON.stringify({document:typeof document,window:typeof window,stage,blocked:true,name:e.name,message:e.message,stack:e.stack?.split("\n").slice(0,7),scope:"real Node runtime and service graph, no DOM polyfill"}));
  if(!(e instanceof ReferenceError)||!/document|CSSStyleSheet|window/.test(e.message))throw e;
} finally {
  section?.ngOnDestroy();filter?.ngOnDestroy();data?.ngOnDestroy();
}
