#!/usr/bin/env python3
"""Round 3: optimize the remaining symmetry-filter hot path, no persistent index."""
import subprocess,sys
from pathlib import Path
BASE="34ce5f7d8ae02e5f0714b7180fb9379622d572e9"
F="src/app/services/ui/filter.service.ts"
FT="src/app/services/ui/filter.service.spec.ts"
V="src/app/view/editor-main-view/editor-main-view.component.ts"
mode=sys.argv[1]
assert mode in ("filter1615","combined","fused","batch")
subprocess.run([sys.executable,"research/section-store-round2.py","filter1615" if mode=="filter1615" else "combined"],check=True)
def put(path,s):Path(path).write_text(s)
def replace(s,old,new):
    assert s.count(old)==1,(old,s.count(old))
    return s.replace(old,new,1)
put(V,subprocess.check_output(["git","show",f"{BASE}:{V}"],text=True))
f=Path(F).read_text()
old="""    const trainrunSections = this.dataService.getTrainrunSectionsByTrainrunId(trainrun.getId());
    const hasAsymmetricalSection = trainrunSections.some(
      (trainrunSection: TrainrunSection) => !trainrunSection.isSymmetric(),
    );"""
if mode in ("fused","batch"):
    f=replace(f,old,"""    const hasAsymmetricalSection = this.hasAsymmetricalSection(trainrun.getId());""")
    helper="""  private hasAsymmetricalSection(trainrunId: number): boolean {
    for (const section of this.dataService.getTrainrunSections()) {
      if (section.getTrainrunId() === trainrunId && !section.isSymmetric()) {
        return true;
      }
    }
    return false;
  }

"""
    if mode=="batch":
        # No retained cross-call cache. The set is constructed lazily for a single
        # synchronous read-only render pass; nested passes get independent scopes.
        f=replace(f,"  private dataService: DataService;", """  private dataService: DataService;
  private symmetryBatch: Set<number> | null | undefined;""")
        helper="""  /**
   * Runs a synchronous rendering batch whose trainrun membership and symmetry
   * remain unchanged. The temporary lookup is discarded even if rendering throws.
   */
  withTrainrunFilterBatch<T>(render: () => T): T {
    const previous = this.symmetryBatch;
    this.symmetryBatch = null;
    try {
      return render();
    } finally {
      this.symmetryBatch = previous;
    }
  }

"""+helper.replace("""    for (const section of this.dataService.getTrainrunSections()) {""","""    if (this.symmetryBatch !== undefined) {
      if (this.symmetryBatch === null) {
        const asymmetricTrainruns = new Set<number>();
        for (const section of this.dataService.getTrainrunSections()) {
          if (!section.isSymmetric()) {
            asymmetricTrainruns.add(section.getTrainrunId());
          }
        }
        this.symmetryBatch = asymmetricTrainruns;
      }
      return this.symmetryBatch.has(trainrunId);
    }
    for (const section of this.dataService.getTrainrunSections()) {""",1)
        view=Path(V).read_text()
        for line in ["this.editorView.nodesView.displayNodes(updatedNodes);",
                     "this.editorView.transitionsView.displayTransitions(updatedTransitions);",
                     "this.editorView.connectionsView.displayConnections(updatedConnections);",
                     "this.editorView.trainrunSectionsView.displayTrainrunSection(updatedTrainrunSections);"]:
            indent="        " if "updatedTrainrunSections" in line else "      "
            view=replace(view,indent+line,indent+"this.filterService.withTrainrunFilterBatch(() => {\n"+indent+"  "+line+"\n"+indent+"});")
        put(V,view)
    f=replace(f,"  filterNote(note: Note): boolean {",helper+"  filterNote(note: Note): boolean {")
    tests=Path(FT).read_text()
    # Exact #1615 tests assert the old group-query spy; redirect only that spy to
    # the new underlying full-store query in research variants (same 0/1 contract).
    tests=tests.replace('"getTrainrunSectionsByTrainrunId"', '"getTrainrunSections"')
    # Extra native regression covers asymmetric changes and fresh query state.
    needle='  it("Filter default all off", () => {'
    extra='''  it("reads current symmetry without a retained index", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    filterService.resetFilterSymmetry();
    filterService.disableFilterSymmetry(false);
    const section = trainrunSections[0];
    const trainrun = section.getTrainrun();
    const members = trainrunSectionService.getAllTrainrunSectionsForTrainrun(trainrun.getId());
    members.forEach((s) => {s.setSourceSymmetry(true); s.setTargetSymmetry(true);});
    expect(filterService.filterTrainrun(trainrun)).toBeTrue();
    section.setSourceSymmetry(false);
    expect(filterService.filterTrainrun(trainrun)).toBeFalse();
    section.setSourceSymmetry(true);
    expect(filterService.filterTrainrun(trainrun)).toBeTrue();
  });

'''
    if mode=="batch":
        extra+='''  it("scopes the batch to synchronous rendering and refreshes after an exception", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    filterService.resetFilterSymmetry();
    filterService.disableFilterSymmetry(false);
    const section = trainrunSections[0];
    const trainrun = section.getTrainrun();
    trainrunSectionService.getAllTrainrunSectionsForTrainrun(trainrun.getId())
      .forEach((s) => {s.setSourceSymmetry(true); s.setTargetSymmetry(true);});
    const read = () => filterService.filterTrainrun(trainrun);
    const lookup = spyOn(dataService, "getTrainrunSections").and.callThrough();
    expect(filterService.withTrainrunFilterBatch(() => [read(), read(),
      filterService.withTrainrunFilterBatch(read), read()])).toEqual([true,true,true,true]);
    expect(lookup).toHaveBeenCalledTimes(2);
    lookup.calls.reset();
    expect(filterService.withTrainrunFilterBatch(() => [read(), read()])).toEqual([true,true]);
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(() => filterService.withTrainrunFilterBatch(() => {
      expect(read()).toBeTrue();
      throw new Error("render failed");
    })).toThrowError("render failed");
    section.setSourceSymmetry(false);
    expect(read()).toBeFalse();
    expect(filterService.withTrainrunFilterBatch(read)).toBeFalse();
    section.setSourceSymmetry(true);
    expect(filterService.withTrainrunFilterBatch(read)).toBeTrue();
  });

'''
    tests=replace(tests,needle,extra+needle)
    put(FT,tests)
