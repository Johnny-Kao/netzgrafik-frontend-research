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


import {NetzgrafikDto} from "../../data-structures/business.data.structures";
import small from "../../sample-netzgrafik/Demo_OL_LZ.json";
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
 {name:"unit",dto:()=>NetzgrafikUnitTesting.getUnitTestNetzgrafik()},
 {name:"ol_lz",dto:()=>structuredClone(small) as NetzgrafikDto},
 {name:"demo_1x",dto:()=>replicated(1)},
 {name:"demo_2x",dto:()=>replicated(2)},
 {name:"demo_5x",dto:()=>replicated(5)},
 {name:"demo_10x",dto:()=>replicated(10)},
];
describe("R2C scaling",()=>{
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
      console.log("R2C_DATA "+JSON.stringify(baseMeta));
      const post=spyOn(view,"postDisplayRendering").and.callThrough();
      const pkBuild=spyOn<any>(pk,"getPerlenketteTrainrun").and.callThrough();
      const dto=spyOn(data,"getNetzgrafikDto").and.callThrough();
      const cullSpy=spyOn(cull,"onViewportChangeUpdateRendering").and.callThrough();
      observer.observe(svg,{subtree:true,childList:true,attributes:true,characterData:true});
      const toggle=()=>{if(filter.isFilterDirectionArrowsEnabled())filter.disableFilterDirectionArrows();else filter.enableFilterDirectionArrows();};
      const measure=async(name:string,action:()=>void,n=20,expectedUnchanged=true)=>{
        // Warmup then measure each actual action, not accumulated debounce or browser paint.
        for(let i=0;i<2;i++)action(); await wait(380);
        const before=JSON.stringify(data.getNetzgrafikDto());
        const heapBefore=(performance as any).memory?.usedJSHeapSize??null;
        const samples:number[]=[], counts:{post:number,pk:number,cull:number,attributes:number,childList:number}[]=[];
        dto.calls.reset();
        for(let i=0;i<n;i++){
          post.calls.reset(); pkBuild.calls.reset(); cullSpy.calls.reset(); observer.takeRecords();
          const t=performance.now(); action(); samples.push(performance.now()-t);
          const m=observer.takeRecords();
          counts.push({post:post.calls.count(),pk:pkBuild.calls.count(),cull:cullSpy.calls.count(),
            attributes:m.filter(x=>x.type==="attributes").length,childList:m.filter(x=>x.type==="childList").length});
          await wait(0);
        }
        await wait(380);
        const dtoReads=dto.calls.count();
        const unchanged=before===JSON.stringify(data.getNetzgrafikDto());
        if(expectedUnchanged)expect(unchanged).withContext(name).toBeTrue();
        const heapAfter=(performance as any).memory?.usedJSHeapSize??null;
        console.log("R2C_METRIC "+JSON.stringify({dataset:cfg.name,name,...summarize(samples),
          counts, dtoReads,unchanged,svgElements:svg.querySelectorAll("*").length,heapBefore,heapAfter}));
      };
      await measure("viewport_selected",()=>cull.onViewportChangeUpdateRendering(true));
      let zoomIn=true;
      await measure("zoom_alternate",()=>{if(zoomIn)view.svgMouseController.zoomIn(new Vec2D(.5,.5));
        else view.svgMouseController.zoomOut(new Vec2D(.5,.5));zoomIn=!zoomIn;});
      let selected=true;
      await measure("selection_alternate",()=>{if(selected)train.unselectAllTrainruns();else view.setTrainrunSectionAsSelected(target);selected=!selected;});
      view.setTrainrunSectionAsSelected(target);
      await measure("direction_arrow_toggle",toggle);
      // Cross-view service computations in isolation: detach main SVG controller to avoid inventing simultaneous view usage.
      observer.disconnect(); controller.ngOnDestroy(); mounted=false; root.remove();
      view.setTrainrunSectionAsSelected(target);
      const od=new OriginDestinationService(node,data,train);
      const an=new AnalyticsService(node,section,train);cleanup.push(an);
      const occupancy=new KnotenAuslastungDataPreparation(train,resource,section);
      const timed=(name:string,fn:()=>unknown,n=20)=>{
        fn();fn();const a:number[]=[];let result:any;
        for(let i=0;i<n;i++){const t=performance.now();result=fn();a.push(performance.now()-t);}
        console.log("R2C_COMPUTE "+JSON.stringify({dataset:cfg.name,name,...summarize(a),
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
      // Real OD subscriptions and matrix-data calculation; SVG rendering deliberately stubbed.
      odComponent=new OriginDestinationComponent(od,ui,undo,filter,node,train,section);
      spyOn<any>(odComponent,"renderView").and.stub();
      odComponent.ngOnInit();odComponent.ngAfterViewInit();
      const odSpy=spyOn(od,"originDestinationData").and.callThrough();
      const cross=async(name:string,action:()=>void,calls:()=>any,n=10)=>{
        action();action();await wait(380);calls();const samples:number[]=[], counts:any[]=[];
        for(let i=0;i<n;i++){const t=performance.now();action();samples.push(performance.now()-t);counts.push(calls());}
        await wait(380);console.log("R2C_CROSS "+JSON.stringify({dataset:cfg.name,name,...summarize(samples),counts}));
      };
      odSpy.calls.reset();
      await cross("od_active_viewport",()=>cull.onViewportChangeUpdateRendering(true),()=>{const n=odSpy.calls.count();odSpy.calls.reset();return {od:n};});
      odSpy.calls.reset();
      await cross("od_active_arrow_toggle",toggle,()=>{const n=odSpy.calls.count();odSpy.calls.reset();return {od:n};});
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
      const snapshot=()=>{const r={sg1:sgRender.calls.count(),track:track.calls.count(),outputs:trackOutputs};
        sgRender.calls.reset();track.calls.reset();trackOutputs=0;return r;};
      await cross("sg_active_viewport",()=>cull.onViewportChangeUpdateRendering(true),snapshot);
      await cross("sg_active_arrow_toggle",toggle,snapshot);
      ui.setEditorMode(EditorMode.NetzgrafikEditing);
      await cross("sg_inactive_viewport",()=>cull.onViewportChangeUpdateRendering(true),snapshot);
      sgSub.unsubscribe();
    } finally {
      observer.disconnect();odComponent?.ngOnDestroy();
      for(const s of cleanup.reverse())s.ngOnDestroy();
      if(mounted)controller.ngOnDestroy();
      autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();
      ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },600000);
});
