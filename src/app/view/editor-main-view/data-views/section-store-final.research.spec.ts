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

describe("Section-store native SVG research", () => {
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

  const edgeIds = () => Array.from(svg.querySelectorAll(StaticDomTags.EDGE_ROOT_CONTAINER_DOM_REF))
    .map(e => Number(e.getAttribute("id"))).sort((a,b)=>a-b);
  const nodeIds = () => Array.from(svg.querySelectorAll(StaticDomTags.NODE_DOM_REF))
    .map(e => Number(e.getAttribute("id"))).sort((a,b)=>a-b);
  const snapshot = (name:string, all=true) => {
    const edges = edgeIds();
    const nodes = nodeIds();
    const expected = trainrunSectionService.getTrainrunSections()
      .filter(s=>filterService.filterTrainrunsection(s)).map(s=>s.getId()).sort((a,b)=>a-b);
    const expectedNodes = nodeService.getNodes().filter(n=>filterService.filterNode(n))
      .map(n=>n.getId()).sort((a,b)=>a-b);
    if(all) {
      expect(edges).withContext(name).toEqual(expected);
      expect(nodes).withContext(name).toEqual(expectedNodes);
    } else {
      expect(edges.every(id=>expected.includes(id))).withContext(name).toBeTrue();
      expect(nodes.every(id=>expectedNodes.includes(id))).withContext(name).toBeTrue();
    }
    const state = {
      edges,nodes,
      transitions:svg.querySelectorAll(StaticDomTags.TRANSITION_ROOT_CONTAINER_DOM_REF).length,
      connections:svg.querySelectorAll(StaticDomTags.CONNECTION_ROOT_CONTAINER_DOM_REF).length,
      paths:Array.from(svg.querySelectorAll("path[d]")).map(p=>p.getAttribute("d")).sort(),
    };
    let h=2166136261; const raw=JSON.stringify(state);
    for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);
    console.log("SECTION1421_UI "+JSON.stringify({name,edges:edges.length,nodes:nodes.length,transitions:state.transitions,connections:state.connections,digest:(h>>>0).toString(16)}));
    return edges;
  };
  it("renders the live graph and refreshes after symmetry changes and reload", async () => {
    await Promise.resolve();
    await Promise.resolve();
    const dto=NetzgrafikUnitTesting.getUnitTestNetzgrafik();
    dataService.loadNetzgrafikDto(structuredClone(dto));
    await Promise.resolve();
    await Promise.resolve();
    filterService.resetFilterSymmetry();
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(snapshot("small-default").length).toBe(dto.trainrunSections.length);
    const target=trainrunSectionService.getTrainrunSections()[0];
    const id=target.getId();
    const train=target.getTrainrun();
    const group=trainrunSectionService.getAllTrainrunSectionsForTrainrun(train.getId());
    group.forEach(s=>{s.setSourceSymmetry(true);s.setTargetSymmetry(true);});
    filterService.disableFilterSymmetry(false);
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(snapshot("small-symmetric")).toContain(id);
    target.setSourceSymmetry(false);
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(snapshot("small-changed")).not.toContain(id);
    filterService.enableFilterSymmetry(false);
    filterService.disableFilterSymmetry(true);
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(snapshot("small-asymmetric")).toContain(id);
    filterService.disableFilterSymmetry(false);
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(snapshot("small-neither").length).toBe(0);
    filterService.resetFilterSymmetry();
    dataService.loadNetzgrafikDto(structuredClone(dto));
    await Promise.resolve();
    await Promise.resolve();
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(snapshot("small-reload").length).toBe(dto.trainrunSections.length);
  },120000);

  it("renders the maintainer graph in all four symmetry settings", async () => {
    await Promise.resolve();
    await Promise.resolve();
    const dto=maintainer as NetzgrafikDto;
    dataService.loadNetzgrafikDto(structuredClone(dto));
    await Promise.resolve();
    await Promise.resolve();
    for(const setting of ["default","symmetric","asymmetric","neither"]) {
      filterService.resetFilterSymmetry();
      if(setting==="symmetric"||setting==="neither")filterService.disableFilterSymmetry(false);
      if(setting==="asymmetric"||setting==="neither")filterService.disableFilterSymmetry(true);
      const samples:number[]=[];
      for(let i=0;i<3;i++){
        const start=performance.now();
        viewport.onViewportChangeUpdateRendering(false);
        await Promise.resolve();
        await Promise.resolve();
        samples.push(performance.now()-start);
      }
      snapshot("maintainer-"+setting);
      console.log("SECTION1421_UI_BENCH "+JSON.stringify({setting,samples}));
    }
    filterService.resetFilterSymmetry();
    const sections=trainrunSectionService.getTrainrunSections();
    const changed=new Set<number>();
    for(const section of sections){
      const id=section.getTrainrunId();
      if(id%5===0 && !changed.has(id)){
        section.setSourceSymmetry(false);
        changed.add(id);
      }
    }
    expect(changed.size).toBeGreaterThan(0);
    filterService.disableFilterSymmetry(false);
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    const symmetric=snapshot("maintainer-mixed-symmetric");
    filterService.enableFilterSymmetry(false);
    filterService.disableFilterSymmetry(true);
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    const asymmetric=snapshot("maintainer-mixed-asymmetric");
    expect(symmetric.length).toBeGreaterThan(0);
    expect(asymmetric.length).toBeGreaterThan(0);
    expect(symmetric.length+asymmetric.length).toBe(sections.length);
    filterService.resetFilterSymmetry();
    const vb=uiInteractionService.getViewboxProperties(EditorView.svgName);
    vb.panZoomLeft=0; vb.panZoomTop=0; vb.panZoomWidth=500; vb.panZoomHeight=500;
    editorView.onViewboxChanged(vb);
    await Promise.resolve();
    await Promise.resolve();
    expect(snapshot("maintainer-cull",false).length).toBeLessThan(sections.length);
    vb.panZoomLeft=400; vb.panZoomTop=200;
    editorView.onViewboxChanged(vb);
    await Promise.resolve();
    await Promise.resolve();
    snapshot("maintainer-pan",false);
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(snapshot("maintainer-full-after-pan").length).toBe(sections.length);
  },120000);
});
