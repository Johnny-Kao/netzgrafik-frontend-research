#!/usr/bin/env python3
"""Round two: exact native service A/B, with and without exact PR #1615."""
import subprocess
import sys
from pathlib import Path
BASE = "34ce5f7d8ae02e5f0714b7180fb9379622d572e9"
FILTER = "src/app/services/ui/filter.service.ts"
FILTER_TEST = "src/app/services/ui/filter.service.spec.ts"
def base(path):
    return subprocess.check_output(["git","show",f"{BASE}:{path}"],text=True)
def write(path,s):
    Path(path).write_text(s)
mode = sys.argv[1]
assert mode in ("baseline","array","filter1615","combined")
for path in (FILTER,FILTER_TEST):
    write(path,base(path))
subprocess.run([sys.executable,"research/section-store-1421-variant.py","array" if mode in ("array","combined") else "baseline"],check=True)
if mode in ("filter1615","combined"):
    subprocess.run(["git","apply","--check","research/filter1615-exact.patch"],check=True)
    subprocess.run(["git","apply","research/filter1615-exact.patch"],check=True)
# Common harness only; no production transformation in this block.
spec=Path("src/benchmarks/section-store-1421.benchmark.spec.ts").read_text()
old="return {data, train, section, filter};"
assert spec.count(old)==1
spec=spec.replace(old,"return {data, train, section, filter, node};")
old="const {data,train,section,filter} = create();"
assert spec.count(old)==1
spec=spec.replace(old,"const {data,train,section,filter,node} = create();")
needle="      // Input order is observable in DTOs and selection; reverse actual valid fixture order."
assert spec.count(needle)==1
spec=spec.replace(needle,'''      // Actual filter entry points used for graph rendering, with no browser rendering claim.
      const nativeSections=section.getTrainrunSections();
      const nativeNodes=node.nodesStore.nodes;
      for (const setting of ["default","symmetric","asymmetric","neither"]) {
        filter.resetFilterSymmetry();
        if (setting==="symmetric" || setting==="neither") filter.disableFilterSymmetry(false);
        if (setting==="asymmetric" || setting==="neither") filter.disableFilterSymmetry(true);
        const acceptedSections=nativeSections.filter(s=>filter.filterTrainrunsection(s)).map(s=>s.getId());
        const acceptedNodes=nativeNodes.filter(n=>filter.filterNode(n)).map(n=>n.getId());
        const acceptedTrains=trains.filter(t=>filter.filterTrainrun(t)).map(t=>t.getId());
        emit("STATE",name,"filter-visible-"+setting,digest([acceptedSections,acceptedNodes,acceptedTrains]));
        time(name,"render-filter-"+setting,32*(nativeSections.length+nativeNodes.length),()=>{
          let n=0;
          for(let i=0;i<32;i++) {
            for(const s of nativeSections) n+=Number(filter.filterTrainrunsection(s));
            for(const node of nativeNodes) n+=Number(filter.filterNode(node));
          }
          return n;
        });
      }
      filter.resetFilterSymmetry();
'''+needle)
write("src/benchmarks/section-store-round2.benchmark.spec.ts",spec)
write("karma.section-store-round2.cjs",'''const base = require("./karma.conf.cjs");
module.exports = function(config) {
  base(config);
  config.set({client:{clearContext:false,jasmine:{random:false}},browserNoActivityTimeout:120000});
};
''')
write("karma.section-store-round2-benchmark.cjs",'''const base = require("./karma.benchmark.cjs");
module.exports = function(config) {
  base(config);
  config.set({client:{clearContext:false,jasmine:{random:false}}});
};
''')
print("ROUND2",mode)
