#!/usr/bin/env python3
"""Reuse the pinned #1421 native-controller workload for the #1615 ordering review."""
import json, re, subprocess, sys
from pathlib import Path
mode=sys.argv[1]
assert mode in ("profile","timing")
subprocess.run([sys.executable,"research/section-store-call-frequency.py"],check=True)
p=Path("src/app/view/editor-main-view/data-views/section-store-call-frequency.research.spec.ts")
s=p.read_text()
s='import {Trainrun} from "../../../models/trainrun.model";\n'+s
def edit(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a))
    s=s.replace(a,b,1)
edit('    let calls=0;\n    const original=store.getAllTrainrunSectionsForTrainrun.bind(store);\n    spyOn(store,"getAllTrainrunSectionsForTrainrun").and.callFake(id=>{\n      calls++;\n      return original(id);\n    });','    const original=store.getAllTrainrunSectionsForTrainrun.bind(store);')
edit('  it("counts native grouped queries during representative operations", () => {','  it("profiles native filter operations and lifecycle", async () => {')
if mode=="profile":
    edit('    controller.init();', '''    counters = fresh();
    const actual = filterService.filterTrainrun.bind(filterService);
    spyOn(filterService, "filterTrainrun").and.callFake((train: Trainrun) => {
      counters.calls++;
      const result = (fn: () => boolean) => {
        try { return {value:fn(), error:null}; }
        catch(e) { return {value:false,error:String(e)}; }
      };
      const checks = [
        () => filterService["checkFilterTrainrunLabels"](train.getLabelIds()),
        () => filterService.isFilterTrainrunFrequencyEnabled(train.getTrainrunFrequency()),
        () => filterService.isFilterTrainrunCategoryEnabled(train.getTrainrunCategory()),
        () => filterService.isFilterTrainrunTimeCategoryEnabled(train.getTrainrunTimeCategory()),
        () => filterService.isFilterDirectionEnabled(train.getDirection()),
      ];
      const reference = result(() => {
        if(filterService.isTemporaryDisableFilteringOfItemsInViewEnabled()) return true;
        if(checks.some(check=>!check())) return false;
        const symmetry=filterService["activeFilterSetting"].filterSymmetry;
        if(symmetry.length===0) return false;
        if(symmetry.length>1 && symmetry.includes(true) && symmetry.includes(false)) return true;
        return symmetry.includes(!dataService.getTrainrunSectionsByTrainrunId(train.getId()).some(section=>!section.isSymmetric()));
      });
      let observed=false;
      let thrown: unknown=null;
      try { observed=actual(train); }
      catch(e) { thrown=e; }
      const actualError=thrown===null?null:String(thrown);
      if(actualError!==null) counters.actualErrors++;
      if(reference.error!==null) counters.referenceErrors++;
      if(actualError!==reference.error || (actualError===null && observed!==reference.value)) {
        counters.mismatches++;
        expect({value:observed,error:actualError}).withContext("exact #1615 predicate").toEqual(reference);
      }
      if(actualError===null && observed) counters.accepted++;
      if(!filterService.isTemporaryDisableFilteringOfItemsInViewEnabled()) {
        try {
          const setting=filterService["activeFilterSetting"];
          if(!train || !train.getTrainrunCategory() || !train.getTrainrunFrequency() ||
             !train.getTrainrunTimeCategory() || !Array.isArray(train.getLabelIds()) ||
             !setting.filterTrainrunCategory || !setting.filterTrainrunFrequency ||
             !setting.filterTrainrunTimeCategory || !setting.filterDirection) counters.invalidInputs++;
          const mask=checks.map(check=>Number(check())).join("");
          const symmetry=setting.filterSymmetry;
          const key=mask+"/"+symmetry.map(Number).join("");
          counters.masks[key]=(counters.masks[key]||0)+1;
        } catch(e) { counters.latentErrors++; }
      } else counters.bypass++;
      if(thrown!==null) throw thrown;
      return observed;
    });
    controller.init();''')
    edit('  let layout: AutoLayoutService;', '''  let layout: AutoLayoutService;
  const fresh=()=>({calls:0,accepted:0,bypass:0,actualErrors:0,referenceErrors:0,
    mismatches:0,invalidInputs:0,latentErrors:0,masks:{} as Record<string,number>});
  let counters=fresh();''')
    edit('    const dto=maintainer as NetzgrafikDto;', '''    console.log("FILTER_ORDER_OP "+JSON.stringify({name:"controller-init",stats:counters,ms:[]}));
    const dto=maintainer as NetzgrafikDto;''')
