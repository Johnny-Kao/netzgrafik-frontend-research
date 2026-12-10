#!/usr/bin/env python3
import json,statistics,sys
from pathlib import Path
root=Path(sys.argv[1])
modes=["filter1615","batch","final"]
status={(m,s):int(c) for m,s,c in (line.split("\t") for line in (root/"status.tsv").read_text().splitlines())}
def records(path,marker):
    d=[]
    for l in path.read_text(errors="replace").splitlines():
        if marker not in l:continue
        try:d.append(json.JSONDecoder().raw_decode(l.split(marker,1)[1])[0])
        except ValueError:continue
    return d
def bench(m,r):
    return {(x["kind"],x["dataset"],x["name"]):x["value"] for x in records(root/f"{m}-bench-{r}.log","SECTION1421 ")}
def ui(m,r):
    return {x["name"]:x for x in records(root/f"{m}-ui-{r}.log","SECTION1421_UI ")}
b={m:[bench(m,r) for r in (1,2)] for m in modes}
u={m:[ui(m,r) for r in (1,2)] for m in modes}
ref=b["filter1615"][0]
keys=[k for k in ref if k[0] in ("STATE","ORDER","SIZE")]
benchkeys=[k for k in ref if k[0]=="BENCH"]
uibase=u["filter1615"][0]
assert len(keys)==53,(len(keys),"benchmark key count")
assert len(uibase)==15,(len(uibase),"UI snapshot count")
summary={}
for m in modes:
    match=sum(all(d.get(k)==ref[k] for d in b[m]) for k in keys)
    ui_exact=all(d==uibase for d in u[m])
    ui_match=sum(all(d.get(k)==uibase[k] for d in u[m]) for k in uibase)
    ok=all(status.get((m,p))==0 for p in ("native","bench-1","bench-2","ui-1","ui-2"))
    print(f"{m}: test={ok} state/order={match}/{len(keys)} SVG={ui_match}/{len(uibase)} exact={ui_exact}")
    for k in uibase:
        if not all(d.get(k)==uibase[k] for d in u[m]):print("UI_DIFF",k,uibase[k],[d.get(k) for d in u[m]])
    rows=[]
    for k in sorted(benchkeys):
        if not all(k in d for d in b[m]+b["filter1615"]+b["batch"]):continue
        def med(v):return statistics.median([x for d in b[v] for x in d[k]["samples"]])
        x=med(m);baseline=med("filter1615");batch=med("batch")
        rows.append({"dataset":k[1],"workload":k[2],"operations":ref[k]["operations"],"ms":x,"indexed_ms":baseline,"batch_ms":batch})
        print(f"  {k[1]:14} {k[2]:26} {x:10.3f} ms indexed {baseline:10.3f} batch {batch:10.3f}")
    uirows=[]
    for key in ("default","symmetric","asymmetric","neither"):
        def samples(v):
            return [t for r in (1,2) for x in records(root/f"{v}-ui-{r}.log","SECTION1421_UI_BENCH ") if x["setting"]==key for t in x["samples"]]
        a=samples("filter1615");z=samples(m)
        assert len(a)==6 and len(z)==6
        uirows.append({"setting":key,"median_ms":statistics.median(z),"indexed_ms":statistics.median(a),"samples":z})
        print("  SVG",key,statistics.median(z),"indexed",statistics.median(a))
    summary[m]={"pass":ok,"exact":match,"total":len(keys),"ui_exact":ui_exact,"ui_matches":ui_match,"ui_total":len(uibase),"bench":rows,"ui":uirows}
(root/"summary.json").write_text(json.dumps(summary,indent=2))
if not all(v["pass"] and v["exact"]==v["total"] and v["ui_exact"] for v in summary.values()) or not all(c==0 for c in status.values()):
    sys.exit("final QC HOLD")
