// R2C: isolated dataset scaling and real cross-view computations. Research only.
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
import {LevelOfDetailService} from "./level.of.detail.service";
import {PositionTransformationService} from "../util/position.transformation.service";
import {AutoLayoutService} from "../util/auto-layout.service";
import {Vec2D} from "../../utils/vec2D";
import {StreckengrafikDrawingContext} from "../../streckengrafik/model/util/streckengrafik.drawing.context";


import {Node} from "../../models/node.model";
import {buildEdges, computeNeighbors, topoSort, computeShortestPaths} from "../../view/util/origin-destination-graph";
import {TrainrunSection} from "../../models/trainrunsection.model";
import {EditorFilterViewComponent} from "../../view/editor-filter-view/editor-filter-view.component";
import {NetzgrafikDto} from "../../data-structures/business.data.structures";

import demo from "../../sample-netzgrafik/netzgrafik_demo_standalone_github.json";
import {OriginDestinationService} from "../analytics/origin-destination/components/origin-destination.service";
import {OriginDestinationComponent} from "../analytics/origin-destination/components/origin-destination.component";
import {AnalyticsService} from "../analytics/analytics.service";
import {KnotenAuslastungDataPreparation} from "../../view/knoten-auslastung-view/knoten.auslastung.data.preparation";
import {EditorMode} from "../../view/editor-menu/editor-mode";
import {IsTrainrunSelectedService} from "../data/is-trainrun-section.service";
import {Sg1LoadTrainrunItemService} from "../../streckengrafik/services/sg-1-load-trainrun-item.service";
import {Sg2TrainrunPathService} from "../../streckengrafik/services/sg-2-trainrun-path.service";
import {Sg3TrainrunsService} from "../../streckengrafik/services/sg-3-trainruns.service";
import {Sg4ToggleTrackOccupierService} from "../../streckengrafik/services/sg-4-toggle-track-occupier.service";
import {Sg5FilterService} from "../../streckengrafik/services/sg-5-filter.service";
import {Sg6TrackService} from "../../streckengrafik/services/sg-6-track.service";
import {SgStopService} from "../../streckengrafik/services/sg-stop-.service";