start=s.index('    const measure=(name:string,fn:()=>unknown,repeats=5)=>{')
end=s.index('    measure("load"',start)
profile_reset='counters=fresh();' if mode=="profile" else ''
stats='counters' if mode=="profile" else 'null'
s=s[:start]+'''    const measure=async(name:string,fn:()=>unknown,repeats=5)=>{
      '''+profile_reset+'''
      const ms:number[]=[];
      for(let i=0;i<repeats;i++){
        const start=performance.now();
        fn();
        await Promise.resolve();
        await Promise.resolve();
        svg.getBoundingClientRect();
        ms.push(performance.now()-start);
      }
      console.log("FILTER_ORDER_OP "+JSON.stringify({name,stats:'''+stats+''',ms}));
      await new Promise<void>(resolve=>setTimeout(resolve,500));
    };
'''+s[end:]
edit('    measure("full-svg-unselected",()=>viewport.onViewportChangeUpdateRendering(false));', '''    measure("full-svg-unselected",()=>viewport.onViewportChangeUpdateRendering(false));
    const firstTrain=trainrunService.getTrainruns()[0];
    measure("toggle-frequency",()=>{filterService.disableFilterTrainrunFrequency(firstTrain.getTrainrunFrequency());filterService.resetFilterTrainrunFrequency();});
    measure("toggle-category",()=>{filterService.disableFilterTrainrunCategory(firstTrain.getTrainrunCategory());filterService.resetFilterTrainrunCategory();});
    measure("toggle-time-category",()=>{filterService.disableFilterTrainrunTimeCategory(firstTrain.getTrainrunTimeCategory());filterService.resetFilterTrainrunTimeCategory();});
    measure("toggle-direction",()=>{filterService.disableFilterDirection(firstTrain.getDirection());filterService.resetFilterDirection();});
    const tagged=trainrunService.getTrainruns().find(train=>train.getLabelIds().length>0);
    if(tagged) {
      measure("toggle-label",()=>{filterService.setFilterTrainrunLabels([tagged.getLabelIds()[0]]);filterService.clearFilterTrainrunLabels();});
    }
    measure("toggle-filter-bypass",()=>{filterService.toggleTemporaryDisableFilteringOfItemsInView();filterService.toggleTemporaryDisableFilteringOfItemsInView();});
    measure("toggle-symmetry",()=>{filterService.disableFilterSymmetry(false);filterService.resetFilterSymmetry();});
    const vb=uiInteractionService.getViewboxProperties(EditorView.svgName);
    let pan=0;
    measure("pan",()=>{vb.panZoomLeft+=pan++%2===0?100:-100;editorView.onViewboxChanged(vb);});
    viewport.onViewportChangeUpdateRendering(false);''')
edit('    const selected=trainrunService.getTrainruns().find(t=>original(t.getId()).length>2)!;', '''    const selected=trainrunService.getTrainruns().find(t=>original(t.getId()).length>2)!;
    measure("select-unselect",()=>{trainrunService.setTrainrunAsSelected(selected.getId());trainrunService.unselectAllTrainruns();});''')
edit('      uiInteractionService.setEditorMode(EditorMode.NetzgrafikEditing);\n    }\n  },120000);', '''      uiInteractionService.setEditorMode(EditorMode.NetzgrafikEditing);
    }
    measure("copy-visible",()=>copyService.copyCurrentVisibleNetzgrafik());
    measure("delete-section",()=>store.deleteTrainrunSection(store.getTrainrunSections()[0].getId()),3);
    measure("reload-small",()=>dataService.loadNetzgrafikDto(structuredClone(NetzgrafikUnitTesting.getUnitTestNetzgrafik())),3);
    measure("reload-maintainer",()=>dataService.loadNetzgrafikDto(structuredClone(dto)),3);
    expect(store.getTrainrunSections().length).toBe(408);
  },240000);''')
s=re.sub(r'(?m)^(\s*)measure\(',r'\1await measure(',s)
p.write_text(s)
