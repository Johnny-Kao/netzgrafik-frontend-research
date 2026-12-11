// R2H batch of independent scoped acceptance probes; real local service graph.
// Each test uses a fresh native fixture. No production source changes or live backend.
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



import {LabelRef, HaltezeitFachCategories} from "../../data-structures/business.data.structures";
import {OrderingAlgorithm} from "../../data-structures/technical.data.structures";
import {EditorToolsViewComponent} from "../../view/editor-tools-view-component/editor-tools-view.component";
import {EditorNodeSearchViewComponent} from "../../view/editor-search-view/editor-node-search-view-component/editor-node-search-view-component";
import {EditorTrainrunSearchViewComponent} from "../../view/editor-search-view/editor-trainrun-search-view-component/editor-trainrun-search-view-component";
import {OriginDestinationService} from "../analytics/origin-destination/components/origin-destination.service";
import {NetzgrafikImportService} from "../data/netzgrafik-import.service";
import {PreviewService} from "../data/preview.service";
import {TimeSliderService} from "../../streckengrafik/services/time-slider.service";
import {DrawingBackgroundMouseListenerService} from "../../streckengrafik/services/util/drawingBackgroundMouseListener.service";
import {UpdateCounterTriggerService} from "../../streckengrafik/services/util/update-counter.service";
import {EditorMode} from "../../view/editor-menu/editor-mode";
import {NgZone} from "@angular/core";
import {of} from "rxjs";

