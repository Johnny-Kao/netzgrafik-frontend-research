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
const configs=[
 {name:"demo_1x",dto:()=>replicated(1)},
 {name:"demo_10x",dto:()=>replicated(10)},
];
describe("R2E deeper attribution",()=>{
 for(const cfg of configs) it(cfg.name,async()=>{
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
    const observer=new MutationObserver(()=>{});
    let mounted=true;
    let odComponent: OriginDestinationComponent | undefined;
    const cleanup: {ngOnDestroy():void}[]=[];

    // Selected-method wall time, not statistical CPU self time.
    const stats:Record<string,{calls:number,inclusive:number,exclusive:number}>={};
    const stack:{child:number}[]=[];
    const restore:(()=>void)[]=[];
    const hook=(obj:any,key:string,label:string)=>{
      const original=obj[key];
      if(typeof original!=="function")throw Error("Missing profile method "+label);
      const own=Object.prototype.hasOwnProperty.call(obj,key);
      obj[key]=function(this:any,...args:any[]){
        const frame={child:0};stack.push(frame);const start=performance.now();
        try{return original.apply(this,args);}
        finally{
          const elapsed=performance.now()-start;stack.pop();
          const s=stats[label]??(stats[label]={calls:0,inclusive:0,exclusive:0});
          s.calls++;s.inclusive+=elapsed;s.exclusive+=Math.max(0,elapsed-frame.child);
          if(stack.length)stack[stack.length-1].child+=elapsed;
        }
      };
      restore.push(()=>{if(own)obj[key]=original;else delete obj[key];});
    };
    const resetProfile=()=>{for(const key of Object.keys(stats))delete stats[key];};
    const reportProfile=(name:string,n:number)=>console.log("R2E_PROFILE "+JSON.stringify({
      dataset:cfg.name,name,n,methods:Object.entries(stats).map(([method,s])=>({method,...s}))}));
    try {
      const input=cfg.dto();
      const t0=performance.now(); data.loadNetzgrafikDto(input);
      const loadMs=performance.now()-t0;
      expect(node.getNodes().length).toBe(input.nodes.length);
      expect(section.getTrainrunSections().length).toBe(input.trainrunSections.length);
      expect(train.getTrainruns().length).toBe(input.trainruns.length);
      controller.init(); autosave.reset(); await wait(400);
      const target=section.getTrainrunSections().find(s=>s.getTrainrunId()===(cfg.name==="unit"?1:train.getTrainruns()[0].getId()))!;
      expect(target).toBeDefined();
      const first=target.getSourceNode();
      const second=target.getTargetNode();
      view.svgMouseController.moveNetzgrafikEditorViewFocalPoint(new Vec2D(first.getPositionX(),first.getPositionY()));
      view.setTrainrunSectionAsSelected(target);
      await wait(400);
      const baseMeta={dataset:cfg.name,nodes:node.getNodes().length,sections:section.getTrainrunSections().length,
        trainruns:train.getTrainruns().length,selectedTrainrunSections:section.getAllTrainrunSectionsForTrainrun(target.getTrainrunId()).length,
        selectedNodePorts:first.getPorts().length,visibleNodes:node.getVisibleNodes().length,loadMs};
      console.log("R2E_DATA "+JSON.stringify(baseMeta));
      const post=spyOn(view,"postDisplayRendering").and.callThrough();
      const pkBuild=spyOn<any>(pk,"getPerlenketteTrainrun").and.callThrough();
      const dto=spyOn(data,"getNetzgrafikDto").and.callThrough();
      const cullSpy=spyOn(cull,"onViewportChangeUpdateRendering").and.callThrough();
      hook(node,"getNodeFromTransition","node.transitionOwner");
      hook(node,"getNodeForConnection","node.connectionOwner");
      hook(Node.prototype,"getTransitionFromId","node.transitionIdScan");
      hook(Node.prototype,"getConnectionFromId","node.connectionIdScan");
      hook(view.transitionsView,"filtertransitionToDisplay","transition.filter");
      hook(view.transitionsView,"createTransitions","transition.create");
      hook(TrainrunSection.prototype,"routeEdgeAndPlaceText","section.routeEdgeAndPlaceText");
      hook(view.nodesView,"updateNodeDisplayConstraints","node.updateDisplayConstraints");
      hook(view.nodesView,"displayNodes","view.displayNodes");
      hook(view.trainrunSectionsView,"displayTrainrunSection","view.displaySections");
      hook(view.transitionsView,"displayTransitions","view.displayTransitions");
      hook(view.connectionsView,"displayConnections","view.displayConnections");
      hook(view.notesView,"displayNotes","view.displayNotes");
      hook(view.trainrunSectionsView,"createViewTrainrunSectionDataObjects","view.sectionObjects");
      hook(view.nodesView,"createViewNodeDataObjects","view.nodeObjects");
      hook(view,"doCullCheckPositionsInViewport","view.cullCheck");
      hook(view,"postDisplayRendering","view.postDisplay");
      hook(filter,"filterTrainrun","filter.trainrun");
      hook(filter,"filterTrainrunsection","filter.section");
      hook(train,"getConnectedTrainrunIdsFirstOrder","train.connectedIds");
      hook(pk,"getPerlenketteTrainrun","pk.build");
      hook(data,"getNetzgrafikDto","data.dto");
      hook(cull,"onViewportChangeUpdateRendering","viewport.refresh");
      observer.observe(svg,{subtree:true,childList:true,attributes:true,characterData:true});
      const toggle=()=>EditorFilterViewComponent.prototype.filterDirectionArrowsChanged.call({
        filterDirectionArrows:!filter.isFilterDirectionArrowsEnabled(),filterService:filter
      } as any);
      const measure=async(name:string,action:()=>void,n=6,expectedUnchanged=true)=>{
        // Warmup then measure each actual action, not accumulated debounce or browser paint.
        for(let i=0;i<2;i++)action(); await wait(380);
        const before=JSON.stringify(data.getNetzgrafikDto());
        const heapBefore=(performance as any).memory?.usedJSHeapSize??null;
        const samples:number[]=[], counts:{post:number,pk:number,cull:number,attributes:number,childList:number}[]=[];
        dto.calls.reset(); resetProfile();
        for(let i=0;i<n;i++){
          post.calls.reset(); pkBuild.calls.reset(); cullSpy.calls.reset(); observer.takeRecords();
          const t=performance.now(); action(); samples.push(performance.now()-t);
          const m=observer.takeRecords();
          counts.push({post:post.calls.count(),pk:pkBuild.calls.count(),cull:cullSpy.calls.count(),
            attributes:m.filter(x=>x.type==="attributes").length,childList:m.filter(x=>x.type==="childList").length});
          await wait(0);
        }
        await wait(380);
        const dtoReads=dto.calls.count(); reportProfile(name,n);
        const unchanged=before===JSON.stringify(data.getNetzgrafikDto());
        if(expectedUnchanged)expect(unchanged).withContext(name).toBeTrue();
        const heapAfter=(performance as any).memory?.usedJSHeapSize??null;
        console.log("R2E_METRIC "+JSON.stringify({dataset:cfg.name,name,...summarize(samples),
          counts, dtoReads,unchanged,svgElements:svg.querySelectorAll("*").length,heapBefore,heapAfter}));
      };
      await measure("viewport_selected",()=>cull.onViewportChangeUpdateRendering(true));
      let zoomIn=true;
      await measure("actual_wheel_alternate",()=>{svg.dispatchEvent(new WheelEvent("wheel",{
        deltaY:zoomIn?-100:100,clientX:300,clientY:200,bubbles:true,cancelable:true}));zoomIn=!zoomIn;});
      let panRight=true;
      await measure("actual_pan_gesture",()=>{
        const dx=panRight?1:-1;panRight=!panRight;
        svg.dispatchEvent(new MouseEvent("mousedown",{button:0,buttons:1,clientX:300,clientY:200,bubbles:true}));
        for(let i=1;i<=5;i++)svg.dispatchEvent(new MouseEvent("mousemove",{button:0,buttons:1,clientX:300+dx*i*8,clientY:200,bubbles:true}));
        svg.dispatchEvent(new MouseEvent("mouseup",{button:0,buttons:0,clientX:300+dx*40,clientY:200,bubbles:true}));
      });
      let selected=true;
      await measure("selection_alternate",()=>{if(selected)train.unselectAllTrainruns();else view.setTrainrunSectionAsSelected(target);selected=!selected;});
      view.setTrainrunSectionAsSelected(target);
      await measure("direction_arrow_toggle",toggle);
      // Frame interval probe: synthetic single wheel event per animation frame.
      // Intervals include scheduler/vsync and action execution, not input-to-paint.
      const frameSamples:number[]=[];
      let frameZoom=true;
      for(let i=0;i<12;i++){
        const start=await new Promise<number>(r=>requestAnimationFrame(r));
        svg.dispatchEvent(new WheelEvent("wheel",{deltaY:frameZoom?-100:100,clientX:300,clientY:200,bubbles:true,cancelable:true}));
        frameZoom=!frameZoom;
        const end=await new Promise<number>(r=>requestAnimationFrame(r));
        if(i>=2)frameSamples.push(end-start);
      }
      console.log("R2E_FRAME "+JSON.stringify({dataset:cfg.name,...summarize(frameSamples)}));
      // Cross-view service computations in isolation: detach main SVG controller to avoid inventing simultaneous view usage.
      observer.disconnect(); controller.ngOnDestroy(); mounted=false; root.remove();
      view.setTrainrunSectionAsSelected(target);
      const od=new OriginDestinationService(node,data,train);
      const an=new AnalyticsService(node,section,train);cleanup.push(an);
      const occupancy=new KnotenAuslastungDataPreparation(train,resource,section);
      hook(od,"originDestinationData","od.compute");
      hook(an,"findShortestDistanceNodes","analytics.shortestPath");
      hook(occupancy,"computeAuslastungsMatrix","occupancy.compute");
      const timed=(name:string,fn:()=>unknown,n=6)=>{
        fn();fn();resetProfile();const a:number[]=[];let result:any;
        for(let i=0;i<n;i++){const t=performance.now();result=fn();a.push(performance.now()-t);}
        reportProfile(name,n);console.log("R2E_COMPUTE "+JSON.stringify({dataset:cfg.name,name,...summarize(a),
          resultCount:Array.isArray(result)?result.length:result}));
        return result;
      };
      timed("single_node_occupancy",()=>{occupancy.computeAuslastungsMatrix(first);return occupancy.getNodesData().length;});
      timed("single_origin_shortest_paths",()=>{an.calculateShortestDistanceNodesFromStartingNode(first.getId());return an.findAllShortestDistanceNodesSubject.value.length;},10);
      node.unselectAllNodes();
      // All-pairs output grows quadratically. Bound to 102 nodes; larger tests use explicit fixed output scope.
      if(node.getNodes().length<=102){
        const rows=timed("od_all_visible",()=>od.originDestinationData(),10);
        expect(rows.length).toBe(od.getODOutputNodes().length*(od.getODOutputNodes().length-1));
      }
      node.selectNode(first.getId(),false);node.selectNode(second.getId(),false);
      const fixed=timed("od_two_outputs",()=>od.originDestinationData(),10);expect(fixed.length).toBe(2);
      // Same exported graph algorithms and inputs as OriginDestinationService; measure each stage.
      const stages:any[]=[];
      for(let i=0;i<8;i++){
        const nodes=node.getNodes(), odNodes=od.getODOutputNodes(), trains=train.getVisibleTrainruns();
        const penalty=data.getAnalyticsSettings().originDestinationSettings.connectionPenalty;
        let t=performance.now();
        const [edges,successor]=buildEdges(nodes,odNodes,trains,penalty,train,24*60);
        const build=performance.now()-t;t=performance.now();
        const neighbors=computeNeighbors(edges);
        const adjacency=performance.now()-t;t=performance.now();
        const vertices=topoSort(neighbors);
        const sort=performance.now()-t;t=performance.now();
        const results=odNodes.map(n=>computeShortestPaths(n.getId(),neighbors,vertices,successor));
        const search=performance.now()-t;
        if(i>=2)stages.push({build,adjacency,sort,search,edges:edges.length,vertices:vertices.length,
          resultSizes:results.map(r=>r.size)});
      }
      console.log("R2E_OD_STAGES "+JSON.stringify({dataset:cfg.name,stages}));
      // Real OD subscriptions and matrix-data calculation; SVG rendering deliberately stubbed.
      odComponent=new OriginDestinationComponent(od,ui,undo,filter,node,train,section);
      spyOn<any>(odComponent,"renderView").and.stub();
      odComponent.ngOnInit();odComponent.ngAfterViewInit();
      const odSpy=spyOn(od,"originDestinationData").and.callThrough();
      const cross=async(name:string,action:()=>void,calls:()=>any,n=6)=>{
        action();action();await wait(380);calls();resetProfile();const samples:number[]=[], counts:any[]=[];
        for(let i=0;i<n;i++){const t=performance.now();action();samples.push(performance.now()-t);counts.push(calls());}
        await wait(380);reportProfile(name,n);console.log("R2E_CROSS "+JSON.stringify({dataset:cfg.name,name,...summarize(samples),counts}));
      };
      odSpy.calls.reset();
      await cross("od_active_viewport",()=>cull.onViewportChangeUpdateRendering(true),()=>{const n=odSpy.calls.count();odSpy.calls.reset();return {od:n};});
      odSpy.calls.reset();
      await cross("od_active_arrow_toggle",toggle,()=>{const n=odSpy.calls.count();odSpy.calls.reset();return {od:n};});
      const odBefore=JSON.stringify(od.originDestinationData());
      const odOutputs:string[]=[];
      const originalOD=od.originDestinationData;
      od.originDestinationData=function(){const rows=originalOD.call(this);odOutputs.push(JSON.stringify(rows));return rows;};
      cull.onViewportChangeUpdateRendering(true);
      toggle();toggle();
      od.originDestinationData=originalOD;
      console.log("R2E_EQ "+JSON.stringify({dataset:cfg.name,view:"OD",outputs:odOutputs.length,
        allEqual:odOutputs.every(s=>s===odBefore),nonempty:JSON.parse(odBefore).length}));
      odComponent.ngOnDestroy();odComponent=undefined;
      // Real SG pipeline through track estimation, without SG SVG.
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
      const sgRender=spyOn<any>(sg1,"render").and.callThrough();
      const track=spyOn<any>(sg6,"computeTrackAlignments").and.callThrough();
      hook(sg1,"render","sg1.render");hook(sg1,"loadTrainrunItems","sg1.loadItems");
      hook(sg1,"loadTrainrunItem","sg1.loadItem");
      hook(sg2,"render","sg2.render");hook(sg3,"render","sg3.render");
      hook(sg4,"render","sg4.render");hook(sg5,"render","sg5.render");
      hook(sg6,"render","sg6.render");hook(sg6,"computeTrackAlignments","sg6.trackAlignment");
      hook(sg6,"createSectionsOfInterestMap","sg6.groupSections");
      hook(sg6,"extractSectionTracks","sg6.extractTracks");
      hook(sg6,"getDistanceGridResolutionInfo","sg6.distanceResolution");
      hook(sg6,"mergeDistanceCellGridResolutionToBigSegment","sg6.mergeTrackSegments");
      hook(section,"getTrainrunSectionFromId","section.lookup");
      hook(sg6,"extractStreckenGleis","sg6.sectionTracks");hook(sg6,"mapTrackToTop","sg6.mapTrack");
      const snapshot=()=>{const r={sg1:sgRender.calls.count(),track:track.calls.count(),outputs:trackOutputs};
        sgRender.calls.reset();track.calls.reset();trackOutputs=0;return r;};
      await cross("sg_active_viewport",()=>cull.onViewportChangeUpdateRendering(true),snapshot);
      await cross("sg_active_arrow_toggle",toggle,snapshot);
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
      const eqSub=sg6.getSgSelectedTrainrun().subscribe(v=>{if(v)outputs.push(project(v));});
      const before=outputs[0];outputs.length=0;
      cull.onViewportChangeUpdateRendering(true);const afterCull=outputs.splice(0);
      toggle();const afterToggle=outputs.splice(0);
      toggle();const afterRestore=outputs.splice(0);
      console.log("R2E_EQ "+JSON.stringify({dataset:cfg.name,view:"SG",
        cull:afterCull.map(s=>s===before),toggle:afterToggle.map(s=>s===before),
        restore:afterRestore.map(s=>s===before),nonempty:!!before}));
      // Positive control: real frequency edit via domain service, followed by real
      // scope change (disable trainrun categories). Compare the resulting projections.
      const posBefore=afterRestore[afterRestore.length-1] ?? before;
      const odPosBefore=JSON.stringify(od.originDestinationData());
      const dtoBefore=JSON.stringify(data.getNetzgrafikDto());
      outputs.length=0;
      const selectedTrain=target.getTrainrun();
      const frequency=data.getTrainrunFrequencies().find(f=>f.id!==selectedTrain.getTrainrunFrequency().id && f.frequency>0);
      expect(frequency).toBeDefined();
      train.updateTrainrunFrequency(selectedTrain,frequency!,0);
      const posAfter=outputs.slice();
      const odPosAfter=JSON.stringify(od.originDestinationData());
      console.log("R2E_POS "+JSON.stringify({dataset:cfg.name,edit:"frequency",dtoChanged:dtoBefore!==JSON.stringify(data.getNetzgrafikDto()),
        sgOutputs:posAfter.length,sgChanged:posAfter.some(x=>x!==posBefore),odChanged:odPosBefore!==odPosAfter,
        oldFrequency:JSON.parse(dtoBefore).trainruns.find((t:any)=>t.id===selectedTrain.getId())?.trainrunFrequencyId,
        newFrequency:frequency!.id}));
      expect(dtoBefore).not.toEqual(JSON.stringify(data.getNetzgrafikDto()));
      expect(posAfter.length).toBeGreaterThan(0);
      eqSub.unsubscribe();
      ui.setEditorMode(EditorMode.NetzgrafikEditing);
      await cross("sg_inactive_viewport",()=>cull.onViewportChangeUpdateRendering(true),snapshot);
      sgSub.unsubscribe();
    } finally {
      for(const undoHook of restore.reverse())undoHook();
      observer.disconnect();odComponent?.ngOnDestroy();
      for(const s of cleanup.reverse())s.ngOnDestroy();
      if(mounted)controller.ngOnDestroy();
      autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();
      ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },600000);
});
