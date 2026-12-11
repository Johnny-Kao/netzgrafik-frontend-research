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
describe("R2F low-overhead rendering and resource baseline",()=>{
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

    const gc=(globalThis as any).gc as (()=>void)|undefined;
    const memory=()=>((performance as any).memory?.usedJSHeapSize as number|undefined)??null;
    const frame=()=>new Promise<number>(r=>requestAnimationFrame(r));
    const forceHeap=async()=>{
      await wait(420);
      if(!gc)return null;
      for(let i=0;i<3;i++){gc();await wait(20);}
      return memory();
    };
    try {
      const input=cfg.dto();
      data.loadNetzgrafikDto(input);
      expect(node.getNodes().length).toBe(input.nodes.length);
      expect(section.getTrainrunSections().length).toBe(input.trainrunSections.length);
      controller.init();autosave.reset();await wait(420);
      const target=section.getTrainrunSections().find(s=>s.getTrainrunId()===train.getTrainruns()[0].getId())!;
      const first=target.getSourceNode();
      view.svgMouseController.moveNetzgrafikEditorViewFocalPoint(new Vec2D(first.getPositionX(),first.getPositionY()));
      view.setTrainrunSectionAsSelected(target);
      await wait(420);
      const original=JSON.stringify(data.getNetzgrafikDto());
      const svgSize=svg.querySelectorAll("*").length;
      let zoomIn=true,panRight=true;
      const wheel=()=>{svg.dispatchEvent(new WheelEvent("wheel",{deltaY:zoomIn?-100:100,clientX:300,clientY:200,bubbles:true,cancelable:true}));zoomIn=!zoomIn;};
      const pan=()=>{
        const dx=panRight?1:-1;panRight=!panRight;
        svg.dispatchEvent(new MouseEvent("mousedown",{button:0,buttons:1,clientX:300,clientY:200,bubbles:true}));
        for(let i=1;i<=5;i++)svg.dispatchEvent(new MouseEvent("mousemove",{button:0,buttons:1,clientX:300+dx*i*8,clientY:200,bubbles:true}));
        svg.dispatchEvent(new MouseEvent("mouseup",{button:0,buttons:0,clientX:300+dx*40,clientY:200,bubbles:true}));
      };
      const toggle=()=>EditorFilterViewComponent.prototype.filterDirectionArrowsChanged.call({
        filterDirectionArrows:!filter.isFilterDirectionArrowsEnabled(),filterService:filter
      } as any);
      let selected=true;
      const selection=()=>{if(selected)train.unselectAllTrainruns();else view.setTrainrunSectionAsSelected(target);selected=!selected;};
      const actions=[["viewport",()=>cull.onViewportChangeUpdateRendering(true)],["wheel",wheel],
        ["pan",pan],["selection",selection],["arrows",toggle]] as const;
      // NO high-frequency spies, wrappers, or mutation observer during timings.
      for(const [name,action] of actions){
        for(let i=0;i<6;i++)action();
        await wait(420);
        const before=JSON.stringify(data.getNetzgrafikDto());
        const samples:number[]=[], intervals:number[]=[];
        for(let i=0;i<40;i++){
          const f0=await frame();
          const t=performance.now();action();samples.push(performance.now()-t);
          const f1=await frame();intervals.push(f1-f0);
        }
        await wait(420);
        const unchanged=before===JSON.stringify(data.getNetzgrafikDto());
        expect(unchanged).withContext(name).toBeTrue();
        console.log("R2F_LATENCY "+JSON.stringify({dataset:cfg.name,name,sync:summarize(samples),
          frame:summarize(intervals),framesOver25ms:intervals.filter(x=>x>25).length,
          framesOver50ms:intervals.filter(x=>x>50).length,unchanged,svgElements:svg.querySelectorAll("*").length}));
      }
      // Repeated fixed workload and forced-GC snapshots. Does not establish a leak.
      const heaps:(number|null)[]=[];
      heaps.push(await forceHeap());
      for(let batch=0;batch<5;batch++){
        for(let i=0;i<20;i++){wheel();pan();}
        heaps.push(await forceHeap());
      }
      const unchanged=original===JSON.stringify(data.getNetzgrafikDto());
      expect(unchanged).toBeTrue();
      console.log("R2F_HEAP "+JSON.stringify({dataset:cfg.name,forcedGC:!!gc,heaps,
        actionsPerBatch:40,batches:5,svgBefore:svgSize,svgAfter:svg.querySelectorAll("*").length,unchanged}));
      // Sampled CPU is isolated from the latency series. Node-side CDP driver
      // listens for these markers and profiles the local test browser only.
      console.log("R2F_CPU_START "+cfg.name);
      await wait(2000);
      for(let i=0;i<40;i++){wheel();pan();await wait(0);}
      console.log("R2F_CPU_END "+cfg.name);
      await wait(1500);
    }finally{
      controller.ngOnDestroy();
      autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();
      ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },180000);
});