put(F,f)
# All variants use the same native node/section filtering workloads.
# Separate scopes match the actual component's synchronous display calls.
spec=Path("src/benchmarks/section-store-round2.benchmark.spec.ts").read_text()
spec=replace(spec,'      const nativeNodes=node.nodesStore.nodes;','''      const nativeNodes=node.nodesStore.nodes;
      const transitions=nativeNodes.flatMap(n=>n.getTransitions());
      const connections=nativeNodes.flatMap(n=>n.getConnections());
      const batch = <T>(read:()=>T):T => {
        const scoped=(filter as FilterService & {withTrainrunFilterBatch?: (f:()=>T)=>T}).withTrainrunFilterBatch;
        return scoped ? scoped.call(filter,read) : read();
      };''')
start=spec.index('        const acceptedSections=nativeSections.filter')
end=spec.index('      filter.resetFilterSymmetry();\n      // Input order',start)
spec=spec[:start]+'''        const read = () => {
          const acceptedSections=nativeSections.filter(s=>filter.filterTrainrunsection(s)).map(s=>s.getId());
          const acceptedNodes=nativeNodes.filter(n=>filter.filterNode(n)).map(n=>n.getId());
          const acceptedTrains=trains.filter(t=>filter.filterTrainrun(t)).map(t=>t.getId());
          return [acceptedSections,acceptedNodes,acceptedTrains];
        };
        emit("STATE",name,"filter-visible-"+setting,digest(batch(read)));
        time(name,"render-filter-"+setting,32*(nativeSections.length+nativeNodes.length),()=>{
          let n=0;
          for(let i=0;i<32;i++) {
            n+=batch(()=>{
              let count=0;
              for(const s of nativeSections) count+=Number(filter.filterTrainrunsection(s));
              return count;
            });
            n+=batch(()=>{
              let count=0;
              for(const node of nativeNodes) count+=Number(filter.filterNode(node));
              return count;
            });
          }
          return n;
        });
      }
'''+spec[end:]
# Avoid relying on unrelated transition model methods; benchmark actual filter
# entry points, not an invented DOM workload.
spec=spec.replace("      const transitions=nativeNodes.flatMap(n=>n.getTransitions());\n      const connections=nativeNodes.flatMap(n=>n.getConnections());\n","")
put("src/benchmarks/section-store-round3.benchmark.spec.ts",spec)
print("ROUND3",mode)
