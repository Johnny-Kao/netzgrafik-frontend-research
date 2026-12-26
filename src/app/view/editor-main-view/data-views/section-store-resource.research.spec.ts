import large from "../../../../benchmarks/section-store-1421-large.json";
import maintainer from "../../../../benchmarks/section-store-1421-maintainer.json";
import {NetzgrafikDto} from "../../../data-structures/business.data.structures";
import {DataService} from "../../../services/data/data.service";
import {NodeService} from "../../../services/data/node.service";
import {ResourceService} from "../../../services/data/resource.service";
import {TrainrunService} from "../../../services/data/trainrun.service";
import {TrainrunSectionService} from "../../../services/data/trainrunsection.service";
import {BaseDataService} from "../../../services/data/basedata.service";
import {NoteService} from "../../../services/data/note.service";
import {LabelGroupService} from "../../../services/data/labelgroup.service";
import {LabelService} from "../../../services/data/label.service";
import {NetzgrafikColoringService} from "../../../services/data/netzgrafikColoring.service";
import {UndoService} from "../../../services/data/undo.service";
import {CopyService} from "../../../services/data/copy.service";
import {LogService} from "../../../logger/log.service";
import {LogPublishersService} from "../../../logger/log.publishers.service";
import {FilterService} from "../../../services/ui/filter.service";
import {UiInteractionService} from "../../../services/ui/ui.interaction.service";
import {LoadPerlenketteService} from "../../../perlenkette/service/load-perlenkette.service";
import {NetzgrafikUnitTesting} from "../../../../integration-testing/netzgrafik.unit.testing";
import {ConnectionsViewObject} from "./connectionViewObject";
import {EditorView} from "./editor.view";
import {EditorMainViewComponent} from "../editor-main-view.component";
import {NodeViewObject} from "./nodeViewObject";
import {NoteViewObject} from "./noteViewObject";
import {TrainrunSectionViewObject} from "./trainrunSectionViewObject";
import {TransitionViewObject} from "./transitionViewObject";
import {StaticDomTags} from "./static.dom.tags";
import {LevelOfDetailService} from "../../../services/ui/level.of.detail.service";
import {ViewportCullService} from "../../../services/ui/viewport.cull.service";
import {PositionTransformationService} from "../../../services/util/position.transformation.service";
import {AutoLayoutService} from "../../../services/util/auto-layout.service";

