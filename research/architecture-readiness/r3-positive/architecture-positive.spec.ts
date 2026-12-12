// R3B2: matched full recomputation and transaction/metadata positive controls.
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

import {NetzgrafikDto,Direction} from "../../data-structures/business.data.structures";
import demo from "../../sample-netzgrafik/netzgrafik_demo_standalone_github.json";
import {buildEdges,Vertex} from "../../view/util/origin-destination-graph";
import {EditorToolsViewComponent} from "../../view/editor-tools-view-component/editor-tools-view.component";
import {NetzgrafikImportService} from "../data/netzgrafik-import.service";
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
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
function summarize(samples:number[]) {
  const a=[...samples].sort((x,y)=>x-y);
  return {n:a.length,p50:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1],
    min:a[0],max:a[a.length-1],samples};
}
// Same 612 sections and 69 trainruns; change shared-station topology only.
// Recalculate routing using the native load path. Shared station retains base capacity.
function scenario(kind:string):NetzgrafikDto {
 const d:any=replicated(3);
 if(kind==="disconnected")return d;
 const baseNodes=new Map<number,any>(d.nodes.filter((n:any)=>n.id<10000).map((n:any)=>[n.id,n]));
 const mapped=new Map<number,number>(), removedResources=new Set<number>();
 for(const n of d.nodes){
   if(n.id<10000)continue;
   const original=n.id%10000;
   if(kind==="shared_hub"&&original!==135)continue;
   const dest=baseNodes.get(original);
   if(!dest)throw Error("Missing original");
   mapped.set(n.id,original);removedResources.add(n.resourceId);
   dest.ports.push(...n.ports);dest.transitions.push(...n.transitions);
 }
 d.nodes=d.nodes.filter((n:any)=>!mapped.has(n.id));
 d.resources=d.resources.filter((r:any)=>!removedResources.has(r.id));
 for(const section of d.trainrunSections){
   section.sourceNodeId=mapped.get(section.sourceNodeId)??section.sourceNodeId;
   section.targetNodeId=mapped.get(section.targetNodeId)??section.targetNodeId;
 }
 for(const n of d.nodes){
   const counts=new Map<number,number>();
   for(const port of n.ports){
     const i=counts.get(port.positionAlignment)??0;port.positionIndex=i;counts.set(port.positionAlignment,i+1);
   }
 }
 return d;
}
function validate(d:NetzgrafikDto){
 const byId=new Map(d.nodes.map(n=>[n.id,n]));
 const sectionIds=new Set(d.trainrunSections.map(s=>s.id));
 const trains=new Set(d.trainruns.map(t=>t.id));
 const resources=new Set(d.resources.map(r=>r.id));
 const ports=new Set<number>(), transitions=new Set<number>();
 const adj=new Map(d.nodes.map(n=>[n.id,new Set<number>()]));
 for(const n of d.nodes){
   expect(resources.has(n.resourceId)).toBeTrue();
   const local=new Set(n.ports.map(p=>p.id));
   for(const p of n.ports){expect(ports.has(p.id)).toBeFalse();ports.add(p.id);expect(sectionIds.has(p.trainrunSectionId)).toBeTrue();}
   for(const t of n.transitions){expect(transitions.has(t.id)).toBeFalse();transitions.add(t.id);expect(local.has(t.port1Id)&&local.has(t.port2Id)).toBeTrue();}
 }
 for(const s of d.trainrunSections){
   expect(trains.has(s.trainrunId)).toBeTrue();
   expect(byId.get(s.sourceNodeId)?.ports.some(p=>p.id===s.sourcePortId&&p.trainrunSectionId===s.id)).toBeTrue();
   expect(byId.get(s.targetNodeId)?.ports.some(p=>p.id===s.targetPortId&&p.trainrunSectionId===s.id)).toBeTrue();
   adj.get(s.sourceNodeId)!.add(s.targetNodeId);adj.get(s.targetNodeId)!.add(s.sourceNodeId);
 }
 const visited=new Set<number>(),sizes:number[]=[];
 for(const n of d.nodes){if(visited.has(n.id))continue;const todo=[n.id];let size=0;
   while(todo.length){const id=todo.pop()!;if(visited.has(id))continue;visited.add(id);size++;for(const next of adj.get(id)!)if(!visited.has(next))todo.push(next);}
   sizes.push(size);
 }
 return sizes.sort((a,b)=>b-a);
}

