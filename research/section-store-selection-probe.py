#!/usr/bin/env python3
"""Add selected SVG key/class checks to the existing native operation probe."""
import subprocess,sys
from pathlib import Path
mode=sys.argv[1]
assert mode in ("filter1615","final","selection")
subprocess.run([sys.executable,"research/section-store-call-frequency.py"],check=True)
p=Path("src/app/view/editor-main-view/data-views/section-store-call-frequency.research.spec.ts")
s=p.read_text()
def replace(old,new):
    global s
    assert s.count(old)==1,(old,s.count(old))
    s=s.replace(old,new,1)
replace('''    const measure=(name:string,fn:()=>unknown,repeats=5)=>{''','''    const snapshot = (name: string) => {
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
    const measure=(name:string,fn:()=>unknown,repeats=5)=>{''')
# Preserve the ordinary operation workload, add separate selected state assertions.
replace('''    measure("full-svg-selected",()=>viewport.onViewportChangeUpdateRendering(false));''','''    measure("full-svg-selected",()=>viewport.onViewportChangeUpdateRendering(false));
    snapshot("selected-default");
    '''+('''expect(calls).toBeGreaterThanOrEqual(0);''' if mode=="selection" else ""))
# Exact query budget for selected 408-section fixture; compare actual measured counts.
replace('''      console.log("SECTION1421_CALLS "+JSON.stringify({name,counts,ms}));''','''      console.log("SECTION1421_CALLS "+JSON.stringify({name,counts,ms}));
'''+('''      if(name==="full-svg-selected" || name==="full-svg-selected-symmetric"){
        expect(counts.every(count=>count<=7)).withContext(name).toBeTrue();
      }''' if mode=="selection" else ""))
replace('''    measure("full-svg-selected-symmetric",()=>viewport.onViewportChangeUpdateRendering(false));
    filterService.resetFilterSymmetry();''','''    measure("full-svg-selected-symmetric",()=>viewport.onViewportChangeUpdateRendering(false));
    snapshot("selected-symmetric");
    filterService.resetFilterSymmetry();
    const next = trainrunService.getTrainruns().find(t=>t.getId()!==selected.getId())!;
    trainrunService.setTrainrunAsSelected(next.getId());
    viewport.onViewportChangeUpdateRendering(false);
    snapshot("changed-selection");
    trainrunService.unselectAllTrainruns();
    viewport.onViewportChangeUpdateRendering(false);
    snapshot("unselected");
    trainrunService.setTrainrunAsSelected(selected.getId());''')
s=s.replace("    expect(calls).toBeGreaterThanOrEqual(0);","")
p.write_text(s)
