#!/usr/bin/env python3
"""Generate native controller/D3 application workload, no production edits."""
import subprocess
from pathlib import Path
subprocess.run(["python3","research/section-store-final-ui.py"],check=True)
directory=Path("src/app/view/editor-main-view/data-views")
p=directory/"section-store-final.research.spec.ts"
s=p.read_text();s=s[:s.index("  const edgeIds")]
s='''import large from "../../../../benchmarks/section-store-1421-large.json";
'''+s
s=s.replace('describe("Section-store native SVG research", () => {','describe("Section store application resource probe", () => {')
s+='''  it("measures actual controller and SVG work in independent browser phases", async () => {
    const bridge: {state:string;phase:string;samples:number[];data:{peakSampleHeapBytes:number;edges:number}}=(window.top as any).__section1421Resource={state:"idle",phase:"",samples:[] as number[],data:null};
    const pause=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
    const sleep=()=>new Promise<void>(resolve=>setTimeout(resolve,20));
    const wait=async (state:string)=>{
      const deadline=performance.now()+120000;
      while(bridge.state!==state){if(performance.now()>deadline)throw new Error("CDP handshake timeout "+state);await sleep();}
    };
    const layout=()=>svg.getBoundingClientRect();
    const count=()=>svg.querySelectorAll(StaticDomTags.EDGE_ROOT_CONTAINER_DOM_REF).length;
    const runs=Number(new URLSearchParams(window.top.location.search).get("samples"))||100;
    const measure=async(name:string,fn:(i:number)=>void, samples=runs,warmup=8)=>{
      for(let i=0;i<warmup;i++){fn(i);layout();await pause();}
      bridge.phase=name;bridge.samples=[];bridge.data=null;bridge.state="ready";
      await wait("go");
      console.timeStamp("section1421-start:"+name);
      const durations:number[]=[];
      const heaps:number[]=[];
      for(let i=0;i<samples;i++){
        const start=performance.now();
        fn(i);layout();
        durations.push(performance.now()-start);
        const mem=(performance as any).memory;
        if(mem)heaps.push(mem.usedJSHeapSize);
        await pause();
      }
      console.timeStamp("section1421-end:"+name);
      bridge.samples=durations;
      bridge.data={peakSampleHeapBytes:heaps.length?Math.max(...heaps):null,edges:count()};
      bridge.state="finished";await wait("continue");bridge.state="idle";
    };
    try{
      for(const [name,fixture,n] of [["408",maintainer,408],["1632",large,1632]] as const){
        await measure(name+"/load",()=>dataService.loadNetzgrafikDto(structuredClone(fixture as NetzgrafikDto)),20,2);
        filterService.resetFilterSymmetry();
        trainrunService.unselectAllTrainruns(false);
        viewport.onViewportChangeUpdateRendering(false);
        expect(trainrunSectionService.getTrainrunSections().length).toBe(n);
        expect(count()).toBe(n);
        const sections=trainrunSectionService.getTrainrunSections();
        for(const s of sections){
          expect(s.getSourceNode().getId()).toBe(s.getSourceNodeId());
          expect(s.getTargetNode().getId()).toBe(s.getTargetNodeId());
          expect(s.getTrainrun().getId()).toBe(s.getTrainrunId());
        }
        await measure(name+"/unselected-redraw",()=>viewport.onViewportChangeUpdateRendering(false));
        const selected=sections[0].getTrainrun();
        trainrunService.setTrainrunAsSelected(selected.getId());
        await measure(name+"/selected-redraw",()=>viewport.onViewportChangeUpdateRendering(false));
        filterService.disableFilterSymmetry(false);
        await measure(name+"/selected-symmetric",()=>viewport.onViewportChangeUpdateRendering(false));
        filterService.resetFilterSymmetry();
        const vb=uiInteractionService.getViewboxProperties(EditorView.svgName);
        vb.panZoomWidth=1400;vb.panZoomHeight=900;
        const first=sections[0].getSourceNode();
        const x=first.getPositionX(),y=first.getPositionY();
        await measure(name+"/pan",i=>{
          vb.panZoomLeft=x-500+(i%10)*100;
          vb.panZoomTop=y-300+(i%6)*100;
          editorView.onViewboxChanged(vb);
        });
        trainrunService.unselectAllTrainruns(false);
        viewport.onViewportChangeUpdateRendering(false);
        expect(count()).toBe(n);
      }
    }finally{bridge.state="done";}
  },600000);
});
'''
(directory/"section-store-resource.research.spec.ts").write_text(s)
p.unlink()