describe("R3 dependency boundary positive controls",()=>{
 for(const id of ["frequency_unit","frequency_dense","disconnected","shared_hub","dense_shared_stations","dense_one_way","metadata_persistence"])it(id,async()=>{
    const base = new BaseDataService();
    const resource = new ResourceService();
    const groups = new LabelGroupService();
    const labels = new LabelService(groups);
    const filter = new FilterService(labels, groups);
    const train = new TrainrunService(new LogService(new LogPublishersService()), labels, filter);
    const section = new TrainrunSectionService(train, filter);
    const node = new NodeService(resource, train, section, labels, filter);
    const note = new NoteService(labels, filter);
    const coloring = new NetzgrafikColoringService();
    const data = new DataService(resource, node, section, train, base, note, labels, groups, filter, coloring);
    const pk = new LoadPerlenketteService(train, section, node, filter);
    const ui = new UiInteractionService(filter, node, note, base, section, train, coloring, pk, data);
    const cull = new ViewportCullService(ui, node, note, section);
    const undo = new UndoService(data, train, filter);
    const autosave = new AutoSaveService(data);
    // Real standalone version service; no variant selected, no backend requests.
    const standaloneVersions = new VersionControlService(null, null, data, autosave, undo, new LogService(new LogPublishersService()));

    const copy = new CopyService(data, train, section, node, note, filter, ui, undo);
    const lod = new LevelOfDetailService(ui);
    const position = new PositionTransformationService(section, node, note, ui, cull);
    const layout = new AutoLayoutService(node, ui, train, section, cull);
    const root = document.createElement("div");
    root.id = "main-drawing-container-root";
    root.style.cssText = "width:1200px;height:800px;position:relative";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "graphContainer";
    svg.setAttribute("width", "1200");
    svg.setAttribute("height", "800");
    root.appendChild(svg);
    document.body.appendChild(root);
    const controller = new EditorMainViewComponent(node, section, train, filter, ui, note,
      undefined, data, undo, copy, cull, lod, standaloneVersions, position, layout);
    const view = controller.editorView;
    const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));




    const clean:(()=>void)[]=[];
    let mounted=true;
    try{
      const isNetwork=["disconnected","shared_hub","dense_shared_stations","dense_one_way","frequency_dense"].includes(id);
      const kind=id==="dense_one_way"||id==="frequency_dense"?"dense_shared_stations":id;
      const input=isNetwork?scenario(kind):NetzgrafikUnitTesting.getUnitTestNetzgrafik();
      if(id==="dense_one_way")input.trainruns.find(t=>t.id===75)!.direction=Direction.ONE_WAY;
      if(isNetwork){expect(input.trainrunSections.length).toBe(612);expect(validate(input)).toEqual(kind==="disconnected"?[51,51,51]:kind==="shared_hub"?[151]:[51]);}
      data.loadNetzgrafikDto(input);controller.init();autosave.reset();await wait(420);
      const od=new OriginDestinationService(node,data,train);
      const read=()=>structuredClone(data.getNetzgrafikDto());
      const json=()=>JSON.stringify(read());
      const topo=()=>read().trainrunSections.map(s=>[s.id,s.trainrunId,s.sourceNodeId,s.targetNodeId,s.sourcePortId,s.targetPortId]).sort((a,b)=>a[0]-b[0]);
      const timeFields=(s:any)=>[s.getId(),structuredClone(s.getSourceArrivalDto()),structuredClone(s.getSourceDepartureDto()),structuredClone(s.getTargetArrivalDto()),structuredClone(s.getTargetDepartureDto()),s.getTravelTime(),s.getBackwardTravelTime()];
      const schedule=(tid?:number)=>section.getTrainrunSections().filter(s=>tid===undefined||s.getTrainrunId()===tid).map(timeFields).sort((a,b)=>a[0]-b[0]);
      const odRows=()=>od.originDestinationData().map(r=>({originId:r.originId,destinationId:r.destinationId,found:r.found,travelTime:r.travelTime,transfers:r.transfers,totalCost:r.totalCost})).sort((a,b)=>a.originId-b.originId||a.destinationId-b.destinationId);
      // Exact edge multiset by directed endpoint pair; include multiplicity, vertex kind, time and IDs.
      const vkey=(v:Vertex)=>[v.nodeId,v.isDeparture,v.time,v.trainrunId,v.trainrunSectionId];
      const graph=()=>{
        const [edges,succ,expansion]=buildEdges(node.getNodes(),od.getODOutputNodes(),train.getVisibleTrainruns(),data.getAnalyticsSettings().originDestinationSettings.connectionPenalty,train,1440);
        const groups=new Map<string,string[]>();
        for(const edge of edges){const k=edge.v1.nodeId+","+edge.v2.nodeId;let g=groups.get(k);if(!g){g=[];groups.set(k,g)}g.push(JSON.stringify([vkey(edge.v1),vkey(edge.v2),edge.weight]));}
        for(const g of groups.values())g.sort();
        return {groups,count:edges.length,successors:JSON.stringify([...succ.entries()].sort((a,b)=>a[0]-b[0])),expansion:JSON.stringify([...expansion.entries()].sort((a,b)=>a[0]-b[0]))};
      };
      const diff=(a:ReturnType<typeof graph>,b:ReturnType<typeof graph>,hub:number)=>{
        let changedGroups=0,nonLocalGroups=0,added=0,removed=0;
        for(const k of new Set([...a.groups.keys(),...b.groups.keys()])){
          const x=a.groups.get(k)??[],y=b.groups.get(k)??[];let i=0,j=0,plus=0,minus=0;
          while(i<x.length&&j<y.length){if(x[i]===y[j]){i++;j++;}else if(x[i]<y[j]){minus++;i++;}else{plus++;j++;}}
          minus+=x.length-i;plus+=y.length-j;
          if(plus||minus){changedGroups++;if(k!==hub+","+hub)nonLocalGroups++;added+=plus;removed+=minus;}
        }
        return {before:a.count,after:b.count,changedGroups,nonLocalGroups,added,removed,successorsEqual:a.successors===b.successors,expansionEqual:a.expansion===b.expansion};
      };
      const changedRows=(a:ReturnType<typeof odRows>,b:ReturnType<typeof odRows>)=>{
        expect(b.map(r=>[r.originId,r.destinationId])).toEqual(a.map(r=>[r.originId,r.destinationId]));
        return b.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(a[i])).map(r=>[r.originId,r.destinationId]);
      };
      let details:any={};
      if(id.startsWith("frequency_")){
        const tr=id==="frequency_dense"?train.getTrainrunFromId(75):train.getTrainruns().find(t=>section.getAllTrainrunSectionsForTrainrun(t.getId()).length>1)!;
        const tid=tr.getId(),old=tr.getTrainrunFrequency().id;
        const freq=data.getTrainrunFrequencies().find(f=>f.id!==old&&f.frequency>7)!;
        const before=schedule(tid),unrelated=schedule().filter(s=>!before.some(x=>x[0]===s[0])),top=topo();
        expect(before.length).toBeGreaterThan(1);
        const states:any[]=[];
        const capture=(stream:string)=>states.push({stream,frequency:tr.getTrainrunFrequency().id,times:schedule(tid)});
        const subs=[node.nodes.subscribe(()=>capture("nodes")),node.connections.subscribe(()=>capture("connections")),node.transitions.subscribe(()=>capture("transitions")),section.trainrunSections.subscribe(()=>capture("sections")),train.trainruns.subscribe(()=>capture("trainruns")),train.operation.subscribe(()=>capture("operation"))];
        clean.push(...subs.map(x=>()=>x.unsubscribe()));states.length=0;
        const returned=train.updateTrainrunFrequency(tr,freq,7);
        const after=schedule(tid),changed=after.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(before[i])).length;
        expect(returned).not.toBe(0);expect(changed).toBeGreaterThan(1);expect(tr.getTrainrunFrequency().id).toBe(freq.id);expect(topo()).toEqual(top);
        expect(schedule().filter(s=>!before.some(x=>x[0]===s[0]))).toEqual(unrelated);
        const final=JSON.stringify([freq.id,after]),distinct=new Set(states.map(v=>JSON.stringify([v.frequency,v.times])));
        expect(states.some(v=>v.stream==="operation")).toBeTrue();
        const nonFinal=states.filter(v=>JSON.stringify([v.frequency,v.times])!==final);
        details={trainrun:tid,sections:after.length,changedSections:changed,offset:returned,old,newFrequency:freq.id,
          streams:states.map(v=>v.stream),distinctObservedStates:distinct.size,nonFinalEmissions:nonFinal.length,nonFinalStreams:nonFinal.map(v=>v.stream),otherTrainTimesEqual:true,
          boundary:"synchronous domain stream observation, not rollback or browser-paint proof"};
      }else if(id==="metadata_persistence"){
        const logger=new LogService(new LogPublishersService()),importer=new NetzgrafikImportService(data,node,train,section,resource,filter,ui,logger);
        const tools=new EditorToolsViewComponent(data,train,node,filter,ui,base,labels,logger,standaloneVersions,cull,lod,od,importer);
        const orig=read(),penalty=orig.metadata.analyticsSettings.originDestinationSettings.connectionPenalty+17;
        const modified:boolean[]=[],changes:number[]=[],ops:any[]=[];
        const ms=autosave.modified$.subscribe(v=>modified.push(v)),cs=data.getNetzgrafikChangesObservable(10).subscribe(()=>changes.push(1)),os=ui.operation.subscribe(v=>ops.push(v));
        clean.push(()=>ms.unsubscribe(),()=>cs.unsubscribe(),()=>os.unsubscribe());
        data.setAnalyticsSettings({originDestinationSettings:{connectionPenalty:penalty}});await wait(420);
        const direct={dirty:modified.at(-1),changes:changes.length,operations:ops.length};
        const blobs:Blob[]=[];const url=URL.createObjectURL.bind(URL);
        spyOn(URL,"createObjectURL").and.callFake((obj:Blob|MediaSource)=>{if(obj instanceof Blob)blobs.push(obj);return url(obj)});
        const click=spyOn(HTMLAnchorElement.prototype,"click").and.stub();
        tools.onSave();expect(click).toHaveBeenCalledTimes(1);const blob=blobs.find(b=>b.type==="application/json")!;
        expect(blob).toBeDefined();const exported=JSON.parse(await blob.text());
        expect(exported.metadata.analyticsSettings.originDestinationSettings.connectionPenalty).toBe(penalty);
        // Native version load path treats an imported document as clean baseline.
        standaloneVersions.loadNetzgrafikDTO(exported);await wait(420);
        expect(data.getAnalyticsSettings().originDestinationSettings.connectionPenalty).toBe(penalty);expect(modified.at(-1)).toBeFalse();
        // Real UI-interaction metadata setter provides positive dirty/operation control.
        const side=data.getTrafficSide()==="leftHand"?"rightHand":"leftHand";const oldOps=ops.length,oldChanges=changes.length;
        ui.setActiveTrafficSideType(side);await wait(420);
        expect(data.getTrafficSide()).toBe(side);expect(modified.at(-1)).toBeTrue();expect(ops.length).toBeGreaterThan(oldOps);
        const uiControl={dirty:modified.at(-1),changes:changes.length-oldChanges,operations:ops.length-oldOps};
        // Explicit snapshot path is real service, transport is a local fixture.
        const v=(id:number):VersionDto=>({id,variantId:10,releaseVersion:1,snapshotVersion:id-11,name:"fixture",comment:"",createdAt:"2026-12-01T00:00:00Z",createdBy:"fixture"});
        let current:VariantDto={id:10,projectId:1,isArchived:false,isWritable:true,isDeletable:true,latestVersion:v(12),versions:[v(12)]};
        const payloads:any[]=[];
        const versions={createSnapshotVersion:(id:number,body:any)=>{payloads.push({id,body});current={...current,latestVersion:v(13),versions:[...current.versions,v(13)]};return of(13)}};
        const variants={getVariant:()=>of(current)};
        const svc=new VersionControlService(variants as any,versions as any,data,autosave,undo,logger);clean.push(()=>svc.ngOnDestroy());
        svc.variantSubject.next(current);svc.createSnapshot("R3 metadata");expect(payloads.length).toBe(1);
        const saved=JSON.parse(payloads[0].body.model);
        expect(saved.metadata.analyticsSettings.originDestinationSettings.connectionPenalty).toBe(penalty);expect(saved.metadata.trafficSide).toBe(side);
        details={direct,exportedPenalty:penalty,loadedPenalty:data.getAnalyticsSettings().originDestinationSettings.connectionPenalty,uiControl,explicitSnapshot:{parent:payloads[0].id,latest:svc.variant.latestVersion.id,penalty:saved.metadata.analyticsSettings.originDestinationSettings.connectionPenalty},boundary:"real export/load and snapshot service, local transport; no live server or OD penalty editor"};
      }else{
        controller.ngOnDestroy();mounted=false;root.remove();
        const hub=node.getNodeFromId(135);expect(hub.getPorts().length).toBe(kind==="disconnected"?23:69);
        const ids=kind==="dense_shared_stations"?[138,163,150,128,130,132]:[138,163,150,10138,10163,20138];
        node.unselectAllNodes();for(const n of ids){expect(node.getNodeFromId(n)).toBeDefined();node.selectNode(n,false);}
        expect(od.getODOutputNodes().length).toBe(ids.length);
        const times=schedule(),top=topo(),baselineRows=odRows(),g0=graph();
        expect(baselineRows.length).toBe(30);
        if(kind==="disconnected")expect(baselineRows.filter(r=>Math.floor(r.originId/10000)!==Math.floor(r.destinationId/10000)).every(r=>!r.found)).toBeTrue();
        const old=[hub.getPositionX(),hub.getPositionY()];
        node.changeNodePosition(hub.getId(),Math.max(...node.getNodes().map(n=>n.getPositionX()))+640,old[1]+320,true);
        expect(hub.getPositionX()).not.toBe(old[0]);expect(topo()).toEqual(top);
        let g=graph(),r=odRows();const move={graph:diff(g0,g,135),changedRows:changedRows(baselineRows,r),timesEqual:JSON.stringify(schedule())===JSON.stringify(times)};
        const gMove=g,rMove=r;
        const ports=hub.getPorts();let added=false;
        for(let i=0;i<ports.length&&!added;i++)for(let j=i+1;j<ports.length&&!added;j++){
          const a=ports[i].getTrainrunSection(),b=ports[j].getTrainrunSection();
          if(a.getTrainrunId()===b.getTrainrunId()||!hub.isConnectionFeasible(ports[i],ports[j]))continue;
          const count=hub.getConnections().length;node.addConnectionToNode(hub.getId(),a.getId(),b.getId());added=hub.getConnections().length>count;
        }
        expect(added).toBeTrue();g=graph();r=odRows();
        const add={graph:diff(gMove,g,135),changedRows:changedRows(rMove,r)};
        const beforeRemove=g,beforeRemoveRows=r;
        node.removeConnectionFromNode(hub.getId(),hub.getConnections().at(-1)!.getId());
        g=graph();r=odRows();const remove={graph:diff(beforeRemove,g,135),changedRows:changedRows(beforeRemoveRows,r)};
        const prev=g,prevRows=r,oldTransfer=hub.getConnectionTime();
        node.changeConnectionTime(hub.getId(),oldTransfer+180);expect(hub.getConnectionTime()).toBe(oldTransfer+180);
        const gEnd=graph(),rEnd=odRows(),transfer={graph:diff(prev,gEnd,135),changedRows:changedRows(prevRows,rEnd)};
        expect(transfer.graph.changedGroups).toBeGreaterThan(0);expect(transfer.graph.nonLocalGroups).toBe(0);expect(transfer.graph.successorsEqual).toBeTrue();expect(transfer.graph.expansionEqual).toBeTrue();
        if(kind==="disconnected")expect(transfer.changedRows.every(([a,b])=>a<10000&&b<10000)).toBeTrue();
        expect(topo()).toEqual(top);
        details={kind,oneWay:id==="dense_one_way",nodes:node.getNodes().length,sections:section.getTrainrunSections().length,hubPorts:hub.getPorts().length,outputNodes:ids,baselineFound:baselineRows.filter(r=>r.found).length,move,add,remove,transfer,oldTransfer,newTransfer:hub.getConnectionTime(),scope:"30 selected OD rows and exact edge multiset; no full all-pairs or incremental implementation"};
      }
      console.log("R3_POSITIVE "+JSON.stringify({id,details}));
    }finally{
      for(const fn of clean.reverse())fn();
      if(mounted)controller.ngOnDestroy();standaloneVersions.ngOnDestroy();autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();
      ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },120000);
});