const cases=[["B06","filtered keyboard select all and escape"],["C06","port ordering and topology roundtrip"],["E03","dwell edit and propagation notifications"],["G03","mixed symmetry filter"],["G05","empty and non-stop filter"],["X01","station and trainrun search"],["X02","label and group lifecycle"],["X03","note rich text and layer order"],["X06","traffic side and rendering style"],["X08","travel time creation"],["X10","time slider service"],["X11","OD penalty and CSV"],["X12","filtered trainrun CSV"],["X13","print entry handler"],["X14","preview and autosave lifecycle"],["X22","rejected invalid import"],["L04-svg","SVG export"],["L04-png","PNG export"]];
describe("R2H batch",()=>{
 for(const [id,description] of cases) it(id+" "+description,async()=>{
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


    const clean:(()=>void)[]=[];
    try{
      const input=NetzgrafikUnitTesting.getUnitTestNetzgrafik();
      if(id==="G03"){
        // Make a mixed symmetry fixture at load, not a claim that symmetry editing was tested.
        for(const s of input.trainrunSections){s.sourceSymmetry=true;s.targetSymmetry=true;}
        input.trainrunSections[0].sourceSymmetry=false;
      }
      data.loadNetzgrafikDto(input);controller.init();autosave.reset();await wait(420);
      const read=()=>structuredClone(data.getNetzgrafikDto());
      const json=()=>JSON.stringify(read());
      const sort=(a:number[])=>[...a].sort((x,y)=>x-y);
      const visible=()=>sort(train.getVisibleTrainruns().map(t=>t.getId()));
      const topology=()=>JSON.stringify(read().trainrunSections.map(s=>[s.id,s.trainrunId,s.sourceNodeId,s.targetNodeId,s.sourcePortId,s.targetPortId]).sort((a,b)=>a[0]-b[0]));
      const station=node.getNodes()[0];
      const selected=section.getTrainrunSections()[0];
      const logger=new LogService(new LogPublishersService());
      const od=new OriginDestinationService(node,data,train);
      const importer=new NetzgrafikImportService(data,node,train,section,resource,filter,ui,logger);
      const tools=new EditorToolsViewComponent(data,train,node,filter,ui,base,labels,logger,
        {variant$:of(undefined)} as any,cull,lod,od,importer);
      const keyboard=(code:string,ctrlKey=false)=>document.body.dispatchEvent(new KeyboardEvent("keydown",{code,ctrlKey,bubbles:true,cancelable:true}));
      let details:any={};
      switch(id){
      case "B06":{
        const empty=node.addNodeWithPosition(3200,3200,"R2H-empty","Empty station");
        node.unselectAllNodes();note.unselectAllNotes();
        filter.enableFilterAllEmptyNodes();
        const expected=sort(node.getVisibleNodes().map(n=>n.getId()));
        expect(expected).not.toContain(empty.getId());expect(expected.length).toBeGreaterThan(0);
        const before=json();
        ui.setEditorMode(EditorMode.NetzgrafikEditing);
        view.editorKeyEvents.activateMousekeyDownHandler(EditorMode.NetzgrafikEditing);
        keyboard("KeyA",true);
        expect(sort(node.getSelectedNodes().map(n=>n.getId()))).toEqual(expected);
        expect(sort(note.getSelectedNotes().map(n=>n.getId()))).toEqual(sort(note.getVisibleNotes().map(n=>n.getId())));
        view.editorKeyEvents.activateMousekeyDownHandler(EditorMode.MultiNodeMoving);
        keyboard("Escape");
        expect(node.getSelectedNodes().length).toBe(0);
        expect(note.getSelectedNotes().length).toBe(0);
        expect(json()).toEqual(before);details={visible:expected.length,hidden:empty.getId()};
        break;
      }
      case "C06":{
        const before=topology();
        for(const alg of [OrderingAlgorithm.Alphabetical,OrderingAlgorithm.ClutterAware,OrderingAlgorithm.ClutterAwarePushCrossings]){
          ui.setActiveOrderingAlgorithm(alg);
          expect(data.getNetzgrafikDto().metadata.orderingAlgorithm).toBe(alg);
          expect(topology()).toEqual(before);
          for(const n of node.getNodes())for(const p of n.getPorts())expect(p.getTrainrunSection()).toBeDefined();
        }
        const snapshot=read();data.loadNetzgrafikDto(snapshot);
        expect(ui.getActiveOrderingAlgorithm()).toBe(OrderingAlgorithm.ClutterAwarePushCrossings);
        expect(topology()).toEqual(before);details={algorithms:3};
        break;
      }
      case "E03":{
        const n=selected.getSourceNode(),dwell=structuredClone(n.getTrainrunCategoryHaltezeit());
        const category=HaltezeitFachCategories.A;
        dwell[category]={haltezeit:7,no_halt:!dwell[category].no_halt};
        let nodes=0,sections=0,ops=0;
        const ns=node.nodes.subscribe(()=>nodes++),ss=section.trainrunSections.subscribe(()=>sections++),os=section.operation.subscribe(()=>ops++);
        clean.push(()=>ns.unsubscribe(),()=>ss.unsubscribe(),()=>os.unsubscribe());nodes=0;sections=0;ops=0;
        node.changeHaltezeit(n.getId(),dwell);
        expect(n.getTrainrunCategoryHaltezeit()).toEqual(dwell);
        expect(read().nodes.find(x=>x.id===n.getId())?.trainrunCategoryHaltezeiten).toEqual(dwell);
        expect(nodes).toBeGreaterThan(0);
        const before={nodes,sections,ops};section.propagateTimeAlongTrainrun(selected.getId(),n.getId());
        expect(sections).toBeGreaterThan(before.sections);expect(ops).toBeGreaterThan(before.ops);
        details={dwell:before,propagation:{nodes,sections,ops}};break;
      }
      case "G03":{
        const all=visible(),symmetric=train.getTrainruns().filter(t=>section.getAllTrainrunSectionsForTrainrun(t.getId()).every(s=>s.isSymmetric())).map(t=>t.getId());
        const asymmetric=all.filter(x=>!symmetric.includes(x));
        expect(symmetric.length).toBeGreaterThan(0);expect(asymmetric.length).toBeGreaterThan(0);
        const before=json();filter.disableFilterSymmetry(false);
        expect(visible()).toEqual(sort(symmetric));filter.resetFilterSymmetry();filter.disableFilterSymmetry(true);
        expect(visible()).toEqual(sort(asymmetric));filter.resetFilterSymmetry();expect(visible()).toEqual(all);
        expect(json()).toEqual(before);details={symmetric,asymmetric};break;
      }
      case "G05":{
        const empty=node.addNodeWithPosition(3200,3200,"R2H-empty","Empty station");
        const all=sort(node.getVisibleNodes().map(n=>n.getId())),before=json();
        filter.enableFilterAllEmptyNodes();
        const expected=node.getNodes().filter(n=>n.getPorts().length>0).map(n=>n.getId());
        expect(sort(node.getVisibleNodes().map(n=>n.getId()))).toEqual(sort(expected));
        expect(expected).not.toContain(empty.getId());
        filter.disableFilterAllEmptyNodes();expect(sort(node.getVisibleNodes().map(n=>n.getId()))).toEqual(all);
        const nonStop=node.getNodes().filter(n=>n.isNonStopNode()).map(n=>n.getId());
        filter.enableFilterAllNonStopNodes();expect(sort(node.getVisibleNodes().map(n=>n.getId()))).toEqual(all.filter(x=>!nonStop.includes(x)));
        filter.disableFilterAllNonStopNodes();expect(sort(node.getVisibleNodes().map(n=>n.getId()))).toEqual(all);
        expect(json()).toEqual(before);details={empty:empty.getId(),nonStop};break;
      }
      case "X01":{
        const ns=new EditorNodeSearchViewComponent(ui,node,filter);
        const ts=new EditorTrainrunSearchViewComponent(train,section,ui,filter,node);
        clean.push(()=>ns.ngOnDestroy(),()=>ts.ngOnDestroy());ns.ngOnInit();ts.ngOnInit();await wait(30);
        const before=json(),tr=train.getVisibleTrainruns()[0];
        ns.searchControl.setValue("NO_SUCH_STATION_R2H");ns.onSearch();expect(ns.searchResults).toEqual([]);
        ns.searchControl.setValue(station.getBetriebspunktName());ns.onSearch();expect(ns.searchResults.map(x=>x.getId())).toContain(station.getId());
        const focus=spyOn(ui,"gotoNode").and.callThrough();ns.onSearchResultClick(station);expect(focus).toHaveBeenCalled();
        ts.searchControl.setValue("NO_SUCH_TRAIN_R2H");ts.onSearch();expect(ts.searchResults).toEqual([]);
        ts.searchControl.setValue(tr);ts.onSearch();expect(train.getSelectedTrainrun()?.getId()).toBe(tr.getId());
        filter.disableFilterTrainrunCategory(tr.getTrainrunCategory());await wait(30);
        expect(ts.allSearchableTrainruns.map(x=>x.getId())).not.toContain(tr.getId());
        expect(json()).toEqual(before);details={station:station.getId(),trainrun:tr.getId()};break;
      }
      case "X02":{
        const old=station.getLabelIds().map(id=>labels.getLabelFromId(id).getLabel());
        node.changeLabels(station.getId(),[...old,"R2H label"]);
        const label=labels.getLabelFromLabelAndLabelRef("R2H label",LabelRef.Node);
        expect(label).toBeDefined();const labelId=label.getId();
        const group=groups.createLabelGroup(LabelRef.Node);group.setName("R2H group");label.setLabelGroupId(group.getId());groups.labelGroupUpdated();
        labels.updateLabel(labelId,"R2H renamed");
        expect(station.getLabelIds()).toContain(labelId);expect(labels.getLabelFromId(labelId).getLabel()).toBe("R2H renamed");
        groups.deleteLabelGroup(group.getId());expect(groups.getLabelGroup(group.getId())).toBeUndefined();
        expect(labels.getLabelFromId(labelId).getLabelGroupId()).toBe(groups.getDefaultLabelGroup(LabelRef.Node).getId());
        node.changeLabels(station.getId(),old);expect(station.getLabelIds()).not.toContain(labelId);expect(labels.getLabelFromId(labelId)).toBeUndefined();
        const dto=read(),ids=new Set(dto.labels.map(x=>x.id)),grp=new Set(dto.labelGroups.map(x=>x.id));
        expect([...dto.nodes,...dto.trainruns,...dto.freeFloatingTexts].every(x=>x.labelIds.every(id=>ids.has(id)))).toBeTrue();
        expect(dto.labels.every(x=>grp.has(x.labelGroupId))).toBeTrue();details={labelId,groupId:group.getId()};break;
      }
      case "X03":{
        const a=note.addNote(new Vec2D(256,256),"R2H A","<p>alpha</p>"),b=note.addNote(new Vec2D(256,256),"R2H B","<p>beta</p>");
        const html="<p><strong>updated</strong></p>";
        note.editNote(a.getId(),"R2H A revised",html,128,256);note.moveNoteToFront(a.getId());
        expect(note.getNotes().at(-1)?.getId()).toBe(a.getId());expect(note.getNoteLayerIndex(a.getId())).toBeGreaterThan(note.getNoteLayerIndex(b.getId()));
        const dto=read(),n=dto.freeFloatingTexts.find(n=>n.id===a.getId());
        expect(note.getNoteFromId(a.getId()).getText()).toBe(html);expect(note.getNoteFromId(a.getId()).getTitle()).toBe("R2H A revised");expect(n).toBeDefined();
        data.loadNetzgrafikDto(dto);expect(note.getNotes().at(-1)?.getId()).toBe(a.getId());expect(note.getNoteFromId(a.getId()).getText()).toBe(html);
        details={a:a.getId(),b:b.getId()};break;
      }
      case "X06":{
        const before=topology(),events:any[]=[];const sub=ui.operation.subscribe(v=>events.push(v));clean.push(()=>sub.unsubscribe());
        const side=data.getTrafficSide()==="leftHand"?"rightHand":"leftHand";
        ui.setActiveTrafficSideType(side);ui.setActiveSectionRenderingStyleType("orthogonal");
        expect(read().metadata.trafficSide).toBe(side);expect(read().metadata.sectionRenderingStyle).toBe("orthogonal");expect(topology()).toEqual(before);
        expect(events.length).toBe(2);const dto=read();data.loadNetzgrafikDto(dto);
        expect(data.getTrafficSide()).toBe(side);expect(data.getSectionRenderingStyle()).toBe("orthogonal");expect(topology()).toEqual(before);details={side,operations:events.length};break;
      }
      case "X08":{
        const a=node.addNodeWithPosition(3200,3200,"R2H A","A"),b=node.addNodeWithPosition(3500,3200,"R2H B","B");
        train.unselectAllTrainruns();const first=section.createTrainrunSection(a.getId(),b.getId(),true);
        expect(first.getTravelTime()).toBe(1);const old=selected.getTravelTime();
        const same=section.retrieveTravelTime(selected.getSourceNodeId(),selected.getTargetNodeId(),selected.getTrainrun());
        expect(same).toBeGreaterThanOrEqual(old);
        const count=section.getTrainrunSections().length;train.unselectAllTrainruns();
        const fixed=section.createTrainrunSection(a.getId(),b.getId(),false);
        expect(section.getTrainrunSections().length).toBe(count+1);expect(fixed.getTravelTime()).toBeGreaterThan(0);details={fallback:first.getTravelTime(),fixed:fixed.getTravelTime(),existing:same};break;
      }
      case "X10":{
        const mouse=new DrawingBackgroundMouseListenerService(),counter=new UpdateCounterTriggerService(),zone=new NgZone({enableLongStackTrace:false});
        const slider=new TimeSliderService(mouse,counter,zone);clean.push(()=>slider.ngOnDestroy());
        const before=json(),initial=[slider.getYZoom(),slider.getYMove()],events:any[]=[];
        const sub=slider.getSliderChangeObservable().subscribe(v=>events.push(v));clean.push(()=>sub.unsubscribe());
        slider.yMoveChange(initial[1]+120);expect(slider.getYMove()).toBe(initial[1]+120);
        slider.changeZoom(initial[0]*2);expect(slider.getYZoom()).toBe(initial[0]*2);
        const trigger=spyOn(counter,"sendUpdateTrigger").and.callThrough();slider.handleWheelZoom(100,100000,1);await wait(550);
        expect(slider.getYZoom()).toBe(0.3);expect(trigger).toHaveBeenCalled();slider.reset();expect([slider.getYZoom(),slider.getYMove()]).toEqual(initial);
        expect(events.length).toBeGreaterThan(3);expect(json()).toEqual(before);details={events:events.length};break;
      }
      case "X11":{
        const a=selected.getSourceNode().getId(),b=selected.getTargetNode().getId();
        node.unselectAllNodes();node.selectNode(a,false);node.selectNode(b,false);
        const original=structuredClone(data.getAnalyticsSettings());
        const result:any[]=[];
        for(const penalty of [0,15,30]){
          data.setAnalyticsSettings({originDestinationSettings:{connectionPenalty:penalty}});
          const rows=od.originDestinationData();expect(rows.length).toBe(2);
          const csv=(tools as any).convertToOriginDestinationCSV() as string;
          const expected=rows.map(r=>[r.origin,r.destination,...(r.found?[String(r.travelTime),String(r.transfers),String(r.totalCost)]:["","",""])].join(";"));
          expect(csv.split("\n").slice(1)).toEqual(expected);
          for(const r of rows.filter(x=>x.found))expect(r.totalCost).toBeCloseTo(r.travelTime+r.transfers*penalty,6);
          result.push({penalty,rows:rows.length,found:rows.filter(x=>x.found).length});
        }
        data.setAnalyticsSettings(original);details={result};break;
      }
      case "X12":{
        const before=json();
        const exportRows=()=>((tools as any).convertToZuglaufCSV() as string).split("\n").slice(1).map(line=>line.split(";"));
        const check=()=>{const rows=exportRows(),expected=train.getVisibleTrainruns();expect(rows.length).toBe(expected.length);
          expect(rows.map(r=>r[1]).sort()).toEqual(expected.map(t=>t.getTitle().trim()).sort());
          expect(rows.every(r=>r.length===16&&r[2]&&r[3])).toBeTrue();return rows.length;};
        const all=check();filter.disableFilterTrainrunCategory(train.getVisibleTrainruns()[0].getTrainrunCategory());const subset=check();expect(subset).toBeLessThan(all);
        expect(json()).toEqual(before);details={all,subset};break;
      }
      case "X13":{
        const before=json(),close=spyOn(ui,"closeFilter").and.callThrough(),print=spyOn(ui,"print").and.stub();
        tools.onPrintContainer();expect(close).toHaveBeenCalledTimes(1);expect(print).not.toHaveBeenCalled();
        await wait(1600);expect(print).toHaveBeenCalledTimes(1);expect(json()).toEqual(before);
        details={closeCalls:close.calls.count(),printCalls:print.calls.count(),boundary:"print handler stub"};break;
      }
      case "X14":{
        const latest=read(),old=structuredClone(latest);old.freeFloatingTexts[0].title="R2H historical";
        const version={id:2};
        const backend={getVersionModel:jasmine.createSpy("getVersionModel").and.callFake(()=>of(structuredClone(old)))};
        const versionControl={variant:{latestVersion:version},loadModel:jasmine.createSpy("loadModel").and.callFake(()=>{data.loadNetzgrafikDto(structuredClone(latest));autosave.reset();})};
        const preview=new PreviewService(data,autosave,backend as any,versionControl as any);clean.push(()=>preview.ngOnDestroy());
        const disabled=spyOn(autosave,"disable").and.callThrough();const states:boolean[]=[];
        const sub=autosave.modified$.subscribe(v=>states.push(v));clean.push(()=>sub.unsubscribe());
        preview.enablePreview(1);expect(disabled).toHaveBeenCalledTimes(1);expect(backend.getVersionModel).toHaveBeenCalledWith(1);
        expect(note.getNotes()[0].getTitle()).toBe("R2H historical");
        note.addNote(new Vec2D(320,320),"preview edit","");await wait(420);expect(states.at(-1)).toBeFalse();
        preview.disablePreview();expect(versionControl.loadModel).toHaveBeenCalledWith(version);expect(note.getNotes().length).toBe(latest.freeFloatingTexts.length);expect(note.getNotes()[0].getTitle()).not.toBe("R2H historical");
        details={disabled:disabled.calls.count(),reload:versionControl.loadModel.calls.count(),boundary:"local backend/version control stubs"};break;
      }
      case "X22":{
        const before=json(),events:any[]=[];const subs=[node.operation,train.operation,section.operation,note.operation].map(s=>s.subscribe(v=>events.push(v)));clean.push(...subs.map(s=>()=>s.unsubscribe()));
        expect(importer.importNetzgrafikJson("{")).toBeFalse();expect(importer.importNetzgrafikJson('{"nodes":[]}')).toBeFalse();
        expect(json()).toEqual(before);expect(events.length).toBe(0);details={rejected:2,events:events.length};break;
      }
      case "L04-svg":
      case "L04-png":{
        filter.disableFilterTrainrunCategory(train.getVisibleTrainruns()[0].getTrainrunCategory());
        view.svgMouseController.zoomIn(new Vec2D(.5,.5));ui.zoomFactorChanged(19);
        const before=json(),previous=lod.getLevelOfDetail(),blobs:Blob[]=[];
        const original=URL.createObjectURL.bind(URL);
        spyOn(URL,"createObjectURL").and.callFake((obj:Blob|MediaSource)=>{if(obj instanceof Blob)blobs.push(obj);return original(obj);});
        const click=spyOn(HTMLAnchorElement.prototype,"click").and.stub();
        if(id==="L04-svg")tools.onExportContainerAsSVG();else await tools.onExportContainerAsPNG();
        expect(click).toHaveBeenCalledTimes(1);expect(lod.getLevelOfDetail()).toBe(previous);expect(json()).toEqual(before);
        const exported=blobs.find(b=>id==="L04-svg"?b.type.startsWith("image/svg+xml"):b.type==="image/png");
        expect(exported).toBeDefined();expect(exported?.size??0).toBeGreaterThan(0);
        if(exported&&id==="L04-svg"){const parsed=new DOMParser().parseFromString(await exported.text(),"image/svg+xml");expect(parsed.querySelector("parsererror")).toBeNull();expect(parsed.documentElement.getAttribute("viewBox")).toBeTruthy();expect(parsed.querySelectorAll("text").length).toBeGreaterThan(0);}
        if(exported&&id==="L04-png"){const signature=Array.from(new Uint8Array(await exported.slice(0,8).arrayBuffer()));expect(signature).toEqual([137,80,78,71,13,10,26,10]);}
        details={size:exported?.size,format:id,lodRestored:lod.getLevelOfDetail()===previous};break;
      }
      }
      console.log("R2H_BATCH "+JSON.stringify({id,description,details}));
    } finally {
      for(const fn of clean.reverse())fn();
      controller.ngOnDestroy();autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();
      ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },30000);
});
