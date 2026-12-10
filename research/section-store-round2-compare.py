#!/usr/bin/env python3
import json,statistics,sys
from pathlib import Path
root=Path(sys.argv[1])
modes=["baseline","array","filter1615","combined"]
status={(m,s):int(c) for m,s,c in (line.split("\t") for line in (root/"status.tsv").read_text().splitlines())}
def load(m,r):
    d={}
    for l in (root/f"{m}-bench-{r}.log").read_text(errors="replace").splitlines():
        if "SECTION1421 " not in l: continue
        try: x=json.JSONDecoder().raw_decode(l.split("SECTION1421 ",1)[1])[0]
        except ValueError: continue
        d[x["kind"],x["dataset"],x["name"]]=x["value"]
    return d
runs={m:[load(m,r) for r in (1,2)] for m in modes}
b=runs["baseline"][0]
keys=[k for k in b if k[0] in ("STATE","ORDER","SIZE")]
bench=[k for k in b if k[0]=="BENCH"]
if not keys or not bench:sys.exit("baseline benchmark absent")
summary={}
for m in modes:
    valid=[k for k in keys if all(d.get(k)==b[k] for d in runs[m])]
    native=status.get((m,"native"))==0
    bench_pass=all(status.get((m,f"bench-{r}"))==0 for r in (1,2))
    print(f"{m}: native={native} benchmark={bench_pass} exact={len(valid)}/{len(keys)}")
    for k in keys:
        if k not in valid:print("DIFF",k,[d.get(k) for d in runs[m]],b[k])
    rows=[]
    for k in sorted(bench):
        if not all(k in d for d in runs[m]+runs["baseline"]+runs["filter1615"]):continue
        def med(mode):
            return statistics.median([x for d in runs[mode] for x in d[k]["samples"]])
        v=med(m); raw=med("baseline"); optimized=med("filter1615")
        rows.append({"dataset":k[1],"workload":k[2],"operations":b[k]["operations"],"ms":v,"baseline_ms":raw,"filter1615_ms":optimized,"delta_base":v-raw,"delta_filter1615":v-optimized,"samples":[x for d in runs[m] for x in d[k]["samples"]]})
        print(f"  {k[1]:14} {k[2]:26} {v:10.3f} ms baseline {raw:10.3f} optimized {optimized:10.3f}")
    summary[m]={"native":native,"bench":bench_pass,"exact":len(valid),"total":len(keys),"rows":rows}
(root/"summary.json").write_text(json.dumps(summary,indent=2))
if not all(s["native"] and s["bench"] and s["exact"]==s["total"] for s in summary.values()):
    sys.exit("one or more correctness gates HOLD")
