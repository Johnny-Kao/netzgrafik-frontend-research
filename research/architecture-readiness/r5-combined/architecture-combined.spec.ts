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


import handoff from "./r5-headless-result.json";
import {PerlenketteTrainrun} from "../../perlenkette/model/perlenketteTrainrun";
import {PerlenketteSection} from "../../perlenkette/model/perlenketteSection";
import {PerlenketteNode} from "../../perlenkette/model/perlenketteNode";

// Snapshot actual presentation values and referenced model DTOs, not cyclic object graphs.
// Preserve ordering, time/category data, editing flags, connection information, and identities.
function pkProjection(d:PerlenketteTrainrun|undefined){
  if(!d)return undefined;
  return {
    trainrunId:d.trainrunId,frequency:d.frequency,frequencyOffset:d.frequencyOffset,
    timeCategory:d.trainrunTimeCategory,title:d.title,category:d.categoryShortName,
    colorRef:d.colorRef,direction:d.direction,
    items:d.pathItems.map(item=>{
      if(item instanceof PerlenketteSection){
        const {fromNode,toNode,...fields}=item;
        return {kind:"section" as const,...fields,fromNode:fromNode.getDto(),toNode:toNode.getDto()};
      }
      if(item instanceof PerlenketteNode){
        const {connections,transition,...fields}=item;
        return {kind:"node" as const,...fields,transition:transition?.getDto(),connections:connections.map(c=>{
          const {connectedTrainrun,port,connection,node,...values}=c;
          return {...values,connectedTrainrun:connectedTrainrun.getDto(),port:port?.getDto(),connection:connection?.getDto(),node:node.getDto()};
        })};
      }
      throw Error("Unexpected Perlenkette item");
    })
  };
}


