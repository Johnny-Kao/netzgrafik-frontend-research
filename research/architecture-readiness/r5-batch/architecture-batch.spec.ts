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
  return {controller,svg,ui,importer,tools,cull,lod,pk,fullRender:()=>{lod.disableLevelOfDetailRendering();cull.onViewportChangeUpdateRendering(false);},destroy:()=>{controller.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();ui.ngOnDestroy();pk.ngOnDestroy();root.remove();}};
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


import demo from "../../sample-netzgrafik/netzgrafik_demo_standalone_github.json";
import {variant} from "./r5-batch-variant";
function replicated(count: number): NetzgrafikDto {
  const result: any = structuredClone(demo);
  if (result.nodes.some((n: any) => n.connections.length) || result.freeFloatingTexts.length ||
      result.labels.length || result.labelGroups.length) throw Error("Unexpected fixture shape");
  for (let i=1;i<count;i++) {
    const c: any = structuredClone(demo);
    const k = i*10000, dx=i*12000;
    for (const n of c.nodes) {
      n.id+=k; n.resourceId+=k; n.positionX+=dx;
      n.betriebspunktName+="_"+i; n.fullName+=" "+i;
      for (const p of n.ports) {p.id+=k; p.trainrunSectionId+=k;}
      for (const t of n.transitions) {t.id+=k; t.port1Id+=k; t.port2Id+=k;}
    }
    for (const s of c.trainrunSections) {
      s.id+=k; s.sourceNodeId+=k; s.targetNodeId+=k; s.sourcePortId+=k;
      s.targetPortId+=k; s.trainrunId+=k;
      // resourceId=0 is a shared sentinel in this fixture, not a resource object.
      for (const p of s.path?.path || []) p.x+=dx;
      for (const p of Object.values(s.path?.textPositions || {}) as any[]) p.x+=dx;
    }
    for (const t of c.trainruns) {t.id+=k; t.name+=" "+i;}
    for (const r of c.resources) r.id+=k;
    for (const key of ["nodes","trainruns","trainrunSections","resources"]) result[key].push(...c[key]);
  }
  const ids=new Set(result.nodes.map((n: any)=>n.id));
  const sections=new Set(result.trainrunSections.map((s: any)=>s.id));
  const trains=new Set(result.trainruns.map((t: any)=>t.id));
  const resources=new Set(result.resources.map((r: any)=>r.id));
  if(ids.size!==result.nodes.length||sections.size!==result.trainrunSections.length||
     trains.size!==result.trainruns.length||resources.size!==result.resources.length)
    throw Error("Duplicate fixture IDs");
  for(const n of result.nodes) {
    if(!resources.has(n.resourceId))throw Error("Missing node resource");
    const ports=new Set(n.ports.map((p: any)=>p.id));
    for(const p of n.ports)if(!sections.has(p.trainrunSectionId))throw Error("Missing port section");
    for(const t of n.transitions)if(!ports.has(t.port1Id)||!ports.has(t.port2Id))throw Error("Missing transition port");
  }
  for(const s of result.trainrunSections) {
    if(!ids.has(s.sourceNodeId)||!ids.has(s.targetNodeId)||!trains.has(s.trainrunId))
      throw Error("Missing section reference");
    if(!result.nodes.find((n: any)=>n.id===s.sourceNodeId).ports.some((p: any)=>p.id===s.sourcePortId&&p.trainrunSectionId===s.id)||
       !result.nodes.find((n: any)=>n.id===s.targetNodeId).ports.some((p: any)=>p.id===s.targetPortId&&p.trainrunSectionId===s.id))
      throw Error("Missing section endpoint port");
  }
  return result as NetzgrafikDto;
}