// The demo has no connections/notes/labels; retain the original first component byte-for-byte.
// Independent replicas preserve topology and train lengths, not real network density/connectivity.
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
describe("R2G connectivity, density and compound business scenarios",()=>{
 for(const kind of ["disconnected","shared_hub","dense_shared_stations"]) it(kind,async()=>{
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


    const copy = new CopyService(data, train, section, node, note, filter, ui, undo);
    const lod = new LevelOfDetailService(ui);
    const position = new PositionTransformationService(section, node, note, ui, cull);
    const layout = new AutoLayoutService(node, ui, train, section, cull);
    const root=document.createElement("div");
    root.id="main-drawing-container-root";
    root.style.cssText="width:1200px;height:800px;position:relative";
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.id="graphContainer"; root.appendChild(svg); document.body.appendChild(root);
    const controller=new EditorMainViewComponent(node,section,train,filter,ui,note,
      undefined,data,undo,copy,cull,lod,undefined,position,layout);
    const view=controller.editorView;

    let mounted=true;
    let odComponent:OriginDestinationComponent|undefined;
    const cleanup:{ngOnDestroy():void}[]=[];
    try{
      const input=scenario(kind);
      const components=validate(input);
      expect(components).toEqual(kind==="disconnected"?[51,51,51]:kind==="shared_hub"?[151]:[51]);
      const t0=performance.now();data.loadNetzgrafikDto(input);const loadMs=performance.now()-t0;
      expect(node.getNodes().length).toBe(input.nodes.length);
      expect(section.getTrainrunSections().length).toBe(612);
      expect(train.getTrainruns().length).toBe(69);
      const loaded=data.getNetzgrafikDto();expect(validate(loaded)).toEqual(components);
      controller.init();autosave.reset();await wait(420);
      const target=section.getTrainrunSectionFromId(620);
      const hub=node.getNodeFromId(135);
      view.svgMouseController.moveNetzgrafikEditorViewFocalPoint(new Vec2D(hub.getPositionX(),hub.getPositionY()));
      view.setTrainrunSectionAsSelected(target);
      await wait(420);
      console.log("R2G_DATA "+JSON.stringify({kind,nodes:loaded.nodes.length,sections:loaded.trainrunSections.length,
        trainruns:loaded.trainruns.length,components,hubPorts:hub.getPorts().length,
        maxPorts:Math.max(...loaded.nodes.map(n=>n.ports.length)),loadMs,svg:svg.querySelectorAll("*").length}));
      const toggle=()=>EditorFilterViewComponent.prototype.filterDirectionArrowsChanged.call({
        filterDirectionArrows:!filter.isFilterDirectionArrowsEnabled(),filterService:filter} as any);
      let zin=true;
      const wheel=()=>{svg.dispatchEvent(new WheelEvent("wheel",{deltaY:zin?-100:100,clientX:300,clientY:200,bubbles:true,cancelable:true}));zin=!zin;};
      for(const [name,action] of [["wheel",wheel],["arrows",toggle]] as const){
        action();action();await wait(420);
        const before=JSON.stringify(data.getNetzgrafikDto());const samples:number[]=[];
        for(let i=0;i<12;i++){const t=performance.now();action();samples.push(performance.now()-t);await wait(0);}
        await wait(420);const unchanged=before===JSON.stringify(data.getNetzgrafikDto());
        expect(unchanged).toBeTrue();
        console.log("R2G_UI "+JSON.stringify({kind,name,...summarize(samples),svg:svg.querySelectorAll("*").length,unchanged}));
      }
      // Main and analytics views are isolated, as in the actual lifecycle.
      controller.ngOnDestroy();mounted=false;root.remove();
      const od=new OriginDestinationService(node,data,train);
      const pair=(a:number,b:number)=>{node.unselectAllNodes();node.selectNode(a,false);node.selectNode(b,false);};
      // Same two endpoints on different copies. Dense fixture instead uses two distinct shared stations.
      pair(138,kind==="dense_shared_stations"?163:10138);
      const rows=od.originDestinationData();
      expect(rows.length).toBe(2);
      if(kind==="disconnected")expect(rows.every(r=>!r.found)).toBeTrue();
      else expect(rows.every(r=>r.found)).toBeTrue();
      if(kind==="shared_hub")expect(rows.every(r=>(r.transfers??0)>=1)).toBeTrue();
      const cost:number[]=[],graph:any[]=[];
      const penalty=data.getAnalyticsSettings().originDestinationSettings.connectionPenalty;
      for(let i=0;i<6;i++){
        const t=performance.now();od.originDestinationData();cost.push(performance.now()-t);
        const b=performance.now();
        const [edges]=buildEdges(node.getNodes(),od.getODOutputNodes(),train.getVisibleTrainruns(),penalty,train,24*60);
        graph.push({edges:edges.length,buildMs:performance.now()-b});
      }
      console.log("R2G_OD "+JSON.stringify({kind,rows,...summarize(cost),graph}));
      // OD receives real shared-filter event. Capture negative controls and positive scope changes.
      odComponent=new OriginDestinationComponent(od,ui,undo,filter,node,train,section);
      spyOn<any>(odComponent,"renderView").and.stub();
      odComponent.ngOnInit();odComponent.ngAfterViewInit();
      const odCalls=spyOn(od,"originDestinationData").and.callThrough();
      const original=JSON.stringify(rows);toggle();toggle();
      const observed=odCalls.calls.all().map(x=>JSON.stringify(x.returnValue));
      expect(observed.length).toBeGreaterThan(0);expect(observed.every(x=>x===original)).toBeTrue();
      odCalls.calls.reset();
      pair(138,kind==="dense_shared_stations"?150:163);
      // Selection notifications are explicit in native bindings; scope update notification below.
      node.nodesUpdated();section.trainrunSectionsUpdated();
      const scoped=od.originDestinationData();
      expect(scoped.some(r=>r.destinationId===(kind==="dense_shared_stations"?150:163))).toBeTrue();
      expect(JSON.stringify(scoped)).not.toEqual(original);
      console.log("R2G_SCOPE "+JSON.stringify({kind,cosmeticCalls:observed.length,cosmeticEqual:true,scope:scoped,
        scopeChanged:JSON.stringify(scoped)!==original,scopeComputes:odCalls.calls.count()}));
      odComponent.ngOnDestroy();odComponent=undefined;
      // Exercise an explicit feasible transfer via the existing service when possible.
      const candidates=hub.getPorts();
      let added=false,chosen:number[]=[];
      for(let i=0;i<candidates.length&&!added;i++)for(let j=i+1;j<candidates.length&&!added;j++){
        const a=candidates[i].getTrainrunSection(),b=candidates[j].getTrainrunSection();
        if(a.getTrainrunId()===b.getTrainrunId()||!hub.isConnectionFeasible(candidates[i],candidates[j]))continue;
        const before=hub.getConnections().length;node.addConnectionToNode(hub.getId(),a.getId(),b.getId());
        added=hub.getConnections().length>before;if(added)chosen=[a.getId(),b.getId()];
      }
      expect(added).toBeTrue();
      console.log("R2G_TRANSFER "+JSON.stringify({kind,added,sections:chosen,connections:hub.getConnections().length}));
      const clicked=new IsTrainrunSelectedService(train);cleanup.push(clicked);
      const sg1=new Sg1LoadTrainrunItemService(node,train,section,filter,clicked,ui);cleanup.push(sg1);
      const sg2=new Sg2TrainrunPathService(sg1,new SgStopService());cleanup.push(sg2);
      const sg3=new Sg3TrainrunsService(sg2,sg1);cleanup.push(sg3);
      const sg4=new Sg4ToggleTrackOccupierService(sg3,ui);cleanup.push(sg4);
      const sg5=new Sg5FilterService(sg4);cleanup.push(sg5);
      const sg6=new Sg6TrackService(sg5,data,node,section,train);cleanup.push(sg6);
      node.unselectAllNodes();
      train.setTrainrunAsSelected(target.getTrainrunId());
      clicked.setTrainrunIdSelectedByClick(target.getTrainrunId());
      ui.setEditorMode(EditorMode.StreckengrafikEditing);
      let trackOutputs=0;
      const sgSub=sg6.getSgSelectedTrainrun().subscribe(v=>{if(v)trackOutputs++;});
      expect(trackOutputs).toBeGreaterThan(0);

      const td=(d:any,depth=0):any=>d?{track:d.track,nodeId1:d.nodeId1,nodeId2:d.nodeId2,
        segments:d.sectionTrackSegments,group:d.getTrackGrp(),children:depth<1?d.getNodeTracks().map((x:any)=>td(x,depth+1)):[]}:null;
      const project=(v:any)=>JSON.stringify({trainrunId:v.trainrunId,frequency:v.frequency,
        startTime:v.startTime,endTime:v.endTime,trainruns:v.trainruns.map((t:any)=>({
          trainrunId:t.trainrunId,frequency:t.frequency,frequencyOffset:t.frequencyOffset,
          items:t.sgTrainrunItems.map((i:any)=>({kind:i.isNode()?"node":"section",nodeId:i.nodeId,
            sectionId:i.trainrunSectionId,departureNodeId:i.departureNodeId,arrivalNodeId:i.arrivalNodeId,
            departure:i.departureTime,arrival:i.arrivalTime,backward:i.backward,stops:i.numberOfStops,
            turnaround:i.isTurnaround,extra:i.extraTrains,headway:i.minimumHeadwayTime,track:td(i.trackData)}))
        }))});

      const outputs:string[]=[];
      const sub=sg6.getSgSelectedTrainrun().subscribe(v=>{if(v)outputs.push(project(v));});
      expect(outputs.length).toBeGreaterThan(0);
      const beforeSG=outputs.at(-1)!;outputs.length=0;
      toggle();toggle();
      expect(outputs.length).toBeGreaterThan(0);expect(outputs.every(x=>x===beforeSG)).toBeTrue();
      const cosmetic=outputs.length;outputs.length=0;
      const selectedTrain=target.getTrainrun();
      const frequency=data.getTrainrunFrequencies().find(f=>f.id!==selectedTrain.getTrainrunFrequency().id&&f.frequency>0)!;
      const beforeDTO=JSON.stringify(data.getNetzgrafikDto());
      const beforeOD=JSON.stringify(od.originDestinationData());
      const t=performance.now();train.updateTrainrunFrequency(selectedTrain,frequency,0);const editMs=performance.now()-t;
      const changedDTO=beforeDTO!==JSON.stringify(data.getNetzgrafikDto()),changedSG=outputs.some(x=>x!==beforeSG);
      expect(changedDTO).toBeTrue();expect(changedSG).toBeTrue();
      const afterOD=JSON.stringify(od.originDestinationData());
      console.log("R2G_EDIT "+JSON.stringify({kind,cosmetic,sgChanged:changedSG,sgOutputs:outputs.length,changedDTO,
        odChanged:beforeOD!==afterOD,editMs,frequency:frequency.id}));
      sub.unsubscribe();sgSub.unsubscribe();
      // Persisted graph roundtrip after compound edit (transfer + frequency).
      const saved=data.getNetzgrafikDto();
      const semantic=(d:NetzgrafikDto)=>JSON.stringify({sections:d.trainrunSections.map(s=>({id:s.id,source:s.sourceNodeId,target:s.targetNodeId,trainrun:s.trainrunId,
        sourceDeparture:s.sourceDeparture.time,targetArrival:s.targetArrival.time,travel:s.travelTime.time,backward:s.backwardTravelTime.time})),
        nodes:d.nodes.map(n=>({id:n.id,ports:n.ports.map(p=>p.id).sort((a,b)=>a-b),connections:n.connections.map(c=>[c.port1Id,c.port2Id])})),
        trains:d.trainruns});
      ui.setEditorMode(EditorMode.NetzgrafikEditing);
      for(const svc of cleanup.reverse())svc.ngOnDestroy();cleanup.length=0;
      data.loadNetzgrafikDto(structuredClone(saved));
      const restored=data.getNetzgrafikDto();
      expect(validate(restored)).toEqual(components);
      const equivalent=semantic(saved)===semantic(restored);
      console.log("R2G_ROUNDTRIP "+JSON.stringify({kind,equivalent,connections:restored.nodes.reduce((n,x)=>n+x.connections.length,0)}));
      expect(equivalent).toBeTrue();
    }finally{
      odComponent?.ngOnDestroy();for(const svc of cleanup.reverse())svc.ngOnDestroy();
      if(mounted)controller.ngOnDestroy();
      autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },180000);
});
