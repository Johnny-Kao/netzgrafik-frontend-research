#!/usr/bin/env python3
"""Check selected SVG equivalence and native operation call counts."""
import json,statistics,sys
from pathlib import Path
root=Path(sys.argv[1])
modes=["filter1615","final","selection"]
status={(m,s):int(c) for m,s,c in (line.split("\t") for line in (root/"status.tsv").read_text().splitlines())}
def read(path,marker,key):
    d={}
    for line in path.read_text(errors="replace").splitlines():
        if marker not in line:continue
        x=json.JSONDecoder().raw_decode(line.split(marker,1)[1])[0]
        d[x[key]]=x
    return d
ref=read(root/"filter1615-probe-1.log","SECTION1421_SELECTED ","name")
assert len(ref)==4
summary={}
for m in modes:
    records=[read(root/f"{m}-probe-{i}.log","SECTION1421_CALLS ","name") for i in (1,2)]
    selected=[read(root/f"{m}-probe-{i}.log","SECTION1421_SELECTED ","name") for i in (1,2)]
    assert all(s==ref for s in selected),(m,"selected SVG mismatch")
    assert len(records[0])==13 and records[0].keys()==records[1].keys(),(m,"operation coverage")
    rows={}
    for name in records[0]:
        counts=[c for r in records for c in r[name]["counts"]]
        samples=[x for r in records for x in r[name]["ms"]]
        rows[name]={"counts":counts,"median_ms":statistics.median(samples),"samples":samples}
        if m=="selection" and name in ("full-svg-selected","full-svg-selected-symmetric"):
            assert all(c==7 for c in counts),(name,counts)
        print(m,name,min(counts),max(counts),round(statistics.median(samples),4))
    summary[m]={"selected_exact":4,"operations":rows}
(root/"summary.json").write_text(json.dumps(summary,indent=2))
assert all(status.get((m,phase))==0 for m in modes for phase in ("native","probe-1","probe-2")),status
assert status.get(("selection","null"))==0 and status.get(("selection","lint"))==0 and status.get(("selection","format"))==0,status
