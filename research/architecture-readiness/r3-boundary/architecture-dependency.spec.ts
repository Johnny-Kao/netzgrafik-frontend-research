// R3: targeted dependency falsification; characterize actual AS-IS, not proposed fixes.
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



import {StaticDomTags as T} from "../../view/editor-main-view/data-views/static.dom.tags";
import {D3Utils} from "../../view/editor-main-view/data-views/d3.utils";
import {ConnectionsView} from "../../view/editor-main-view/data-views/connections.view";
import {PreviewLineMode} from "../../view/editor-main-view/data-views/trainrunsection.previewline.view";
import {EditorMode} from "../../view/editor-menu/editor-mode";
import {TrainrunDialogType} from "../../view/dialogs/trainrun-and-section-dialog/trainrun-and-section-dialog.component";
import {VersionControlService} from "../data/version-control.service";
import {VariantDto,VersionDto} from "../../api/generated";
import {IsTrainrunSelectedService} from "../data/is-trainrun-section.service";
import {Sg1LoadTrainrunItemService} from "../../streckengrafik/services/sg-1-load-trainrun-item.service";
import {HttpErrorResponse} from "@angular/common/http";
import {of,throwError} from "rxjs";


import {OriginDestinationService} from "../analytics/origin-destination/components/origin-destination.service";
describe("R3 dependency boundaries",()=>{
 for(const id of ["filter_override_cosmetic","connection_vs_passenger_graph","geometry_vs_OD","metadata_dirty_signal","frequency_emission_boundary"]) it(id,async()=>{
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
    // Real standalone version service; no variant selected, no backend requests.
    const standaloneVersions = new VersionControlService(null, null, data, autosave, undo, new LogService(new LogPublishersService()));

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
      undefined, data, undo, copy, cull, lod, standaloneVersions, position, layout);
    const view = controller.editorView;
    const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));



    const clean:(()=>void)[]=[];
    try{
      data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
      controller.init();autosave.reset();await wait(420);
      const od=new OriginDestinationService(node,data,train);
      const read=()=>structuredClone(data.getNetzgrafikDto());
      const json=()=>JSON.stringify(read());
      const sort=(a:number[])=>[...a].sort((x,y)=>x-y);
      const visible=()=>sort(train.getVisibleTrainruns().map(t=>t.getId()));
      const odRows=()=>od.originDestinationData().map(r=>({originId:r.originId,destinationId:r.destinationId,found:r.found,travelTime:r.travelTime,transfers:r.transfers,totalCost:r.totalCost})).sort((a,b)=>a.originId-b.originId||a.destinationId-b.destinationId);
      const schedule=()=>read().trainrunSections.map(s=>({id:s.id,trainrunId:s.trainrunId,source:s.sourceNodeId,target:s.targetNodeId,sourceArrival:s.sourceArrival,sourceDeparture:s.sourceDeparture,targetArrival:s.targetArrival,targetDeparture:s.targetDeparture,travelTime:s.travelTime,backwardTravelTime:s.backwardTravelTime})).sort((a,b)=>a.id-b.id);
      const topo=()=>read().trainrunSections.map(s=>[s.id,s.trainrunId,s.sourceNodeId,s.targetNodeId,s.sourcePortId,s.targetPortId]).sort((a,b)=>a[0]-b[0]);
      let details:any={};
      if(id==="filter_override_cosmetic"){
        node.unselectAllNodes();
        const before=json(),all=visible();
        filter.disableFilterTrainrunCategory(train.getVisibleTrainruns()[0].getTrainrunCategory());
        const scoped=visible(),scopedOD=odRows();expect(scoped.length).toBeLessThan(all.length);
        filter.toggleTemporaryDisableFilteringOfItemsInView();
        expect(visible()).toEqual(all);const overrideOD=odRows();
        const events:any[]=[];const sub=filter.operation.subscribe(v=>events.push(v));clean.push(()=>sub.unsubscribe());
        if(filter.isFilterDirectionArrowsEnabled())filter.disableFilterDirectionArrows();else filter.enableFilterDirectionArrows();
        expect(filter.isTemporaryDisableFilteringOfItemsInViewEnabled()).toBeFalse();
        expect(visible()).toEqual(scoped);expect(odRows()).toEqual(scopedOD);expect(events.length).toBe(1);
        expect(json()).toEqual(before);
        details={all,scoped,overrideRows:overrideOD.length,scopedRows:scopedOD.length,odChanged:JSON.stringify(overrideOD)!==JSON.stringify(scopedOD),operationCount:events.length,dtoUnchanged:true};
      }else if(id==="connection_vs_passenger_graph"){
        node.unselectAllNodes();
        const station=node.getNodeFromId(2),connection=station.getConnectionFromId(2);
        expect(connection).toBeDefined();const count=station.getConnections().length;
        const before=odRows(),times=schedule(),graph=topo(),dto=json();
        expect(before.some(r=>r.found)).toBeTrue();
        node.removeConnectionFromNode(station.getId(),connection.getId());
        expect(station.getConnections().length).toBe(count-1);expect(json()).not.toEqual(dto);
        const after=odRows(),sameTimes=JSON.stringify(schedule())===JSON.stringify(times),sameTopology=JSON.stringify(topo())===JSON.stringify(graph);
        expect(sameTopology).toBeTrue();expect(after.length).toBe(before.length);
        details={connectionRemoved:true,rows:after.length,odEqual:JSON.stringify(after)===JSON.stringify(before),timesEqual:sameTimes,topologyEqual:sameTopology};
      }else if(id==="geometry_vs_OD"){
        node.unselectAllNodes();
        const station=node.getNodeFromId(2),before=odRows(),times=schedule(),graph=topo();
        const oldX=station.getPositionX(),oldY=station.getPositionY();
        const others=node.getNodes().filter(n=>n!==station),maxX=Math.max(...others.map(n=>n.getPositionX()));
        node.changeNodePosition(station.getId(),maxX+640,oldY+320,true);
        expect(station.getPositionX()).not.toBe(oldX);
        expect(topo()).toEqual(graph);const after=odRows();
        expect(after.length).toBe(before.length);
        details={moved:true,before:[oldX,oldY],after:[station.getPositionX(),station.getPositionY()],rows:after.length,
          odEqual:JSON.stringify(before)===JSON.stringify(after),timesEqual:JSON.stringify(times)===JSON.stringify(schedule())};
      }else if(id==="metadata_dirty_signal"){
        autosave.reset();await wait(420);
        const modified:boolean[]=[],events:number[]=[];
        const sub=autosave.modified$.subscribe(v=>modified.push(v)),cs=data.getNetzgrafikChangesObservable(10).subscribe(()=>events.push(1));
        clean.push(()=>sub.unsubscribe(),()=>cs.unsubscribe());
        const before=json(),old=data.getAnalyticsSettings().originDestinationSettings.connectionPenalty;
        data.setAnalyticsSettings({originDestinationSettings:{connectionPenalty:old+17}});
        expect(data.getAnalyticsSettings().originDestinationSettings.connectionPenalty).toBe(old+17);
        expect(json()).not.toEqual(before);
        await wait(420);
        const metadataOnly={changes:events.length,dirty:modified.at(-1)};
        node.nodesUpdated();await wait(420);
        const afterExplicitNotify={changes:events.length,dirty:modified.at(-1)};
        expect(afterExplicitNotify.changes).toBeGreaterThan(metadataOnly.changes);
        expect(afterExplicitNotify.dirty).toBeTrue();
        details={metadataOnly,afterExplicitNotify,scope:"direct DataService setter, not UI penalty handler"};
      }else{
        const tr=train.getTrainruns().find(t=>section.getAllTrainrunSectionsForTrainrun(t.getId()).length>1)!;
        expect(tr).toBeDefined();const tid=tr.getId();
        const old=tr.getTrainrunFrequency().id,frequency=data.getTrainrunFrequencies().find(f=>f.id!==old&&f.frequency>0)!;
        expect(frequency).toBeDefined();
        const states:any[]=[];
        const snapshot=(stream:string)=>{states.push({stream,frequency:tr.getTrainrunFrequency().id,times:schedule().filter(s=>s.trainrunId===tid)});};
        const subs=[node.nodes.subscribe(()=>snapshot("nodes")),node.connections.subscribe(()=>snapshot("connections")),node.transitions.subscribe(()=>snapshot("transitions")),section.trainrunSections.subscribe(()=>snapshot("sections")),train.trainruns.subscribe(()=>snapshot("trainruns")),train.operation.subscribe(()=>snapshot("operation"))];
        clean.push(...subs.map(s=>()=>s.unsubscribe()));states.length=0;
        const before=schedule().filter(s=>s.trainrunId===tid);train.updateTrainrunFrequency(tr,frequency,0);
        const after=schedule().filter(s=>s.trainrunId===tid);
        expect(tr.getTrainrunFrequency().id).toBe(frequency.id);expect(states.some(v=>v.stream==="operation")).toBeTrue();
        const variants=new Set(states.map(v=>JSON.stringify([v.frequency,v.times])));
        const final=JSON.stringify([frequency.id,after]),counts:Record<string,number>={};
        for(const v of states)counts[v.stream]=(counts[v.stream]??0)+1;
        details={trainrun:tid,sections:after.length,old,newFrequency:frequency.id,changedTimes:JSON.stringify(before)!==JSON.stringify(after),
          synchronousEmissions:states.length,counts,distinctObservedStates:variants.size,nonFinalEmissions:states.filter(v=>JSON.stringify([v.frequency,v.times])!==final).length,
          lastStream:states.at(-1)?.stream,scope:"synchronous snapshots; not a performance measurement or invariant violation proof"};
      }
      console.log("R3_BOUNDARY "+JSON.stringify({id,details}));
    }finally{
      for(const fn of clean.reverse())fn();
      controller.ngOnDestroy();standaloneVersions.ngOnDestroy();autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();
      ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },30000);
});
