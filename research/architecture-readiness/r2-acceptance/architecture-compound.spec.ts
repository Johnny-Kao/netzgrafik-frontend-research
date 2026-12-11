// R2H characterization only. Real service graph and mounted main SVG, pinned upstream.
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


describe("R2H compound acceptance probes",()=>{
 for(const scenario of ["filter_override_and_saved_state","lod_thresholds","compound_undo"]) it(scenario,async()=>{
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

    try{
      data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
      controller.init();autosave.reset();await wait(420);
      const visible=()=>train.getVisibleTrainruns().map(t=>t.getId()).sort((a,b)=>a-b);
      const read=()=>structuredClone(data.getNetzgrafikDto());
      if(scenario==="filter_override_and_saved_state"){
        const all=visible();
        expect(all.length).toBeGreaterThan(0);
        const category=train.getVisibleTrainruns()[0].getTrainrunCategory();
        const excluded=train.getTrainruns().filter(t=>t.getTrainrunCategory().id===category.id).map(t=>t.getId());
        filter.disableFilterTrainrunCategory(category);
        const filtered=visible();
        expect(filtered).toEqual(all.filter(id=>!excluded.includes(id)));
        expect(filtered.length).toBeLessThan(all.length);
        const saved=filter.saveAsNewFilterSetting();
        const savedId=saved.getId();
        const persisted=JSON.stringify(filter.getDtos());
        filter.toggleTemporaryDisableFilteringOfItemsInView();
        expect(filter.isTemporaryDisableFilteringOfItemsInViewEnabled()).toBeTrue();
        expect(visible()).toEqual(all);
        expect(JSON.stringify(filter.getDtos())).toEqual(persisted);
        filter.toggleTemporaryDisableFilteringOfItemsInView();
        expect(visible()).toEqual(filtered);
        expect(JSON.stringify(filter.getDtos())).toEqual(persisted);
        filter.resetFiltering();
        expect(visible()).toEqual(all);
        filter.activateFilterSetting(savedId);
        expect(visible()).toEqual(filtered);
        const snapshot=read();
        data.loadNetzgrafikDto(snapshot);
        filter.activateFilterSetting(savedId);
        expect(visible()).toEqual(filtered);
        expect(JSON.stringify(filter.getDtos())).toEqual(persisted);
        console.log("R2H_PROBE "+JSON.stringify({scenario,all,filtered,savedId,checks:["temporary override","restore","saved scope","reload"]}));
      } else if(scenario==="lod_thresholds"){
        const before=JSON.stringify(read());
        const cases:[number,LevelOfDetail][]=[
          [100,LevelOfDetail.FULL],[50,LevelOfDetail.FULL],[49,LevelOfDetail.LEVEL3],
          [40,LevelOfDetail.LEVEL3],[39,LevelOfDetail.LEVEL2],[30,LevelOfDetail.LEVEL2],
          [29,LevelOfDetail.LEVEL1],[20,LevelOfDetail.LEVEL1],[19,LevelOfDetail.LEVEL0],[1,LevelOfDetail.LEVEL0]
        ];
        for(const [zoom,expected] of cases){
          ui.zoomFactorChanged(zoom);
          expect(lod.getLevelOfDetail()).withContext("zoom="+zoom).toBe(expected);
          lod.disableLevelOfDetailRendering();
          expect(lod.getLevelOfDetail()).toBe(LevelOfDetail.FULL);
          lod.enableLevelOfDetailRendering();
          expect(lod.getLevelOfDetail()).toBe(expected);
        }
        expect(JSON.stringify(read())).toEqual(before);
        console.log("R2H_PROBE "+JSON.stringify({scenario,thresholds:cases.length,forcedFull:cases.length,dtoUnchanged:true}));
      }else{
        const target=section.getTrainrunSections()[0];
        const id=target.getId(),trainId=target.getTrainrunId();
        const original=target.getNumberOfStops();
        train.setTrainrunAsSelected(trainId);
        const category=target.getTrainrun().getTrainrunCategory();
        // Keep active filter selected but unsaved. Undo should restore that context.
        const other=train.getTrainruns().find(t=>t.getTrainrunCategory().id!==category.id);
        if(other)filter.disableFilterTrainrunCategory(other.getTrainrunCategory());
        const scope=visible();
        await wait(420);
        undo.reset(9876);
        const before=read();
        const newNote=note.addNote(new Vec2D(200,300),"R2H note","Compound edit");
        const noteId=newNote.getId();
        await wait(420);
        const afterNote=read();
        expect(afterNote.freeFloatingTexts.some(n=>n.id===noteId)).toBeTrue();
        expect(afterNote.freeFloatingTexts.length).toBe(before.freeFloatingTexts.length+1);
        section.updateTrainrunSectionNumberOfStops(target,(original||0)+2);
        await wait(420);
        expect(section.getTrainrunSectionFromId(id).getNumberOfStops()).toBe((original||0)+2);
        undo.undo();
        await wait(420);
        expect(section.getTrainrunSectionFromId(id).getNumberOfStops()).toBe(original);
        expect(note.getNoteFromId(noteId)).toBeDefined();
        expect(train.getSelectedTrainrun()?.getId()).toBe(trainId);
        expect(visible()).toEqual(scope);
        undo.undo();
        await wait(420);
        expect(note.getNoteFromId(noteId)).toBeUndefined();
        expect(section.getTrainrunSectionFromId(id).getNumberOfStops()).toBe(original);
        expect(train.getSelectedTrainrun()?.getId()).toBe(trainId);
        expect(visible()).toEqual(scope);
        const after=read();
        // Record full DTO comparison separately; domain-field assertions above are the scoped oracle.
        console.log("R2H_PROBE "+JSON.stringify({scenario,scope,trainId,noteId,originalStops:original,
          noteCountRestored:after.freeFloatingTexts.length===before.freeFloatingTexts.length,
          dtoEqual:JSON.stringify(after)===JSON.stringify(before)}));
        expect(after.freeFloatingTexts.length).toBe(before.freeFloatingTexts.length);
      }
    }finally{
      controller.ngOnDestroy();
      autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();
      ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },30000);
});
