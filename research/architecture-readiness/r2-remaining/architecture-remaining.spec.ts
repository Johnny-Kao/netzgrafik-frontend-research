// R2H consolidated interaction and version-boundary characterization.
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

describe("R2H remaining batch",()=>{
 for(const id of ["B01","B07-clean","B07-background","B08","F02-inside","F02-outside","K03","X16","G05-positive"]) it(id,async()=>{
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
      const json=()=>JSON.stringify(data.getNetzgrafikDto());
      const n=node.getNodeFromId(2),con=n.getConnectionFromId(2);
      const s=ConnectionsView.getTrainrunSectionPort1(con,n);
      const tr=s.getTrainrun();
      const preview=view.trainrunSectionPreviewLineView;
      const find=(selector:string,accept:(d:any)=>boolean)=>Array.from(svg.querySelectorAll<SVGElement>(selector)).find(e=>accept((e as any).__data__))!;
      const mouse=(el:SVGElement,name:string)=>el.dispatchEvent(new MouseEvent(name,{bubbles:true,clientX:300,clientY:200,button:0,view:window}));
      const key=(code:string,ctrlKey=false)=>document.body.dispatchEvent(new KeyboardEvent("keydown",{code,ctrlKey,bubbles:true,cancelable:true}));
      const select=()=>{view.setTrainrunSectionAsSelected(s);cull.onViewportChangeUpdateRendering(false);};
      let details:any={};
      if(id==="B01"){
        select();
        const before=json();
        const nodeEl=find(T.NODE_ROOT_DOM_REF,d=>d?.node?.getId()===n.getId());
        const edgeEl=find(T.EDGE_LINE_DOM_REF,d=>d?.trainrunSection?.getId()===s.getId());
        const pin=find(T.CONNECTION_LINE_PIN_DOM_REF,d=>d?.connection?.getId()===con.getId()&&d?.node?.getId()===n.getId());
        const nt=note.getNotes()[0],noteEl=find(T.NOTE_ROOT_DOM_REF,d=>d?.note?.getId()===nt.getId());
        for(const el of [nodeEl,edgeEl,pin,noteEl])expect(el).toBeDefined();
        mouse(nodeEl,"mouseover");expect(view.nodesView.isNodeHovered(n)).toBeTrue();mouse(nodeEl,"mouseout");expect(view.nodesView.isNodeHovered(n)).toBeFalse();
        // Use actual bound events, check at least one trainrun path class.
        mouse(edgeEl,"mouseover");expect(edgeEl.classList.contains(T.TAG_HOVER)).toBeTrue();mouse(edgeEl,"mouseout");expect(edgeEl.classList.contains(T.TAG_HOVER)).toBeFalse();
        mouse(pin,"mouseover");expect(pin.classList.contains(T.TAG_HOVER)).toBeTrue();mouse(pin,"mouseout");expect(pin.classList.contains(T.TAG_HOVER)).toBeFalse();
        mouse(noteEl,"mouseover");expect(noteEl.classList.contains(T.TAG_HOVER)).toBeTrue();mouse(noteEl,"mouseout");expect(noteEl.classList.contains(T.TAG_HOVER)).toBeFalse();
        expect(json()).toEqual(before);details={elements:4,mode:"NetzgrafikEditing"};
      }else if(id==="B07-clean"){
        select();const before=json();
        filter.enableFilterAllEmptyNodes();
        preview.startPreviewLineAtPosition(n,new Vec2D(n.getPositionX(),n.getPositionY()));
        expect(preview.isDragging()).toBeTrue();expect(filter.isTemporaryEmptyAndNonStopFilteringSwitchedOff()).toBeTrue();
        expect(svg.querySelector(T.PREVIEW_LINE_DOM_REF)).not.toBeNull();
        key("ControlLeft",true);view.onCtrlKeyChanged(true);view.onCtrlKeyChanged(false);
        preview.stopPreviewLine();
        expect(preview.getMode()).toBe(PreviewLineMode.NotDragging);
        expect(filter.isTemporaryEmptyAndNonStopFilteringSwitchedOff()).toBeFalse();
        expect(svg.querySelector(T.PREVIEW_LINE_DOM_REF)).toBeNull();
        expect(preview.getStartNode()).toBeNull();expect(json()).toEqual(before);
        details={previewClean:true,disabledEventElements:svg.querySelectorAll("."+T.EDGE_DISABLE_EVENTS).length};
        D3Utils.resetTrainrunSectionForEventHandling();
      }else if(id==="B07-background"){
        select();const count=section.getTrainrunSections().length;
        preview.setExistingTrainrunSection(s);
        preview.startPreviewLineAtPosition(n,new Vec2D(n.getPositionX(),n.getPositionY()));
        view.onGraphContainerMouseup(new MouseEvent("mouseup",{button:0}),new Vec2D(3000,3000),false);
        expect(section.getTrainrunSections().length).toBe(count-1);expect(section.getTrainrunSectionFromId(s.getId())).toBeUndefined();
        expect(preview.isDragging()).toBeFalse();expect(filter.isTemporaryEmptyAndNonStopFilteringSwitchedOff()).toBeFalse();
        details={before:count,after:section.getTrainrunSections().length,behavior:"background deletion, not cancel"};
      }else if(id==="B08"){
        const nodes:boolean[]=[],dialogs:any[]=[],notes:any[]=[],closed:number[]=[];
        const subs=[ui.nodeBaseDataWindow.subscribe(v=>nodes.push(v)),ui.trainrunDialog.subscribe(v=>dialogs.push(v)),ui.noteDialog.subscribe(v=>notes.push(v)),ui.closeNoteDialogObservable.subscribe(v=>closed.push(v))];
        clean.push(...subs.map(x=>()=>x.unsubscribe()));
        node.unselectAllNodes();
        view.showNodeInformation(n);await wait(80);expect(node.getSelectedNode()?.getId()).toBe(n.getId());expect(nodes.at(-1)).toBeTrue();
        view.showNodeInformation(n);await wait(80);expect(nodes.at(-1)).toBeFalse();
        view.showTrainrunInformation(s,new Vec2D(30,40));expect(dialogs.at(-1).type).toBe(TrainrunDialogType.TRAINRUN_DIALOG);
        expect(train.getSelectedTrainrun()?.getId()).toBe(tr.getId());ui.closeTrainrunDialog();expect(dialogs.at(-1)).toBeNull();
        view.showTrainrunSectionInformation(s,new Vec2D(30,40));expect(dialogs.at(-1).type).toBe(TrainrunDialogType.TRAINRUN_SECTION_DIALOG);
        ui.closeTrainrunDialog();
        const nt=note.getNotes()[0];controller.showEditNote(nt,new Vec2D(30,40));
        expect(notes.at(-1).noteFormComponentModel.id).toBe(nt.getId());expect(note.getNotes().at(-1)?.getId()).toBe(nt.getId());
        ui.closeNoteDialog(nt.getId());expect(closed).toEqual([nt.getId()]);
        details={nodePanel:nodes,trainDialogs:dialogs.length,noteDialog:notes.length,close:closed.length,boundary:"actual controller and observable requests, not mounted dialog components"};
      }else if(id.startsWith("F02")){
        select();const pin=find(T.CONNECTION_LINE_PIN_DOM_REF,d=>d?.connection?.getId()===con.getId()&&d?.node?.getId()===n.getId());
        expect(pin).toBeDefined();const before=json(),count=n.getConnections().length,ox=pin.getAttribute("org_x"),oy=pin.getAttribute("org_y");
        // Invoke real D3-bound drag callbacks with explicit source-event current target.
        const source=new MouseEvent("mousedown",{clientX:300,clientY:200,view:window});
        Object.defineProperty(source,"currentTarget",{value:pin});
        const event={sourceEvent:source} as any;
        const cv=view.connectionsView;
        cv.onConnectionPinDragStart(event);expect(pin.classList.contains(T.CONNECTION_PIN_DRAGGING)).toBeTrue();
        cv.onConnectionPinDragged(event);
        const inside=id==="F02-inside";
        if(inside)view.nodesView.hoverNode(source,n);else view.nodesView.unhoverNode(source,n);
        cv.onConnectionPinDragEnd(con,n);
        expect(pin.classList.contains(T.CONNECTION_PIN_DRAGGING)).toBeFalse();
        expect(n.getConnections().length).toBe(count-(inside?0:1));
        expect(train.getSelectedTrainrun()?.getId()).toBe(tr.getId());
        if(inside){expect(pin.getAttribute("cx")).toBe(ox);expect(pin.getAttribute("cy")).toBe(oy);expect(json()).toEqual(before);}
        else{expect(n.getConnectionFromId(con.getId())).toBeUndefined();expect(json()).not.toEqual(before);}
        details={inside,before:count,after:n.getConnections().length,boundary:"drag callbacks, not browser pointer trajectory"};
      }else if(id==="K03"){
        const clicked=new IsTrainrunSelectedService(train),sg1=new Sg1LoadTrainrunItemService(node,train,section,filter,clicked,ui);
        clean.push(()=>clicked.ngOnDestroy(),()=>sg1.ngOnDestroy());
        const items:any[]=[],sub=sg1.getTrainrunItem().subscribe(v=>{if(v)items.push(v)});clean.push(()=>sub.unsubscribe());
        const before=json(),a=s.getSourceNode().getId(),b=s.getTargetNode().getId();
        train.setTrainrunAsSelected(tr.getId());clicked.setTrainrunIdSelectedByClick(tr.getId());
        node.unselectAllNodes();node.selectNode(a,false);node.selectNode(b,false);
        ui.enableMultiSelectedNodesCorridor();ui.setEditorMode(EditorMode.StreckengrafikEditing);
        const corridor=items.at(-1);expect(corridor).toBeDefined();expect(corridor.pathItems.length).toBeGreaterThan(0);
        expect(corridor.trainrunId).toBeUndefined();
        ui.disableMultiSelectedNodesCorridor();ui.setEditorMode(EditorMode.NetzgrafikEditing);
        train.setTrainrunAsSelected(tr.getId());clicked.setTrainrunIdSelectedByClick(tr.getId());ui.setEditorMode(EditorMode.StreckengrafikEditing);
        const actual=items.at(-1);expect(actual.trainrunId).toBe(tr.getId());expect(actual.pathItems.length).toBeGreaterThan(0);
        expect(json()).toEqual(before);details={nodeCorridorItems:corridor.pathItems.length,trainCorridorItems:actual.pathItems.length};
      }else if(id==="X16"){
        const version=(id:number):VersionDto=>({id,variantId:10,releaseVersion:1,snapshotVersion:id-11,name:"baseline",comment:"",createdAt:"2026-12-01T00:00:00Z",createdBy:"fixture"});
        let current:VariantDto={id:10,projectId:1,isWritable:true,isArchived:false,isDeletable:true,latestVersion:version(12),versions:[version(12)]};
        const advance=(id:number)=>{const latestVersion=version(id);current={...current,latestVersion,versions:[...current.versions,latestVersion]};};
        const attempted:any[]=[];
        const versions={createSnapshotVersion:jasmine.createSpy("createSnapshotVersion").and.callFake((id:number,body:any)=>{
          attempted.push({id,body});
          if(attempted.length===1)return throwError(()=>new HttpErrorResponse({status:409,statusText:"Conflict"}));
          advance(14);return of(14);
        })};
        const variants={getVariant:jasmine.createSpy("getVariant").and.callFake(()=>of(current))};
        const svc=new VersionControlService(variants as any,versions as any,data,autosave,undo,new LogService(new LogPublishersService()));
        clean.push(()=>svc.ngOnDestroy());svc.variantSubject.next(current);
        note.addNote(new Vec2D(280,280),"local edit","");
        const model=json();svc.createSnapshot("Local version");
        expect(svc.saveError$.value).toBe("HTTP 409");expect(svc.isUploading$.value).toBeFalse();expect(json()).toEqual(model);
        advance(13);
        svc.retrySave();expect(attempted.map(a=>a.id)).toEqual([12,13]);expect(attempted[0].body.model).toBe(model);expect(attempted[1].body.model).toBe(model);
        expect(svc.saveError$.value).toBeNull();expect(svc.variant.latestVersion.id).toBe(14);expect(json()).toEqual(model);
        details={attemptedParents:attempted.map(a=>a.id),latest:svc.variant.latestVersion.id,boundary:"simulated local conflict, real frontend service; no concurrent server"};
      }else{
        const a=node.addNodeWithPosition(3100,3100,"A","A"),b=node.addNodeWithPosition(3400,3100,"B","B"),c=node.addNodeWithPosition(3700,3100,"C","C");
        train.unselectAllTrainruns();const first=section.createTrainrunSection(a.getId(),b.getId());
        train.setTrainrunAsSelected(first.getTrainrunId());section.createTrainrunSection(b.getId(),c.getId());
        expect(b.getTransitions().length).toBe(1);
        const t=b.getTransitions()[0];if(!t.getIsNonStopTransit())node.toggleNonStop(b.getId(),t.getId());
        expect(b.isNonStopNode()).toBeTrue();const before=json();
        filter.enableFilterAllNonStopNodes();expect(node.getVisibleNodes().map(n=>n.getId())).not.toContain(b.getId());
        expect(node.getVisibleNodes().map(n=>n.getId())).toContain(a.getId());
        filter.disableFilterAllNonStopNodes();expect(node.getVisibleNodes().map(n=>n.getId())).toContain(b.getId());expect(json()).toEqual(before);
        details={node:b.getId(),nonStop:true};
      }
      console.log("R2H_REMAIN "+JSON.stringify({id,details}));
    }finally{
      for(const fn of clean.reverse())fn();
      controller.ngOnDestroy();standaloneVersions.ngOnDestroy();autosave.ngOnDestroy();undo.ngOnDestroy();cull.ngOnDestroy();lod.ngOnDestroy();
      ui.ngOnDestroy();pk.ngOnDestroy();section.ngOnDestroy();data.ngOnDestroy();root.remove();
    }
 },30000);
});
