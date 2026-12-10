#!/usr/bin/env python3
"""Native operation counts on maintainer fixture, independent of raw lookup loops."""
import subprocess
from pathlib import Path
subprocess.run(["python3","research/section-store-final-ui.py"],check=True)
directory=Path("src/app/view/editor-main-view/data-views")
source=directory/"section-store-final.research.spec.ts"
s=source.read_text()
s=s[:s.index("  const edgeIds")]
s=s.replace('describe("Section-store native SVG research", () => {','describe("Section-store real call frequency", () => {\n  let layout: AutoLayoutService;')
s=s.replace("const autoLayoutService = new AutoLayoutService(","const autoLayoutService = layout = new AutoLayoutService(")
s='''import {Sg1LoadTrainrunItemService} from "../../../streckengrafik/services/sg-1-load-trainrun-item.service";
import {IsTrainrunSelectedService} from "../../../services/data/is-trainrun-section.service";
import {EditorMode} from "../../editor-menu/editor-mode";
'''+s
s+='''  it("counts native grouped queries during representative operations", () => {
    const dto=maintainer as NetzgrafikDto;
    const store=trainrunSectionService;
    let calls=0;
    const original=store.getAllTrainrunSectionsForTrainrun.bind(store);
    spyOn(store,"getAllTrainrunSectionsForTrainrun").and.callFake(id=>{
      calls++;
      return original(id);
    });
    const measure=(name:string,fn:()=>unknown,repeats=5)=>{
      const counts:number[]=[]; const ms:number[]=[];
      for(let i=0;i<repeats;i++){
        calls=0;
        const start=performance.now();
        fn();
        ms.push(performance.now()-start);
        counts.push(calls);
      }
      console.log("SECTION1421_CALLS "+JSON.stringify({name,counts,ms}));
    };
    measure("load",()=>dataService.loadNetzgrafikDto(structuredClone(dto)),3);
    filterService.resetFilterSymmetry();
    expect(store.getTrainrunSections().length).toBe(408);
    expect(trainrunService.getTrainruns().length).toBe(46);
    trainrunService.unselectAllTrainruns(false);
    measure("full-svg-unselected",()=>viewport.onViewportChangeUpdateRendering(false));
    const selected=trainrunService.getTrainruns().find(t=>original(t.getId()).length>2)!;
    trainrunService.setTrainrunAsSelected(selected.getId());
    measure("full-svg-selected",()=>viewport.onViewportChangeUpdateRendering(false));
    filterService.disableFilterSymmetry(false);
    measure("full-svg-selected-symmetric",()=>viewport.onViewportChangeUpdateRendering(false));
    filterService.resetFilterSymmetry();
    measure("all-train-paths",()=>trainrunService.getTrainruns().map(t=>trainrunService.getOrderedNodeEntriesForTrainrun(t)));
    measure("all-train-directions",()=>trainrunService.getTrainruns().map(t=>trainrunService.isTrainrunTargetRightOrBottom(t)));
    measure("selected-neighbours",()=>trainrunService.getConnectedTrainrunIdsFirstOrder(selected.getId()));
    const target=original(selected.getId())[0];
    measure("time-edit",()=>store.updateTrainrunSectionTime(target.getId(),target.getSourceArrival(),target.getSourceDeparture(),target.getTargetArrival(),target.getTargetDeparture(),target.getTravelTime(),target.getBackwardTravelTime()));
    measure("local-layout",()=>layout.optimizeLayout(false),3);
    trainrunService.unselectAllTrainruns(false);
    measure("global-layout",()=>layout.optimizeLayout(false),3);
    // Reload to reset geometry after layout runs.
    dataService.loadNetzgrafikDto(structuredClone(dto));
    const train=trainrunService.getTrainruns().find(t=>original(t.getId()).length>2)!;
    trainrunService.setTrainrunAsSelected(train.getId());
    const selectedService=new IsTrainrunSelectedService(trainrunService);
    const sg=new Sg1LoadTrainrunItemService(nodeService,trainrunService,store,filterService,selectedService,uiInteractionService);
    const pearl=new LoadPerlenketteService(trainrunService,store,nodeService,filterService);
    try {
      measure("selected-pearl-render",()=>pearl.render());
      let emitted=0;
      const subscription=sg.getTrainrunItems().subscribe(items=>{if(items)emitted=items.length;});
      selectedService.setTrainrunIdSelectedByClick(train.getId());
      uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
      expect(emitted).toBeGreaterThan(0);
      measure("timetable-update-default",()=>store.trainrunSectionsUpdated());
      filterService.disableFilterSymmetry(false);
      measure("timetable-update-symmetric",()=>store.trainrunSectionsUpdated());
      filterService.resetFilterSymmetry();
      subscription.unsubscribe();
    } finally {
      sg.ngOnDestroy();pearl.ngOnDestroy();selectedService.ngOnDestroy();
      uiInteractionService.setEditorMode(EditorMode.NetzgrafikEditing);
    }
  },120000);
});
'''
(directory/"section-store-call-frequency.research.spec.ts").write_text(s)
source.unlink()
