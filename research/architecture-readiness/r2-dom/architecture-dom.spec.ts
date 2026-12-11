// Research-only mounted SVG/editor-controller probe at the same pinned upstream revision.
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

describe("R2 mounted SVG characterization", () => {
  it("measures real layer displays, post-display and SVG mutations", async () => {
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
      undefined, data, undo, copy, cull, lod, undefined, position, layout);
    const view = controller.editorView;
    const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
    const observer = new MutationObserver(() => {});
    try {
      data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
      controller.init();
      autosave.reset();
      await wait(400);
      expect(svg.querySelectorAll("*").length).toBeGreaterThan(0);
      const spies = {
        nodes: spyOn(view.nodesView, "displayNodes").and.callThrough(),
        transitions: spyOn(view.transitionsView, "displayTransitions").and.callThrough(),
        connections: spyOn(view.connectionsView, "displayConnections").and.callThrough(),
        notes: spyOn(view.notesView, "displayNotes").and.callThrough(),
        sections: spyOn(view.trainrunSectionsView, "displayTrainrunSection").and.callThrough(),
        post: spyOn(view, "postDisplayRendering").and.callThrough(),
        layoutContext: spyOn(StreckengrafikDrawingContext, "updateDrawingContainerData").and.callThrough(),
        pk: spyOn<any>(pk, "getPerlenketteTrainrun").and.callThrough(),
        dto: spyOn(data, "getNetzgrafikDto").and.callThrough(),
        cull: spyOn(cull, "onViewportChangeUpdateRendering").and.callThrough(),
      };
      observer.observe(svg, {subtree:true,childList:true,attributes:true,characterData:true});
      const measure = async (name: string, action: () => void) => {
        const before = JSON.stringify(data.getNetzgrafikDto());
        const elementsBefore = svg.querySelectorAll("*").length;
        for (const spy of Object.values(spies)) spy.calls.reset();
        observer.takeRecords();
        const start = performance.now();
        action();
        const syncMs = performance.now() - start;
        const mutations = observer.takeRecords();
        const changes = {attributes:0,childList:0,characterData:0,added:0,removed:0};
        for (const m of mutations) {
          changes[m.type]++;
          changes.added += m.addedNodes.length;
          changes.removed += m.removedNodes.length;
        }
        await wait(380);
        const calls = Object.fromEntries(Object.entries(spies).map(([k,s])=>[k,s.calls.count()]));
        const result = {name, calls, changes, elementsBefore, elementsAfter:svg.querySelectorAll("*").length,
          syncMs, dtoUnchanged:before===JSON.stringify(data.getNetzgrafikDto())};
        console.log("R2_DOM " + JSON.stringify(result));
        return result;
      };
      const target=section.getTrainrunSections()[0];
      train.unselectAllTrainruns();
      await wait(380);
      const direct=await measure("viewport_unselected",()=>cull.onViewportChangeUpdateRendering(true));
      expect(direct.calls.nodes).toBe(2);
      expect(direct.calls.post).toBe(6);
      expect(direct.dtoUnchanged).toBeTrue();
      await measure("selection",()=>view.setTrainrunSectionAsSelected(target));
      const selected=await measure("viewport_selected",()=>cull.onViewportChangeUpdateRendering(true));
      expect(selected.calls.pk).toBe(5);
      expect(selected.dtoUnchanged).toBeTrue();
      const zoom=await measure("actual_zoom_in",()=>view.svgMouseController.zoomIn(new Vec2D(.5,.5)));
      expect(zoom.dtoUnchanged).toBeTrue();
      await measure("actual_recenter",()=>view.svgMouseController.moveNetzgrafikEditorViewFocalPoint(new Vec2D(500,100)));
      await measure("direction_arrow_toggle",()=>{
        if(filter.isFilterDirectionArrowsEnabled())filter.disableFilterDirectionArrows();
        else filter.enableFilterDirectionArrows();
      });
      await measure("section_stop_count_edit",()=>section.updateTrainrunSectionNumberOfStops(target,(target.getNumberOfStops()||0)+1));
    } finally {
      observer.disconnect();
      controller.ngOnDestroy();
      autosave.ngOnDestroy();
      undo.ngOnDestroy();
      cull.ngOnDestroy();
      lod.ngOnDestroy();
      ui.ngOnDestroy();
      pk.ngOnDestroy();
      section.ngOnDestroy();
      data.ngOnDestroy();
      root.remove();
    }
  }, 20000);
});
