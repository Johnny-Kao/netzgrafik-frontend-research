// R5 S2 feasibility, research-only. No independent business implementation.
import {DataService} from "../data/data.service";
import {NodeService} from "../data/node.service";
import {ResourceService} from "../data/resource.service";
import {TrainrunService} from "../data/trainrun.service";
import {TrainrunSectionService} from "../data/trainrunsection.service";
import {BaseDataService} from "../data/basedata.service";
import {NoteService} from "../data/note.service";
import {LogService} from "../../logger/log.service";
import {LogPublishersService} from "../../logger/log.publishers.service";
import {LabelGroupService} from "../data/labelgroup.service";
import {LabelService} from "../data/label.service";
import {FilterService} from "./filter.service";
import {NetzgrafikColoringService} from "../data/netzgrafikColoring.service";
import {LoadPerlenketteService} from "../../perlenkette/service/load-perlenkette.service";
import {UiInteractionService} from "./ui.interaction.service";
import {ViewportCullService} from "./viewport.cull.service";
import {UndoService} from "../data/undo.service";
import {AutoSaveService} from "../data/auto-save.service";
import {NetzgrafikUnitTesting} from "../../../integration-testing/netzgrafik.unit.testing";



import {EditorMainViewComponent} from "../../view/editor-main-view/editor-main-view.component";
import {CopyService} from "../data/copy.service";
import {LevelOfDetail, LevelOfDetailService} from "./level.of.detail.service";
import {PositionTransformationService} from "../util/position.transformation.service";
import {AutoLayoutService} from "../util/auto-layout.service";
import {Vec2D} from "../../utils/vec2D";
import {StreckengrafikDrawingContext} from "../../streckengrafik/model/util/streckengrafik.drawing.context";



import {StaticDomTags as T} from "../../view/editor-main-view/data-views/static.dom.tags";
import {D3Utils} from "../../view/editor-main-view/data-views/d3.utils";
import {ConnectionsView} from "../../view/editor-main-view/data-views/connections.view";
import {PreviewLineMode} from "../../view/editor-main-view/data-views/trainrunsection.previewline.view";
import {EditorMode} from "../../view/editor-menu/editor-mode";
import {TrainrunDialogType} from "../../view/dialogs/trainrun-and-section-dialog/trainrun-and-section-dialog.component";
import {VersionControlService} from "../data/version-control.service";
import {VariantDto,VersionDto} from "../../api/generated";
import {IsTrainrunSelectedService} from "../data/is-trainrun-section.service";
import {Sg1LoadTrainrunItemService} from "../../streckengrafik/services/sg-1-load-trainrun-item.service";
import {HttpErrorResponse} from "@angular/common/http";
import {of,throwError} from "rxjs";


import {OriginDestinationService} from "../analytics/origin-destination/components/origin-destination.service";


import {NetzgrafikDto} from "../../data-structures/business.data.structures";
import {EditorToolsViewComponent} from "../../view/editor-tools-view-component/editor-tools-view.component";
import {NetzgrafikImportService} from "../data/netzgrafik-import.service";
import {TrainrunTabComponent} from "../../view/dialogs/trainrun-and-section-dialog/trainrun-tab/trainrun-tab.component";
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));