describe("Section store application resource probe", () => {
  let controller: EditorMainViewComponent;
  let viewport: ViewportCullService;
  let svg: SVGSVGElement;
  let dataService: DataService;
  let nodeService: NodeService;
  let resourceService: ResourceService;
  let trainrunService: TrainrunService;
  let trainrunSectionService: TrainrunSectionService;
  let baseDataService: BaseDataService;
  let noteService: NoteService;
  let logService: LogService = null;
  let logPublishersService: LogPublishersService = null;
  let labelGroupService: LabelGroupService = null;
  let labelService: LabelService = null;
  let filterService: FilterService = null;
  let netzgrafikColoringService: NetzgrafikColoringService = null;
  let copyService: CopyService = null;
  let uiInteractionService: UiInteractionService = null;
  let loadPerlenketteService: LoadPerlenketteService = null;
  let undoService: UndoService = null;
  let editorView: EditorView = null;

  beforeEach(() => {
    baseDataService = new BaseDataService();
    resourceService = new ResourceService();
    logPublishersService = new LogPublishersService();
    logService = new LogService(logPublishersService);
    labelGroupService = new LabelGroupService();
    labelService = new LabelService(labelGroupService);
    filterService = new FilterService(labelService, labelGroupService);
    trainrunService = new TrainrunService(logService, labelService, filterService);
    trainrunSectionService = new TrainrunSectionService(trainrunService, filterService);
    nodeService = new NodeService(
      resourceService,
      trainrunService,
      trainrunSectionService,
      labelService,
      filterService,
    );
    noteService = new NoteService(labelService, filterService);
    netzgrafikColoringService = new NetzgrafikColoringService();
    dataService = new DataService(
      resourceService,
      nodeService,
      trainrunSectionService,
      trainrunService,
      baseDataService,
      noteService,
      labelService,
      labelGroupService,
      filterService,
      netzgrafikColoringService,
    );

    loadPerlenketteService = new LoadPerlenketteService(
      trainrunService,
      trainrunSectionService,
      nodeService,
      filterService,
    );

    uiInteractionService = new UiInteractionService(
      filterService,
      nodeService,
      noteService,
      baseDataService,
      trainrunSectionService,
      trainrunService,
      netzgrafikColoringService,
      loadPerlenketteService,
      dataService,
    );

    undoService = new UndoService(dataService, trainrunService, filterService);

    copyService = new CopyService(
      dataService,
      trainrunService,
      trainrunSectionService,
      nodeService,
      noteService,
      filterService,
      uiInteractionService,
      undoService,
    );

    const viewportCullService = viewport = new ViewportCullService(
      uiInteractionService,
      nodeService,
      noteService,
      trainrunSectionService,
    );

    const levelOfDetailService = new LevelOfDetailService(uiInteractionService);

    const positionTransformationService = new PositionTransformationService(
      trainrunSectionService,
      nodeService,
      noteService,
      uiInteractionService,
      viewportCullService,
    );

    const autoLayoutService = new AutoLayoutService(
      nodeService,
      uiInteractionService,
      trainrunService,
      trainrunSectionService,
      viewportCullService,
    );

    controller = new EditorMainViewComponent(
      nodeService,
      trainrunSectionService,
      trainrunService,
      filterService,
      uiInteractionService,
      noteService,
      undefined,
      dataService,
      undoService,
      copyService,
      viewportCullService,
      levelOfDetailService,
      undefined,
      positionTransformationService,
      autoLayoutService,
    );

    editorView = controller.editorView;
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "graphContainer";
    svg.setAttribute("width", "1400");
    svg.setAttribute("height", "900");
    document.body.appendChild(svg);
    // Real controller subscriptions, model services and D3 display methods.
    controller.init();
    viewport.onViewportChangeUpdateRendering(false);
  });
  afterEach(() => {
    controller.ngOnDestroy();
    svg.remove();
  });

  it("measures actual controller and SVG work in independent browser phases", async () => {
    const bridge: {state:string;phase:string;samples:number[];data:{peakSampleHeapBytes:number;edges:number}}=(window.top as any).__section1421Resource={state:"idle",phase:"",samples:[] as number[],data:null};
    const pause=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
    const sleep=()=>new Promise<void>(resolve=>setTimeout(resolve,20));
    const wait=async (state:string)=>{
      const deadline=performance.now()+120000;
      while(bridge.state!==state){if(performance.now()>deadline)throw new Error("CDP handshake timeout "+state);await sleep();}
    };
    const layout=()=>svg.getBoundingClientRect();
    const count=()=>svg.querySelectorAll(StaticDomTags.EDGE_ROOT_CONTAINER_DOM_REF).length;
    const runs=Number(new URLSearchParams(window.top.location.search).get("samples"))||100;
    const measure=async(name:string,fn:(i:number)=>void, samples=runs,warmup=8)=>{
      for(let i=0;i<warmup;i++){fn(i);await Promise.resolve();await Promise.resolve();layout();await pause();}
      bridge.phase=name;bridge.samples=[];bridge.data=null;bridge.state="ready";
      await wait("go");
      console.timeStamp("section1421-start:"+name);
      const durations:number[]=[];
      const heaps:number[]=[];
      for(let i=0;i<samples;i++){
        const start=performance.now();
        fn(i);await Promise.resolve();await Promise.resolve();layout();
        durations.push(performance.now()-start);
        const mem=(performance as any).memory;
        if(mem)heaps.push(mem.usedJSHeapSize);
        await pause();
      }
      console.timeStamp("section1421-end:"+name);
      bridge.samples=durations;
      bridge.data={peakSampleHeapBytes:heaps.length?Math.max(...heaps):null,edges:count()};
      bridge.state="finished";await wait("continue");bridge.state="idle";
    };
    try{
      for(const [name,fixture,n] of [["408",maintainer,408],["1632",large,1632]] as const){
        await measure(name+"/load",()=>dataService.loadNetzgrafikDto(structuredClone(fixture as NetzgrafikDto)),20,2);
        filterService.resetFilterSymmetry();
        trainrunService.unselectAllTrainruns(false);
        viewport.onViewportChangeUpdateRendering(false);
        expect(trainrunSectionService.getTrainrunSections().length).toBe(n);
        expect(count()).toBe(n);
        const sections=trainrunSectionService.getTrainrunSections();
        for(const s of sections){
          expect(s.getSourceNode().getId()).toBe(s.getSourceNodeId());
          expect(s.getTargetNode().getId()).toBe(s.getTargetNodeId());
          expect(s.getTrainrun().getId()).toBe(s.getTrainrunId());
        }
        await measure(name+"/unselected-redraw",()=>viewport.onViewportChangeUpdateRendering(false));
        const selected=sections[0].getTrainrun();
        trainrunService.setTrainrunAsSelected(selected.getId());
        await measure(name+"/selected-redraw",()=>viewport.onViewportChangeUpdateRendering(false));
        filterService.disableFilterSymmetry(false);
        await measure(name+"/selected-symmetric",()=>viewport.onViewportChangeUpdateRendering(false));
        filterService.resetFilterSymmetry();
        const vb=uiInteractionService.getViewboxProperties(EditorView.svgName);
        vb.panZoomWidth=1400;vb.panZoomHeight=900;
        const first=sections[0].getSourceNode();
        const x=first.getPositionX(),y=first.getPositionY();
        await measure(name+"/pan",i=>{
          vb.panZoomLeft=x-500+(i%10)*100;
          vb.panZoomTop=y-300+(i%6)*100;
          editorView.onViewboxChanged(vb);
        });
        trainrunService.unselectAllTrainruns(false);
        viewport.onViewportChangeUpdateRendering(false);
        expect(count()).toBe(n);
      }
    }finally{bridge.state="done";}
  },600000);
});
