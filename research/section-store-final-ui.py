#!/usr/bin/env python3
"""Build the native controller/D3 research fixture from an existing upstream spec."""
import subprocess
from pathlib import Path
base="34ce5f7d8ae02e5f0714b7180fb9379622d572e9"
directory="src/app/view/editor-main-view/data-views/"
s=subprocess.check_output(["git","show",f"{base}:{directory}data.view.spec.ts"],text=True)
s=s[:s.index("    new EditorView(")]
s=s.replace('describe("Editor-DataView", () => {','describe("Section-store native SVG research", () => {\n  let controller: EditorMainViewComponent;\n  let viewport: ViewportCullService;\n  let svg: SVGSVGElement;')
s=s.replace("const controller = new EditorMainViewComponent(","controller = new EditorMainViewComponent(")
s=s.replace("const viewportCullService = new ViewportCullService(","const viewportCullService = viewport = new ViewportCullService(")
s='''import maintainer from "../../../../benchmarks/section-store-1421-maintainer.json";
import {NetzgrafikDto} from "../../../data-structures/business.data.structures";
'''+s
s+='''    editorView = controller.editorView;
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

  const edgeIds = () => Array.from(svg.querySelectorAll(StaticDomTags.EDGE_ROOT_CONTAINER_DOM_REF))
    .map(e => Number(e.getAttribute("id"))).sort((a,b)=>a-b);
  const nodeIds = () => Array.from(svg.querySelectorAll(StaticDomTags.NODE_DOM_REF))
    .map(e => Number(e.getAttribute("id"))).sort((a,b)=>a-b);
  const snapshot = (name:string, all=true) => {
    const edges = edgeIds();
    const nodes = nodeIds();
    const expected = trainrunSectionService.getTrainrunSections()
      .filter(s=>filterService.filterTrainrunsection(s)).map(s=>s.getId()).sort((a,b)=>a-b);
    const expectedNodes = nodeService.getNodes().filter(n=>filterService.filterNode(n))
      .map(n=>n.getId()).sort((a,b)=>a-b);
    if(all) {
      expect(edges).withContext(name).toEqual(expected);
      expect(nodes).withContext(name).toEqual(expectedNodes);
    } else {
      expect(edges.every(id=>expected.includes(id))).withContext(name).toBeTrue();
      expect(nodes.every(id=>expectedNodes.includes(id))).withContext(name).toBeTrue();
    }
    const state = {
      edges,nodes,
      transitions:svg.querySelectorAll(StaticDomTags.TRANSITION_ROOT_CONTAINER_DOM_REF).length,
      connections:svg.querySelectorAll(StaticDomTags.CONNECTION_ROOT_CONTAINER_DOM_REF).length,
      paths:Array.from(svg.querySelectorAll("path[d]")).map(p=>p.getAttribute("d")).sort(),
    };
    let h=2166136261; const raw=JSON.stringify(state);
    for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);
    console.log("SECTION1421_UI "+JSON.stringify({name,edges:edges.length,nodes:nodes.length,transitions:state.transitions,connections:state.connections,digest:(h>>>0).toString(16)}));
    return edges;
  };
  it("renders the live graph and refreshes after symmetry changes and reload", () => {
    const dto=NetzgrafikUnitTesting.getUnitTestNetzgrafik();
    dataService.loadNetzgrafikDto(structuredClone(dto));
    filterService.resetFilterSymmetry();
    viewport.onViewportChangeUpdateRendering(false);
    expect(snapshot("small-default").length).toBe(dto.trainrunSections.length);
    const target=trainrunSectionService.getTrainrunSections()[0];
    const id=target.getId();
    const train=target.getTrainrun();
    const group=trainrunSectionService.getAllTrainrunSectionsForTrainrun(train.getId());
    group.forEach(s=>{s.setSourceSymmetry(true);s.setTargetSymmetry(true);});
    filterService.disableFilterSymmetry(false);
    viewport.onViewportChangeUpdateRendering(false);
    expect(snapshot("small-symmetric")).toContain(id);
    target.setSourceSymmetry(false);
    viewport.onViewportChangeUpdateRendering(false);
    expect(snapshot("small-changed")).not.toContain(id);
    filterService.enableFilterSymmetry(false);
    filterService.disableFilterSymmetry(true);
    viewport.onViewportChangeUpdateRendering(false);
    expect(snapshot("small-asymmetric")).toContain(id);
    filterService.disableFilterSymmetry(false);
    viewport.onViewportChangeUpdateRendering(false);
    expect(snapshot("small-neither").length).toBe(0);
    filterService.resetFilterSymmetry();
    dataService.loadNetzgrafikDto(structuredClone(dto));
    viewport.onViewportChangeUpdateRendering(false);
    expect(snapshot("small-reload").length).toBe(dto.trainrunSections.length);
  },120000);

  it("renders the maintainer graph in all four symmetry settings", () => {
    const dto=maintainer as NetzgrafikDto;
    dataService.loadNetzgrafikDto(structuredClone(dto));
    for(const setting of ["default","symmetric","asymmetric","neither"]) {
      filterService.resetFilterSymmetry();
      if(setting==="symmetric"||setting==="neither")filterService.disableFilterSymmetry(false);
      if(setting==="asymmetric"||setting==="neither")filterService.disableFilterSymmetry(true);
      const samples:number[]=[];
      for(let i=0;i<3;i++){
        const start=performance.now();
        viewport.onViewportChangeUpdateRendering(false);
        samples.push(performance.now()-start);
      }
      snapshot("maintainer-"+setting);
      console.log("SECTION1421_UI_BENCH "+JSON.stringify({setting,samples}));
    }
    filterService.resetFilterSymmetry();
    const sections=trainrunSectionService.getTrainrunSections();
    const changed=new Set<number>();
    for(const section of sections){
      const id=section.getTrainrunId();
      if(id%5===0 && !changed.has(id)){
        section.setSourceSymmetry(false);
        changed.add(id);
      }
    }
    expect(changed.size).toBeGreaterThan(0);
    filterService.disableFilterSymmetry(false);
    viewport.onViewportChangeUpdateRendering(false);
    const symmetric=snapshot("maintainer-mixed-symmetric");
    filterService.enableFilterSymmetry(false);
    filterService.disableFilterSymmetry(true);
    viewport.onViewportChangeUpdateRendering(false);
    const asymmetric=snapshot("maintainer-mixed-asymmetric");
    expect(symmetric.length).toBeGreaterThan(0);
    expect(asymmetric.length).toBeGreaterThan(0);
    expect(symmetric.length+asymmetric.length).toBe(sections.length);
    filterService.resetFilterSymmetry();
    const vb=uiInteractionService.getViewboxProperties(EditorView.svgName);
    vb.panZoomLeft=0; vb.panZoomTop=0; vb.panZoomWidth=500; vb.panZoomHeight=500;
    editorView.onViewboxChanged(vb);
    expect(snapshot("maintainer-cull",false).length).toBeLessThan(sections.length);
    vb.panZoomLeft=400; vb.panZoomTop=200;
    editorView.onViewboxChanged(vb);
    snapshot("maintainer-pan",false);
    viewport.onViewportChangeUpdateRendering(false);
    expect(snapshot("maintainer-full-after-pan").length).toBe(sections.length);
  },120000);
});
'''
Path(directory+"section-store-final.research.spec.ts").write_text(s)