function scenario(){
  const base=new BaseDataService(),resource=new ResourceService(),groups=new LabelGroupService(),labels=new LabelService(groups),filter=new FilterService(labels,groups);
  const logger=new LogService(new LogPublishersService()),train=new TrainrunService(logger,labels,filter);
  const section=new TrainrunSectionService(train,filter),node=new NodeService(resource,train,section,labels,filter),note=new NoteService(labels,filter),coloring=new NetzgrafikColoringService();
  const data=new DataService(resource,node,section,train,base,note,labels,groups,filter,coloring);
  const undo=new UndoService(data,train,filter),autosave=new AutoSaveService(data);
  const versions=new VersionControlService(null,null,data,autosave,undo,logger);
  const od=new OriginDestinationService(node,data,train);
  const read=()=>structuredClone(data.getNetzgrafikDto());
  return {base,resource,groups,labels,filter,logger,train,section,node,note,coloring,data,undo,autosave,versions,od,read,
    destroy:()=>{versions.ngOnDestroy();autosave.ngOnDestroy();undo.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();}};
}
type S=ReturnType<typeof scenario>;
function mount(s:S){
  const {node,train,section,filter,note,base,coloring,data,undo,versions}=s;
  const pk=new LoadPerlenketteService(train,section,node,filter);
  const ui=new UiInteractionService(filter,node,note,base,section,train,coloring,pk,data);
  const cull=new ViewportCullService(ui,node,note,section),lod=new LevelOfDetailService(ui);
  const copy=new CopyService(data,train,section,node,note,filter,ui,undo);
  const position=new PositionTransformationService(section,node,note,ui,cull),layout=new AutoLayoutService(node,ui,train,section,cull);
  const root=document.createElement("div");root.id="main-drawing-container-root";root.style.cssText="width:1200px;height:800px;position:relative";
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.id="graphContainer";svg.setAttribute("width","1200");svg.setAttribute("height","800");root.appendChild(svg);document.body.appendChild(root);
  const controller=new EditorMainViewComponent(node,section,train,filter,ui,note,undefined,data,undo,copy,cull,lod,versions,position,layout);
  controller.init();
  const importer=new NetzgrafikImportService(data,node,train,section,s.resource,filter,ui,s.logger);
  const tools=new EditorToolsViewComponent(data,train,node,filter,ui,base,s.labels,s.logger,versions,cull,lod,s.od,importer);
  return {controller,svg,ui,importer,tools,fullRender:()=>{lod.disableLevelOfDetailRendering();cull.onViewportChangeUpdateRendering(false);},destroy:()=>{controller.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();ui.ngOnDestroy();pk.ngOnDestroy();root.remove();}};
}
function validate(d:NetzgrafikDto){
  const nodes=new Map(d.nodes.map(n=>[n.id,n])),sections=new Map(d.trainrunSections.map(s=>[s.id,s])),trains=new Set(d.trainruns.map(t=>t.id)),resources=new Set(d.resources.map(r=>r.id));
  expect(nodes.size).toBe(d.nodes.length);expect(sections.size).toBe(d.trainrunSections.length);expect(trains.size).toBe(d.trainruns.length);
  for(const n of d.nodes){
    expect(resources.has(n.resourceId)).toBeTrue();
    const ports=new Map(n.ports.map(p=>[p.id,p]));expect(ports.size).toBe(n.ports.length);
    for(const p of n.ports){const s=sections.get(p.trainrunSectionId);expect(s).toBeDefined();expect(s?.sourceNodeId===n.id&&s?.sourcePortId===p.id||s?.targetNodeId===n.id&&s?.targetPortId===p.id).toBeTrue();}
    for(const x of [...n.transitions,...n.connections]){expect(ports.has(x.port1Id)&&ports.has(x.port2Id)).toBeTrue();}
  }
  for(const s of d.trainrunSections){
    expect(trains.has(s.trainrunId)).toBeTrue();expect(nodes.get(s.sourceNodeId)?.ports.some(p=>p.id===s.sourcePortId&&p.trainrunSectionId===s.id)).toBeTrue();
    expect(nodes.get(s.targetNodeId)?.ports.some(p=>p.id===s.targetPortId&&p.trainrunSectionId===s.id)).toBeTrue();
  }
}
const projection=(d:NetzgrafikDto)=>({trains:d.trainruns.map(t=>({...t})).sort((a,b)=>a.id-b.id),sections:d.trainrunSections.map(s=>({trainrunId:s.trainrunId,source:s.sourceNodeId,target:s.targetNodeId,sourceArrival:s.sourceArrival,sourceDeparture:s.sourceDeparture,targetArrival:s.targetArrival,targetDeparture:s.targetDeparture,travelTime:s.travelTime,backwardTravelTime:s.backwardTravelTime,numberOfStops:s.numberOfStops,sourceSymmetry:s.sourceSymmetry,targetSymmetry:s.targetSymmetry})).sort((a,b)=>a.trainrunId-b.trainrunId||a.source-b.source||a.target-b.target),
 nodes:d.nodes.map(n=>({id:n.id,ports:n.ports.map(p=>{const s=d.trainrunSections.find(s=>s.id===p.trainrunSectionId)!;return [s.trainrunId,s.sourceNodeId,s.targetNodeId]}).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))),
 transitions:n.transitions.map(t=>[t.port1Id,t.port2Id].map(id=>{const p=n.ports.find(p=>p.id===id)!;const s=d.trainrunSections.find(s=>s.id===p.trainrunSectionId)!;return [s.trainrunId,s.sourceNodeId,s.targetNodeId]}).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))})).sort((a,b)=>a.id-b.id)});
