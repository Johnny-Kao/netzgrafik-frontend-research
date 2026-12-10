#!/usr/bin/env python3
"""Final research candidate: no persistent index, scoped filter, plain model setter."""
import re,subprocess,sys
from pathlib import Path
BASE="34ce5f7d8ae02e5f0714b7180fb9379622d572e9"
mode=sys.argv[1]
assert mode in ("filter1615","batch","final")
prior="src/benchmarks/section-store-1421.benchmark.spec.ts"
Path(prior).write_text(subprocess.check_output(["git","show",f"37bca3c:{prior}"],text=True))
subprocess.run([sys.executable,"research/section-store-round3.py","batch" if mode=="final" else mode],check=True)
M="src/app/models/trainrunsection.model.ts"
MT="src/app/models/trainrunsection.model.spec.ts"
S="src/app/services/data/trainrunsection.service.ts"
T="src/app/services/data/trainrun.service.ts"
H="src/app/services/util/port-ordering.test-helpers.ts"
P="src/app/view/editor-main-view/data-views/trainrunsection.previewline.view.ts"
E="src/app/view/editor-main-view/data-views/editor.view.ts"
for path in (M,MT,T,H,P,E):
    Path(path).write_text(subprocess.check_output(["git","show",f"{BASE}:{path}"],text=True))
def edit(path,old,new):
    p=Path(path);s=p.read_text()
    assert s.count(old)==1,(path,old,s.count(old))
    p.write_text(s.replace(old,new,1))
if mode=="final":
    edit(M,'''// --- Friend-Token / Object Capability Pattern ---
// Only TrainrunSectionService.updateTrainrunReference() should call setTrainrun().
// Importing this token signals intentional low-level access; prefer the service method.
export const _TRAINRUN_UPDATE_TOKEN: unique symbol = Symbol("TrainrunSectionUpdate");
''',"")
    edit(M,"setTrainrun(trainrun: Trainrun, _token: typeof _TRAINRUN_UPDATE_TOKEN)","setTrainrun(trainrun: Trainrun)")
    for path in (MT,H,S):
        p=Path(path);p.write_text(p.read_text().replace(", _TRAINRUN_UPDATE_TOKEN",""))
    edit(S,'''  updateTrainrunReference(section: TrainrunSection, trainrun: Trainrun) {
    section.setTrainrun(trainrun);
  }

''',"")
    # Retain the original array add/remove operations and exact iteration order.
    edit(S,'''      this.updateTrainrunReference(
        trainrunSection,
        this.trainrunService.getTrainrunFromId(trainrunSection.getTrainrunId()),
      ),''','''      trainrunSection.setTrainrun(
        this.trainrunService.getTrainrunFromId(trainrunSection.getTrainrunId()),
      ),''')
    edit(S,"this.updateTrainrunReference(trainrunSection, this.trainrunService.getSelectedOrNewTrainrun());","trainrunSection.setTrainrun(this.trainrunService.getSelectedOrNewTrainrun());")
    edit(S,'''    this.updateTrainrunReference(
      trainrunSection,
      this.trainrunService.getTrainrunFromId(newTrainrunId),
    );''','''    trainrunSection.setTrainrun(this.trainrunService.getTrainrunFromId(newTrainrunId));''')
    edit(S,"this.updateTrainrunReference(newTrainrunSection, trainrun);","newTrainrunSection.setTrainrun(trainrun);")
    # These helpers now perform exactly the former setter without index rebuild.
    p=Path(T);s=p.read_text();s,n=re.subn(r"this\.trainrunSectionService\.updateTrainrunReference\(([^,]+), ([^)]+)\)",r"\1.setTrainrun(\2)",s);assert n==5,n;p.write_text(s)
    edit(P,'import {TrainrunSectionService} from "../../../services/data/trainrunsection.service";\n',"")
    edit(P,"    private trainrunSectionService: TrainrunSectionService,\n","")
    edit(P,'''    this.trainrunSectionService.updateTrainrunReference(
      this.existingTrainrunSection,
      trainrunSection.getTrainrun(),
    );''','''    this.existingTrainrunSection.setTrainrun(trainrunSection.getTrainrun());''')
    edit(E,'''    this.trainrunSectionPreviewLineView = new TrainrunSectionPreviewLineView(
      nodeService,
      filterService,
      versionControlService,
      trainrunSectionService,
    );''','''    this.trainrunSectionPreviewLineView = new TrainrunSectionPreviewLineView(
      nodeService,
      filterService,
      versionControlService,
    );''')
    for path in (M,MT,S,T,H,P,E):
        s=Path(path).read_text()
        assert "_TRAINRUN_UPDATE_TOKEN" not in s and "updateTrainrunReference" not in s,path
    # Format only changed source files using pinned project's formatter.
    subprocess.run(["node_modules/.bin/oxfmt",M,MT,S,T,H,P,E,"src/app/services/ui/filter.service.ts","src/app/services/ui/filter.service.spec.ts","src/app/view/editor-main-view/editor-main-view.component.ts"],check=True)
# Same research benchmark uses model setter only for final, original wrapper elsewhere.
spec=Path("src/benchmarks/section-store-round3.benchmark.spec.ts").read_text()
if mode=="final":
    # Angular type-checks other benchmark specs even when excluded from native execution.
    # Adapt only their now-removed wrapper calls, restore originals on the next variant.
    for path in (prior,"src/benchmarks/section-store-round2.benchmark.spec.ts","src/benchmarks/section-store-round3.benchmark.spec.ts"):
        p=Path(path)
        s,n=re.subn(r"section\.updateTrainrunReference\((s),\s*",r"\1.setTrainrun(",p.read_text())
        assert n>=5,n
        p.write_text(s)
    spec=Path("src/benchmarks/section-store-round3.benchmark.spec.ts").read_text()
Path("src/benchmarks/section-store-final.benchmark.spec.ts").write_text(spec)
print("FINAL",mode)