describe("R5 combined cross-runtime and presentation contracts",()=>{
 it("real Node candidate to browser review/edit/export/undo/reload",async()=>{
   const s=scenario();let m:ReturnType<typeof mount>|undefined;
   try{
     const input=handoff.dto as NetzgrafikDto,q=handoff.query,tid=handoff.trainrunId;
     s.data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());m=mount(s);
     expect(m.importer.importNetzgrafikJson(JSON.stringify(input))).toBeTrue();
     await wait(420);validate(s.read());
     expect(projection(jsonDto(s.read()))).toEqual(projection(jsonDto(input)));
     expect(jsonDto(s.read()).metadata).toEqual(jsonDto(input).metadata);
     // Node output is JSON: compare using the same serialization boundary.
     expect(JSON.parse(JSON.stringify(s.od.originDestinationData(q)))).toEqual(handoff.rows);
     m.fullRender();
     const full=svgProjection(m.svg);
     for(const id of handoff.nodeIds)expect(full.nodes.some(n=>n.id===id)).toBeTrue();
     for(const id of handoff.sectionIds)expect(full.sections.some(n=>n.id===id)).toBeTrue();
     m.lod.enableLevelOfDetailRendering();
     const tr=s.train.getTrainrunFromId(tid);
     s.train.setTrainrunAsSelected(tid);
     const freq=s.data.getTrainrunFrequencies().find(f=>f.id!==tr.getTrainrunFrequency().id&&f.frequency>7)!;
     const before=projection(jsonDto(s.read()));
     s.undo.reset(921);await wait(420);
     const ops:any[]=[],sub=s.train.operation.subscribe(o=>ops.push(structuredClone(o)));
     try{
       TrainrunTabComponent.prototype.onFrequencyChanged.call({selectedTrainrun:tr,trainrunService:s.train,trainrunDialogParameter:{offset:7}} as any,freq);
       await wait(420);
       expect(tr.getTrainrunFrequency().id).toBe(freq.id);
       expect(ops.some(o=>o.trainrun?.id===tid&&o.tags?.includes("frequencyId"))).toBeTrue();
       const edited=jsonDto(s.read());validate(edited);expect(projection(edited)).not.toEqual(before);
       const rows=JSON.parse(JSON.stringify(s.od.originDestinationData(q)));
       const blobs:Blob[]=[];const native=URL.createObjectURL.bind(URL);
       spyOn(URL,"createObjectURL").and.callFake((o:Blob|MediaSource)=>{if(o instanceof Blob)blobs.push(o);return native(o)});
       const click=spyOn(HTMLAnchorElement.prototype,"click").and.stub();
       m.tools.onSave();const saved=JSON.parse(await blobs.find(b=>b.type==="application/json")!.text());
       expect(saved).toEqual(edited);
       // Force a real wheel before immediate synchronous export; no queued redraw assumption.
       m.svg.dispatchEvent(new WheelEvent("wheel",{deltaY:-100,clientX:300,clientY:200,bubbles:true,cancelable:true}));
       const lod=m.lod.getLevelOfDetail();m.tools.onExportContainerAsSVG();await m.tools.onExportContainerAsPNG();
       const svg=blobs.find(b=>b.type.startsWith("image/svg+xml"))!,png=blobs.find(b=>b.type==="image/png")!;
       expect(svg).toBeDefined();expect(png).toBeDefined();expect(click.calls.count()).toBe(3);
       const parsed=new DOMParser().parseFromString(await svg.text(),"image/svg+xml");
       expect(parsed.querySelector("parsererror")).toBeNull();expect(parsed.documentElement.getAttribute("viewBox")).toBeTruthy();
       const names=Array.from(parsed.querySelectorAll("text")).map(t=>t.textContent??"");
       for(const name of ["H0","H1","H2"])expect(names.some(t=>t.includes(name))).withContext(name).toBeTrue();
       expect(parsed.querySelectorAll(T.EDGE_LINE_DOM_REF).length).toBeGreaterThanOrEqual(2);
       const image=await createImageBitmap(png);expect(image.width).toBeGreaterThan(0);expect(image.height).toBeGreaterThan(0);const dims=[image.width,image.height];image.close();
       expect(m.lod.getLevelOfDetail()).toBe(lod);expect(jsonDto(s.read())).toEqual(edited);
       s.undo.undo();await wait(420);expect(projection(jsonDto(s.read()))).toEqual(before);
       expect(m.importer.importNetzgrafikJson(JSON.stringify(saved))).toBeTrue();await wait(420);
       expect(projection(jsonDto(s.read()))).toEqual(projection(edited));expect(JSON.parse(JSON.stringify(s.od.originDestinationData(q)))).toEqual(rows);
       log("cross_runtime",{variant,actualNodeArtifact:true,renderedCandidateNodes:3,renderedCandidateSections:2,manualEdit:true,saveParity:true,undoParity:true,reloadParity:true,svgBytes:svg.size,pngBytes:png.size,pngDimensions:dims});
     }finally{sub.unsubscribe();}
   }finally{m?.destroy();s.destroy();}
 },60000);
 for(const size of [1,10])it("wheel/pan/export-mode and PK parity "+size+"x",async()=>{
   const s=scenario();let m:ReturnType<typeof mount>|undefined;
   try{
     s.data.loadNetzgrafikDto(replicated(size));m=mount(s);await wait(420);
     const v=m.controller.editorView,sec=s.section.getTrainrunSections()[0],n=sec.getSourceNode();
     v.svgMouseController.moveNetzgrafikEditorViewFocalPoint(new Vec2D(n.getPositionX(),n.getPositionY()));
     v.setTrainrunSectionAsSelected(sec);await wait(420);
     let pkData:ReturnType<typeof pkProjection>;const sub=m.pk.getPerlenketteData().subscribe(d=>pkData=structuredClone(pkProjection(d)));
     try{
       const before=JSON.stringify(s.read()),sel=selection(s);const viewbox=()=>JSON.stringify(v.svgMouseController.getViewboxProperties());
       const originalPk=pkData;
       expect(originalPk).toBeDefined();
       expect(originalPk?.trainrunId).toBe(sec.getTrainrunId());
       expect(originalPk?.items.some(i=>i.kind==="section"&&i.trainrunSectionId===sec.getId())).toBeTrue();
       expect(originalPk?.items.some(i=>i.kind==="node")).toBeTrue();
       const verify=(label:string,action:()=>void)=>{
         const oldBox=viewbox();
         action();
         expect(viewbox()).withContext(label).not.toBe(oldBox);
         const immediate=svgProjection(m!.svg);
         expect(immediate.nodes.length+immediate.sections.length).toBeGreaterThan(0);
         const newPk=pkData;
         m!.cull.onViewportChangeUpdateRendering(true);
         expect(svgProjection(m!.svg)).withContext(label).toEqual(immediate);
         expect(pkData).withContext(label+" PK").toEqual(newPk);
         expect(selection(s)).toEqual(sel);
       };
       verify("wheel",()=>m!.svg.dispatchEvent(new WheelEvent("wheel",{deltaY:-100,clientX:300,clientY:200,bubbles:true,cancelable:true})));
       verify("pan",()=>{
         m!.svg.dispatchEvent(new MouseEvent("mousedown",{button:0,buttons:1,clientX:300,clientY:200,bubbles:true}));
         for(let i=1;i<=5;i++)m!.svg.dispatchEvent(new MouseEvent("mousemove",{button:0,buttons:1,clientX:300+i*8,clientY:200,bubbles:true}));
         m!.svg.dispatchEvent(new MouseEvent("mouseup",{button:0,buttons:0,clientX:340,clientY:200,bubbles:true}));
       });
       expect(pkData).toEqual(originalPk);
       m.fullRender();expect(svgProjection(m.svg).nodes.length).toBe(s.node.getNodes().length);
       m.lod.enableLevelOfDetailRendering();
       verify("after full extent",()=>m!.svg.dispatchEvent(new WheelEvent("wheel",{deltaY:100,clientX:300,clientY:200,bubbles:true,cancelable:true})));
       expect(JSON.stringify(s.read())).toEqual(before);
       // Positive control: a real business edit must change the PK snapshot.
       const tr=s.train.getTrainrunFromId(sec.getTrainrunId());
       const frequency=s.data.getTrainrunFrequencies().find(f=>f.id!==tr.getTrainrunFrequency().id&&f.frequency>7)!;
       s.train.updateTrainrunFrequency(tr,frequency,7);
       expect(pkData?.frequency).toBe(frequency.frequency);
       expect(pkData).not.toEqual(originalPk);
       log("gestures_"+size,{variant,nodes:s.node.getNodes().length,sections:s.section.getTrainrunSections().length,actualWheel:true,actualPan:true,postExportMode:true,svgProjectionParity:true,pkParity:true,pkPositiveControl:true,selectionAndDtoUnchangedDuringGestures:true});
     }finally{sub.unsubscribe();}
   }finally{m?.destroy();s.destroy();}
 },60000);
 it("reject invalid explicit inputs without mutation, cleanup after last section deletion",()=>{
   const s=scenario();
   try{
     s.data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
     const ns=[0,1].map(i=>s.node.addNodeWithPosition(3300+640*i,3300,"D"+i,"Delete "+i)),a=ns[0].getId(),b=ns[1].getId();
     const before=s.read(),sel=selection(s),ops:any[]=[],sub=s.section.operation.subscribe(o=>ops.push(o));
     try{
       expect(()=>s.section.createTrainrunSection(-1,b,false,{kind:"new"})).toThrow();
       expect(()=>s.section.createTrainrunSection(a,b,false,{kind:"existing",trainrunId:-1})).toThrow();
       expect(()=>s.od.originDestinationData({nodeIds:[a,b],trainrunIds:[-1],connectionPenalty:5})).toThrow();
       expect(()=>s.od.originDestinationData({nodeIds:[a,b],trainrunIds:[],connectionPenalty:-1})).toThrow();
       expect(s.read()).toEqual(before);expect(selection(s)).toEqual(sel);expect(ops.length).toBe(0);
       const section=s.section.createTrainrunSection(a,b,false,{kind:"new"}),tid=section.getTrainrunId(),sid=section.getId();
       validate(s.read());s.section.deleteTrainrunSection(sid);validate(s.read());
       expect(s.section.getTrainrunSectionFromId(sid)).toBeUndefined();expect(s.train.getTrainrunFromId(tid)).toBeUndefined();
       expect(s.node.getNodes().every(n=>n.getPorts().every(p=>p.getTrainrunSection().getId()!==sid))).toBeTrue();
       log("failure_cleanup",{variant,invalidInputs:4,mutationOnRejection:false,lastSectionAndTrainRemoved:true,referenceIntegrity:true,scope:"validation-before-mutation, not arbitrary mid-operation rollback"});
     }finally{sub.unsubscribe();}
   }finally{s.destroy();}
 });
});