// JSON contract omits undefined properties; retain full serialized fields, including warnings when present.
const jsonDto=(d:NetzgrafikDto):NetzgrafikDto=>JSON.parse(JSON.stringify(d));
const filterState=(s:S)=>{const {id:copyId,...attributes}=s.filter.getActiveFilterSetting().getDto();return {activeId:s.filter.getActiveFilterSettingId(),attributes,override:s.filter.isTemporaryDisableFilteringOfItemsInViewEnabled(),emptyOverride:s.filter.isTemporaryEmptyAndNonStopFilteringSwitchedOff()};};
const selection=(s:S)=>({train:s.train.getSelectedTrainrun()?.getId(),section:s.section.getSelectedTrainrunSection()?.getId(),nodes:s.node.getSelectedNodes().map(n=>n.getId())});
const log=(id:string,details:any)=>console.log("R5_PARAMETER "+JSON.stringify({id,details}));

describe("R5 parameter-first prototypes",()=>{
 it("P1a explicit existing target, legacy parity, rejection and delete",()=>{
   const s=scenario(),t=scenario();
   try{
     s.data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
     const n=s.node.addNodeWithPosition(3100,3100,"EXTRA","Extra station");
     const input=s.read(),target=s.train.getTrainruns()[0].getId(),other=s.train.getTrainruns()[1].getId();
     const endpoint=s.train.getBothEndNodesWithTrainrunId(target).endNode2.getId();
     t.data.loadNetzgrafikDto(structuredClone(input));
     s.train.setTrainrunAsSelected(other);t.train.setTrainrunAsSelected(target);
     const savedSelection=selection(s),before=s.read(),ops:any[]=[],legacy:any[]=[];
     const sub=s.section.operation.subscribe(o=>ops.push(structuredClone(o))),sub2=t.section.operation.subscribe(o=>legacy.push(structuredClone(o)));
     try{
       expect(()=>s.section.createTrainrunSection(endpoint,n.getId(),false,{kind:"existing",trainrunId:-987})).toThrow();
       expect(()=>s.section.createTrainrunSection(-987,n.getId(),false,{kind:"new"})).toThrow();
       expect(s.read()).toEqual(before);expect(ops.length).toBe(0);expect(selection(s)).toEqual(savedSelection);
       const a=s.section.createTrainrunSection(endpoint,n.getId(),false,{kind:"existing",trainrunId:target});
       const b=t.section.createTrainrunSection(endpoint,n.getId(),false);
       expect(a.getTrainrunId()).toBe(target);expect(b.getTrainrunId()).toBe(target);
       expect(selection(s)).toEqual(savedSelection);
       const p=s.read(),q=t.read();validate(p);validate(q);
       expect(projection(p)).toEqual(projection(q));expect(ops).toEqual(legacy);
       expect(p.trainrunSections.length).toBe(before.trainrunSections.length+1);
       s.section.deleteTrainrunSection(a.getId());const deleted=s.read();validate(deleted);
       expect(deleted.trainrunSections.some(x=>x.id===a.getId())).toBeFalse();
       expect(deleted.nodes.every(n=>n.ports.every(p=>p.trainrunSectionId!==a.getId()))).toBeTrue();
       expect(deleted.trainruns.length).toBe(before.trainruns.length);
       log("P1a",{target,unrelatedSelected:other,legacyParity:true,selectionPreserved:true,invalidRejectedWithoutMutation:2,added:1,deleted:1,sectionOperations:ops.map(o=>[o.type,o.objectType,o.trainrun?.id]),scope:"semantic topology/time and operation parity, generated IDs/geometry not required identical"});
     }finally{sub.unsubscribe();sub2.unsubscribe();}
   }finally{s.destroy();t.destroy();}
 });
 it("P1b explicit OD scope independent of active selection/filter",()=>{
   const s=scenario();
   try{
     s.data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());s.node.unselectAllNodes();
     const ids=s.node.getNodes().map(n=>n.getId()),trains=s.train.getVisibleTrainruns().map(t=>t.getId()),penalty=s.data.getAnalyticsSettings().originDestinationSettings.connectionPenalty;
     const query={nodeIds:ids,trainrunIds:trains,connectionPenalty:penalty};
     const native=s.od.originDestinationData();expect(native.length).toBe(ids.length*(ids.length-1));expect(native.some(r=>r.found)).toBeTrue();
     expect(s.od.originDestinationData(query)).toEqual(native);
     s.node.selectNode(ids[0],false);s.node.selectNode(ids[1],false);
     const pair=s.od.originDestinationData();expect(pair.length).toBe(2);
     const pairQuery={...query,nodeIds:ids.slice(0,2)};expect(s.od.originDestinationData(pairQuery)).toEqual(pair);
     s.node.unselectAllNodes();s.node.selectNode(ids.at(-1)!,false);
     s.filter.disableFilterTrainrunCategory(s.train.getVisibleTrainruns()[0].getTrainrunCategory());
     const savedSelection=selection(s),savedFilter=filterState(s),before=s.read();
     expect(s.train.getVisibleTrainruns().length).toBeLessThan(trains.length);
     expect(s.od.originDestinationData(query)).toEqual(native);expect(s.od.originDestinationData(pairQuery)).toEqual(pair);
     expect(s.od.originDestinationData({...query,nodeIds:[]})).toEqual([]);
     const noTrains=s.od.originDestinationData({...query,trainrunIds:[]});expect(noTrains.length).toBe(native.length);expect(noTrains.every(r=>!r.found)).toBeTrue();
     for(const invalid of [{...query,nodeIds:[-1]},{...query,trainrunIds:[-1]},{...query,nodeIds:[ids[0],ids[0]]},{...query,connectionPenalty:NaN}])expect(()=>s.od.originDestinationData(invalid)).toThrow();
     expect(s.read()).toEqual(before);expect(selection(s)).toEqual(savedSelection);expect(filterState(s)).toEqual(savedFilter);
     log("P1b",{allRows:native.length,pairRows:pair.length,explicitTrainruns:trains.length,activeTrainruns:s.train.getVisibleTrainruns().length,invalidRejected:4,emptyExplicitScope:true,dtoAndUiStateUnchanged:true});
   }finally{s.destroy();}
 });
 it("P1c create candidate without mounted UI, load/review/manual edit/export/reload",async()=>{
   const source=scenario(),review=scenario();let ui:ReturnType<typeof mount>|undefined;
   try{
     source.data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
     const nodes=[0,1,2].map(i=>source.node.addNodeWithPosition(3100+640*i,3100,"P"+i,"Planning "+i));
     const selected=source.train.getTrainruns()[0].getId();source.train.setTrainrunAsSelected(selected);
     const a=source.section.createTrainrunSection(nodes[0].getId(),nodes[1].getId(),false,{kind:"new"});
     const tid=a.getTrainrunId();
     source.section.createTrainrunSection(nodes[1].getId(),nodes[2].getId(),false,{kind:"existing",trainrunId:tid});
     expect(tid).not.toBe(selected);expect(source.section.getAllTrainrunSectionsForTrainrun(tid).length).toBe(2);
     expect(source.train.getSelectedTrainrun()?.getId()).toBe(selected);
     source.train.updateTrainrunTitle(source.train.getTrainrunFromId(tid),"PARAMETER PLAN");
     const candidate=source.read();validate(candidate);
     const q={nodeIds:nodes.map(n=>n.getId()),trainrunIds:[tid],connectionPenalty:5};
     const sourceRows=source.od.originDestinationData(q);expect(sourceRows.length).toBe(6);expect(sourceRows.every(r=>r.found)).toBeTrue();
     review.data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());ui=mount(review);
     expect(ui.importer.importNetzgrafikJson(JSON.stringify(candidate))).toBeTrue();
     await wait(420);validate(review.read());expect(projection(jsonDto(review.read()))).toEqual(projection(jsonDto(candidate)));expect(review.od.originDestinationData(q)).toEqual(sourceRows);
     ui.fullRender();
     const renderedNodes=new Set(Array.from(ui.svg.querySelectorAll(T.NODE_ROOT_DOM_REF)).map(e=>(e as any).__data__?.node?.getId()));
     const renderedSections=new Set(Array.from(ui.svg.querySelectorAll(T.EDGE_LINE_DOM_REF)).map(e=>(e as any).__data__?.trainrunSection?.getId()));
     const plannedSections=candidate.trainrunSections.filter(x=>x.trainrunId===tid).map(x=>x.id);
     for(const n of nodes)expect(renderedNodes.has(n.getId())).toBeTrue();
     for(const id of plannedSections)expect(renderedSections.has(id)).toBeTrue();
     review.versions.loadNetzgrafikDTO(review.read());await wait(420);
     const pre=review.read();review.train.setTrainrunAsSelected(tid);
     const tr=review.train.getTrainrunFromId(tid),freq=review.data.getTrainrunFrequencies().find(f=>f.id!==tr.getTrainrunFrequency().id)!;
     const events:any[]=[],dirty:boolean[]=[];const sub=review.train.operation.subscribe(o=>events.push(structuredClone(o))),ds=review.autosave.modified$.subscribe(v=>dirty.push(v));
     try{
       TrainrunTabComponent.prototype.onFrequencyChanged.call({selectedTrainrun:tr,trainrunService:review.train,trainrunDialogParameter:{offset:7}} as any,freq);
       await wait(420);expect(tr.getTrainrunFrequency().id).toBe(freq.id);expect(dirty.at(-1)).toBeTrue();expect(events.some(e=>e.trainrun?.id===tid&&e.tags?.includes("frequencyId"))).toBeTrue();
       const edited=review.read();expect(edited).not.toEqual(pre);validate(edited);
       const blobs:Blob[]=[];const native=URL.createObjectURL.bind(URL);spyOn(URL,"createObjectURL").and.callFake((o:Blob|MediaSource)=>{if(o instanceof Blob)blobs.push(o);return native(o)});spyOn(HTMLAnchorElement.prototype,"click").and.stub();
       ui.tools.onSave();const exported=JSON.parse(await blobs.find(b=>b.type==="application/json")!.text()) as NetzgrafikDto;
       expect(exported).toEqual(jsonDto(edited));
       const editedRows=review.od.originDestinationData(q);review.versions.loadNetzgrafikDTO(exported);await wait(420);validate(review.read());
       expect(projection(jsonDto(review.read()))).toEqual(projection(jsonDto(edited)));expect(review.od.originDestinationData(q)).toEqual(editedRows);expect(dirty.at(-1)).toBeFalse();
       log("P1c",{candidateTrain:tid,candidateSections:2,odRows:sourceRows.length,candidateRenderedNodes:nodes.filter(n=>renderedNodes.has(n.getId())).length,candidateRenderedSections:plannedSections.filter(id=>renderedSections.has(id)).length,manualFrequency:freq.id,dirtyBeforeSave:true,exportEqualsEdited:true,roundtripProjectionEqual:true,operations:events.length,boundary:"browser without mounted UI for generation; actual import/controller and UI handler, not full dialog clicks, JSON local download"});
     }finally{sub.unsubscribe();ds.unsubscribe();}
   }finally{ui?.destroy();review.destroy();source.destroy();}
 },30000);
 it("P2 scenario isolation characterization, shared routing/style and ID lifetime",()=>{
   const a=scenario(),b=scenario();
   try{
     const input=NetzgrafikUnitTesting.getUnitTestNetzgrafik();input.metadata.trafficSide="leftHand";a.data.loadNetzgrafikDto(structuredClone(input));
     const sec=a.section.getTrainrunSections()[0];sec.routeEdgeAndPlaceText();const left=JSON.stringify(sec.getDto().path),before=a.read();
     const styles=[...document.adoptedStyleSheets],q={nodeIds:a.node.getNodes().map(n=>n.getId()),trainrunIds:a.train.getTrainruns().map(t=>t.getId()),connectionPenalty:5},rows=a.od.originDestinationData(q);
     const other=structuredClone(input);other.metadata.trafficSide="rightHand";
     const high=1000000;const empty=structuredClone(other.nodes[0]);empty.id=high;empty.resourceId=high;empty.ports=[];empty.transitions=[];empty.connections=[];empty.betriebspunktName="B_ONLY";other.nodes.push(empty);other.resources.push({...other.resources[0],id:high});
     b.data.loadNetzgrafikDto(other);b.node.changeConnectionTime(b.node.getNodes()[0].getId(),99);
     expect(a.read()).toEqual(before);expect(a.od.originDestinationData(q)).toEqual(rows);expect(a.data.getTrafficSide()).toBe("leftHand");
     const styleReplaced=styles.some(x=>!document.adoptedStyleSheets.includes(x));
     sec.routeEdgeAndPlaceText();const afterOther=JSON.stringify(sec.getDto().path);
     const routeChanged=left!==afterOther;
     expect(routeChanged).toBeTrue();expect(styleReplaced).toBeTrue();
     a.data.setTrafficSide("leftHand");sec.routeEdgeAndPlaceText();expect(JSON.stringify(sec.getDto().path)).toEqual(left);
     const newA=a.node.addNodeWithPosition(7000,7000,"A_ONLY","A only");expect(b.node.getNodes().some(n=>n.getBetriebspunktName()==="A_ONLY")).toBeFalse();
     validate(a.read());validate(b.read());
     log("P2",{domainAndOdBeforeRerouteEqual:true,styleReplaced,routeChanged,restoredByResettingGlobalTrafficSide:true,scenarioATrafficSide:a.data.getTrafficSide(),scenarioBTrafficSide:b.data.getTrafficSide(),foreignHighId:high,newAId:newA.getId(),sharedIdCounterObserved:newA.getId()>high,boundary:"two independent service graphs in same browser, no DOM mounted, characterize global state rather than assert full isolation"});
   }finally{a.destroy();b.destroy();}
 });
});