const summarize=(samples:number[])=>{const sorted=[...samples].sort((a,b)=>a-b);return {samples,p50:sorted[Math.ceil(sorted.length*.5)-1],p95:sorted[Math.ceil(sorted.length*.95)-1]};};
function svgProjection(svg:SVGSVGElement){
  const nodes=Array.from(svg.querySelectorAll(T.NODE_ROOT_DOM_REF)).map(e=>({id:(e as any).__data__?.node?.getId(),x:e.getAttribute("x"),y:e.getAttribute("y"),w:e.getAttribute("width"),h:e.getAttribute("height")}));
  const sections=Array.from(svg.querySelectorAll(T.EDGE_LINE_DOM_REF)).map(e=>({id:(e as any).__data__?.trainrunSection?.getId(),path:e.getAttribute("d"),class:e.getAttribute("class")}));
  const texts=Array.from(svg.querySelectorAll("text")).map(e=>({text:e.textContent,x:e.getAttribute("x"),y:e.getAttribute("y"),transform:e.getAttribute("transform"),class:e.getAttribute("class")}));
  return {nodes,sections,texts};
}

describe("R5 batch common contracts",()=>{
 for(const size of [1,10])it("viewport parity and measured work "+size+"x",async()=>{
   const s=scenario();let m:ReturnType<typeof mount>|undefined;
   try{
     s.data.loadNetzgrafikDto(replicated(size));m=mount(s);await wait(420);
     const v=m.controller.editorView,first=s.node.getNodes()[0],center=new Vec2D(first.getPositionX(),first.getPositionY());
     v.svgMouseController.moveNetzgrafikEditorViewFocalPoint(center);
     const snapshot=()=>svgProjection(m!.svg);
     m.fullRender();const full=snapshot();expect(full.nodes.length).toBeGreaterThan(0);expect(full.sections.length).toBeGreaterThan(0);
     // Return from synchronous full-extent export mode to normal viewport.
     m.lod.enableLevelOfDetailRendering();v.svgMouseController.moveNetzgrafikEditorViewFocalPoint(center);
     await wait(420);
     const sel=s.section.getTrainrunSections()[0];v.setTrainrunSectionAsSelected(sel);
     const counts:Record<string,number>={nodes:0,connections:0,transitions:0,notes:0,sections:0};
     const subs=[s.node.nodes.subscribe(()=>counts.nodes++),s.node.connections.subscribe(()=>counts.connections++),s.node.transitions.subscribe(()=>counts.transitions++),s.note.notes.subscribe(()=>counts.notes++),s.section.trainrunSections.subscribe(()=>counts.sections++)];
     const pk=spyOn(m.pk,"render").and.callThrough(),post=spyOn(v,"postDisplayRendering").and.callThrough();
     try{
       Object.keys(counts).forEach(k=>counts[k]=0);pk.calls.reset();post.calls.reset();
       const before=JSON.stringify(s.read()),beforeSelection=selection(s);
       v.svgMouseController.zoomIn(new Vec2D(.5,.5));
       const work={...counts,pk:pk.calls.count(),post:post.calls.count()};
       const after=snapshot();expect(after.nodes.length).toBeGreaterThan(0);
       const dtoAfter=JSON.stringify(s.read());
       m.cull.onViewportChangeUpdateRendering(true);
       const legacy=snapshot();expect(after).toEqual(legacy);expect(JSON.stringify(s.read())).toEqual(dtoAfter);
       expect(selection(s)).toEqual(beforeSelection);
       if(variant==="viewport")expect(Object.values(work).slice(0,5).reduce((a,b)=>a+b,0)).toBe(0);
       // Release instrumentation for timing loop: spies still wrap two callbacks, no per-routing timing.
       const times:number[]=[];
       for(let i=0;i<46;i++){
         const t=performance.now();
         if(i%2===0)v.svgMouseController.zoomOut(new Vec2D(.5,.5));else v.svgMouseController.zoomIn(new Vec2D(.5,.5));
         const elapsed=performance.now()-t;if(i>=6)times.push(elapsed);
       }
       await wait(420);
       const steady=snapshot(),dtoSteady=JSON.stringify(s.read());m.cull.onViewportChangeUpdateRendering(true);expect(snapshot()).toEqual(steady);expect(JSON.stringify(s.read())).toEqual(dtoSteady);
       const memory=(performance as any).memory;
       log("viewport_"+size,{variant,nodes:s.node.getNodes().length,sections:s.section.getTrainrunSections().length,work,fullNodes:full.nodes.length,fullSections:full.sections.length,visibleNodes:after.nodes.length,visibleSections:after.sections.length,dtoUnchangedOnZoom:before===dtoAfter,legacyProjectionEqual:true,zoomTiming:summarize(times),heapSnapshot:memory?.usedJSHeapSize??null,scope:"sync zoom handler, spy overhead on post/PK, no input-to-paint or retained heap proof"});
     }finally{subs.forEach(x=>x.unsubscribe());}
   }finally{m?.destroy();s.destroy();}
 },120000);
 it("stylesheet load mode preserves serialized model and avoids document style writes",()=>{
   const a=scenario(),b=scenario();
   try{
     const input=NetzgrafikUnitTesting.getUnitTestNetzgrafik();
     a.data.loadNetzgrafikDto(structuredClone(input));const reference=jsonDto(a.read()),styles=[...document.adoptedStyleSheets];
     if(variant==="styles"){
       (b.data.loadNetzgrafikDto as any)(structuredClone(input),false,false);
       expect([...document.adoptedStyleSheets]).toEqual(styles);
       expect(jsonDto(b.read())).toEqual(reference);
       const ids=b.node.getNodes().map(n=>n.getId()),q={nodeIds:ids,trainrunIds:b.train.getTrainruns().map(t=>t.getId()),connectionPenalty:5};
       expect((b.od.originDestinationData as any)(q)).toEqual((a.od.originDestinationData as any)(q));
       // Explicit render installation later is still possible using the existing entry point.
       b.coloring.generateGlobalStyles(b.data.getTrainrunCategories(),b.section.getTrainrunSections());
       expect(document.adoptedStyleSheets.some(x=>!styles.includes(x))).toBeTrue();
       expect(jsonDto(b.read())).toEqual(reference);
       log("styles",{variant,skippedStyles:true,metadataAndDtoEqual:true,odEqual:true,lateStyleInstall:true});
     }else{
       b.data.loadNetzgrafikDto(structuredClone(input));expect(jsonDto(b.read())).toEqual(reference);
       log("styles",{variant,defaultLoadParity:true});
     }
   }finally{a.destroy();b.destroy();}
 });
 it("create update delete node lifecycle, undo and DTO validation",async()=>{
   const s=scenario();
   try{
     s.data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());s.undo.reset(919);await wait(420);
     const before=jsonDto(s.read()),ops:any[]=[],sub=s.node.operation.subscribe(o=>ops.push(structuredClone(o)));
     try{
       const n=s.node.addNodeWithPosition(3500,3500,"R5CRUD","R5 CRUD");await wait(420);
       const id=n.getId(),resourceId=n.getResourceId();validate(s.read());
       const next=n.getConnectionTime()+11;s.node.changeConnectionTime(id,next);await wait(420);expect(s.node.getNodeFromId(id).getConnectionTime()).toBe(next);
       s.undo.undo();await wait(420);expect(s.node.getNodeFromId(id)).toBeDefined();expect(s.node.getNodeFromId(id).getConnectionTime()).not.toBe(next);validate(s.read());
       s.node.deleteNode(id);await wait(420);const after=jsonDto(s.read());validate(after);expect(after.nodes.some(n=>n.id===id)).toBeFalse();expect(after.nodes.length).toBe(before.nodes.length);
       expect(ops.some(o=>o.type==="create"&&o.node?.id===id)).toBeTrue();expect(ops.some(o=>o.type==="update"&&o.node?.id===id)).toBeTrue();expect(ops.some(o=>o.type==="delete"&&o.node?.id===id)).toBeTrue();
       log("node_lifecycle",{variant,createUpdateUndoDelete:true,nodeCountRestored:true,resourceStillPresent:after.resources.some(r=>r.id===resourceId),operations:ops.map(o=>[o.type,o.node?.id])});
     }finally{sub.unsubscribe();}
   }finally{s.destroy();}
 },15000);
});
