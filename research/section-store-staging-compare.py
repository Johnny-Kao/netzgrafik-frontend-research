#!/usr/bin/env python3
"""T3: compare pinned submission source against its exact #1615 dependency."""
import json,statistics,sys,re,subprocess
from pathlib import Path
root=Path(sys.argv[1])
status={(m,s):int(c) for m,s,c in (line.split("\t") for line in (root/"status.tsv").read_text().splitlines())}
def records(path,marker):
    result=[]
    for line in path.read_text(errors="replace").splitlines():
        if marker not in line:continue
        result.append(json.JSONDecoder().raw_decode(line.split(marker,1)[1])[0])
    return result
def keyed(path,marker,key):
    return {x[key]:x for x in records(path,marker)}
def bench(m,i):
    return {(x["kind"],x["dataset"],x["name"]):x["value"] for x in records(root/f"{m}-bench-{i}.log","SECTION1421 ")}
modes=("filter1615","staging")
b={m:[bench(m,i) for i in (1,2)] for m in modes}
ref=b["filter1615"][0]
keys=[k for k in ref if k[0] in ("STATE","ORDER","SIZE")]
assert len(keys)==53
summary={"status":{f"{m}/{s}":c for (m,s),c in status.items()},"state_order":{},"snapshots":{},"operations":{},"benchmark":[],"svg":[],"resources":{}}
for m in modes:
    match=sum(all(d.get(k)==ref[k] for d in b[m]) for k in keys)
    summary["state_order"][m]=match
    print(m,"state/order",match,"/53")
    assert match==53
for engine,passes in (("chrome",(1,2)),("firefox",(1,))):
    for phase,marker,total in (("ui","SECTION1421_UI ",15),("probe","SECTION1421_SELECTED ",4)):
        reference=keyed(root/f"filter1615-{engine}-{phase}-1.log",marker,"name")
        assert len(reference)==total,(engine,phase,len(reference))
        for m in modes:
            for i in passes:
                current=keyed(root/f"{m}-{engine}-{phase}-{i}.log",marker,"name")
                if current!=reference:
                    print("DIFF",m,engine,phase,i,[k for k in reference if current.get(k)!=reference[k]])
                    raise AssertionError((m,engine,phase,i))
        summary["snapshots"][f"{engine}/{phase}"]=total
for k in sorted(k for k in ref if k[0]=="BENCH"):
    def med(m):
        return statistics.median([x for d in b[m] for x in d[k]["samples"]])
    a,z=med("filter1615"),med("staging")
    row={"dataset":k[1],"workload":k[2],"operations":ref[k]["operations"],"indexed_ms":a,"staging_ms":z}
    summary["benchmark"].append(row)
    print("BENCH",row)
for engine,passes in (("chrome",(1,2)),("firefox",(1,))):
    calls={m:[keyed(root/f"{m}-{engine}-probe-{i}.log","SECTION1421_CALLS ","name") for i in passes] for m in modes}
    assert len(calls["filter1615"][0])==13
    for k in calls["filter1615"][0]:
        row={}
        for m in modes:
            counts=[c for d in calls[m] for c in d[k]["counts"]]
            times=[x for d in calls[m] for x in d[k]["ms"]]
            row[m]={"min_calls":min(counts),"max_calls":max(counts),"median_ms":statistics.median(times),"samples":times}
            if m=="staging" and k in ("full-svg-selected","full-svg-selected-symmetric"):
                assert all(c==7 for c in counts),(engine,k,counts)
        summary["operations"][f"{engine}/{k}"]=row
        print("OPERATION",engine,k,row)
    for setting in ("default","symmetric","asymmetric","neither"):
        row={"engine":engine,"setting":setting}
        for m in modes:
            samples=[x for i in passes for r in records(root/f"{m}-{engine}-ui-{i}.log","SECTION1421_UI_BENCH ") if r["setting"]==setting for x in r["samples"]]
            assert len(samples)==3*len(passes)
            row[m+"_ms"]=statistics.median(samples)
        summary["svg"].append(row)
        print("SVG",row)
for path in root.glob("*.time"):
    # GNU time measures the whole runner process tree's maximum resident size, not isolated JS heap.
    raw=path.read_text()
    m=re.search(r"Maximum resident set size \(kbytes\):\s*(\d+)",raw)
    if m:summary["resources"][path.stem]={"max_rss_kib":int(m.group(1))}
(root/"summary.json").write_text(json.dumps(summary,indent=2))
failed=[f"{m}/{p}={c}" for (m,p),c in status.items() if c]
if failed:sys.exit("T3 HOLD: "+", ".join(failed))
print("T3 correctness and command status PASS; performance tradeoffs require contributor sign-off")
