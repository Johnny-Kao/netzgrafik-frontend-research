import {Sg1LoadTrainrunItemService} from "../../../streckengrafik/services/sg-1-load-trainrun-item.service";
import {IsTrainrunSelectedService} from "../../../services/data/is-trainrun-section.service";
import {EditorMode} from "../../editor-menu/editor-mode";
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

describe("Section-store real call frequency", () => {
  let layout: AutoLayoutService;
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

    const autoLayoutService = layout = new AutoLayoutService(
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

  it("counts native grouped queries during representative operations", async () => {
    const dto=maintainer as NetzgrafikDto;
    const store=trainrunSectionService;
    let calls=0;
    const original=store.getAllTrainrunSectionsForTrainrun.bind(store);
    spyOn(store,"getAllTrainrunSectionsForTrainrun").and.callFake(id=>{
      calls++;
      return original(id);
    });
    const snapshot = (name: string) => {
      const selected = trainrunService.getSelectedTrainrun();
      const connected = selected === null ? [] : trainrunService.getConnectedTrainrunIdsFirstOrder(selected.getId());
      const byId = new Map(store.getTrainrunSections().map(section => [section.getId(), section]));
      const records = Array.from(svg.querySelectorAll(StaticDomTags.EDGE_ROOT_CONTAINER_DOM_REF)).map(element => {
        const id = Number(element.getAttribute("id"));
        const section = byId.get(id)!;
        const data = (element as Element & {__data__: TrainrunSectionViewObject}).__data__;
        const expected = new TrainrunSectionViewObject(editorView, section).key;
        expect(data.key).withContext(name + ":" + id).toEqual(expected);
        const muted = selected !== null && section.getTrainrunId() !== selected.getId() && !connected.includes(section.getTrainrunId());
        expect(element.classList.contains(StaticDomTags.TAG_MUTED)).withContext(name + ":" + id).toBe(muted);
        return [id, data.key, element.getAttribute("class")];
      }).sort((a,b)=>Number(a[0])-Number(b[0]));
      const raw=JSON.stringify(records);
      let h=2166136261;
      for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);
      console.log("SECTION1421_SELECTED "+JSON.stringify({name,edges:records.length,digest:(h>>>0).toString(16)}));
    };
    const measure=async(name:string,fn:()=>unknown,repeats=5)=>{
      const counts:number[]=[]; const ms:number[]=[];
      for(let i=0;i<repeats;i++){
        calls=0;
        const start=performance.now();
        fn();
        await Promise.resolve();
        await Promise.resolve();
        ms.push(performance.now()-start);
        counts.push(calls);
      }
      console.log("SECTION1421_CALLS "+JSON.stringify({name,counts,ms}));

    };
    await measure("load",()=>dataService.loadNetzgrafikDto(structuredClone(dto)),3);
    filterService.resetFilterSymmetry();
    expect(store.getTrainrunSections().length).toBe(408);
    expect(trainrunService.getTrainruns().length).toBe(46);
    trainrunService.unselectAllTrainruns(false);
    await measure("full-svg-unselected",()=>viewport.onViewportChangeUpdateRendering(false));
    const selected=trainrunService.getTrainruns().find(t=>original(t.getId()).length>2)!;
    trainrunService.setTrainrunAsSelected(selected.getId());
    await measure("full-svg-selected",()=>viewport.onViewportChangeUpdateRendering(false));
    snapshot("selected-default");
    
    filterService.disableFilterSymmetry(false);
    await measure("full-svg-selected-symmetric",()=>viewport.onViewportChangeUpdateRendering(false));
    snapshot("selected-symmetric");
    filterService.resetFilterSymmetry();
    const next = trainrunService.getTrainruns().find(t=>t.getId()!==selected.getId())!;
    trainrunService.setTrainrunAsSelected(next.getId());
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    snapshot("changed-selection");
    trainrunService.unselectAllTrainruns();
    viewport.onViewportChangeUpdateRendering(false);
    await Promise.resolve();
    await Promise.resolve();
    snapshot("unselected");
    trainrunService.setTrainrunAsSelected(selected.getId());
    await measure("all-train-paths",()=>trainrunService.getTrainruns().map(t=>trainrunService.getOrderedNodeEntriesForTrainrun(t)));
    await measure("all-train-directions",()=>trainrunService.getTrainruns().map(t=>trainrunService.isTrainrunTargetRightOrBottom(t)));
    await measure("selected-neighbours",()=>trainrunService.getConnectedTrainrunIdsFirstOrder(selected.getId()));
    const target=original(selected.getId())[0];
    await measure("time-edit",()=>store.updateTrainrunSectionTime(target.getId(),target.getSourceArrival(),target.getSourceDeparture(),target.getTargetArrival(),target.getTargetDeparture(),target.getTravelTime(),target.getBackwardTravelTime()));
    await measure("local-layout",()=>layout.optimizeLayout(false),3);
    trainrunService.unselectAllTrainruns(false);
    await measure("global-layout",()=>layout.optimizeLayout(false),3);
    // Reload to reset geometry after layout runs.
    dataService.loadNetzgrafikDto(structuredClone(dto));
    const train=trainrunService.getTrainruns().find(t=>original(t.getId()).length>2)!;
    trainrunService.setTrainrunAsSelected(train.getId());
    const selectedService=new IsTrainrunSelectedService(trainrunService);
    const sg=new Sg1LoadTrainrunItemService(nodeService,trainrunService,store,filterService,selectedService,uiInteractionService);
    const pearl=new LoadPerlenketteService(trainrunService,store,nodeService,filterService);
    try {
      await measure("selected-pearl-render",()=>pearl.render());
      let emitted=0;
      const subscription=sg.getTrainrunItems().subscribe(items=>{if(items)emitted=items.length;});
      selectedService.setTrainrunIdSelectedByClick(train.getId());
      uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
      expect(emitted).toBeGreaterThan(0);
      await measure("timetable-update-default",()=>store.trainrunSectionsUpdated());
      filterService.disableFilterSymmetry(false);
      await measure("timetable-update-symmetric",()=>store.trainrunSectionsUpdated());
      filterService.resetFilterSymmetry();
      subscription.unsubscribe();
    } finally {
      sg.ngOnDestroy();pearl.ngOnDestroy();selectedService.ngOnDestroy();
      uiInteractionService.setEditorMode(EditorMode.NetzgrafikEditing);
    }
  },120000);
});
