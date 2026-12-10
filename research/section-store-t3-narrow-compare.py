#!/usr/bin/env python3
"""Pairwise correctness and performance comparison; #1522 changes key format intentionally."""
import json,sys,statistics
from pathlib import Path
root=Path(sys.argv[1])
status={(m,p):int(c) for m,p,c in (l.split("\t") for l in (root/"status.tsv").read_text().splitlines())}
pairs=(("indexed","narrow"),)
def read(p,marker,key):
    return {x[key]:x for l in p.read_text(errors="replace").splitlines() if marker in l for x in [json.JSONDecoder().raw_decode(l.split(marker,1)[1])[0]]}
summary={}
for a,b in pairs:
    row={"snapshots":{},"operations":{},"resource":{}}
    for engine,passes in (("chrome",(1,2)),("firefox",(1,))):
        for marker,n in (("SECTION1421_UI ",15),("SECTION1421_SELECTED ",4)):
            ref=read(root/f"{a}-{engine}-ui-1.log",marker,"name")
            assert len(ref)==n,(a,engine,marker,len(ref))
            for m in (a,b):
                for i in passes:
                    actual=read(root/f"{m}-{engine}-ui-{i}.log",marker,"name")
                    assert actual==ref,(m,engine,i,marker,[k for k in ref if actual.get(k)!=ref[k]])
            row["snapshots"][engine+"/"+marker.strip()]=n
        allops={m:[read(root/f"{m}-{engine}-ui-{i}.log","SECTION1421_CALLS ","name") for i in passes] for m in (a,b)}
        assert len(allops[a][0])==13
        for op in allops[a][0]:
            r={}
            for m in (a,b):
                counts=[v for x in allops[m] for v in x[op]["counts"]]
                samples=[v for x in allops[m] for v in x[op]["ms"]]
                r[m]={"calls_min":min(counts),"calls_max":max(counts),"median_ms":statistics.median(samples)}
            row["operations"][engine+"/"+op]=r
            print(a,b,engine,op,r)
        if a=="ported":
            for m in (a,b):
                r=row["operations"][engine+"/full-svg-selected"][m]
                assert r["calls_min"]==r["calls_max"]==7,(engine,m,r)
            r=row["operations"][engine+"/full-svg-selected-symmetric"][b]
            assert r["calls_min"]==r["calls_max"]==7,(engine,b,r)
    def q(xs,p):
        s=sorted(xs);pos=(len(s)-1)*p;i=int(pos)
        return s[i]+(s[min(i+1,len(s)-1)]-s[i])*(pos-i)
    res={m:[{x["name"]:x for x in json.loads((root/f"{m}-resource-{i}"/"metrics.json").read_text())} for i in (1,2)] for m in (a,b)}
    assert len(res[a][0])==10
    for name in res[a][0]:
        r={}
        for m in (a,b):
            phases=[x[name] for x in res[m]]
            samples=sum((x["samples"] for x in phases),[])
            r[m]={"n":len(samples),"p50_ms":q(samples,.5),"p95_ms":q(samples,.95),"p99_ms":q(samples,.99),"cpu_ms_per_op":sum(x["taskCpuMs"] for x in phases)/len(samples),"retained_mib":statistics.median(x["retainedHeapBytes"] for x in phases)/1048576,"peak_sample_mib":max(x["peakSampleHeapBytes"] for x in phases)/1048576,"minor_gc":sum(x["gc"]["minor"] for x in phases),"major_gc":sum(x["gc"]["major"] for x in phases),"edges":[x["edges"] for x in phases]}
        assert r[a]["edges"]==r[b]["edges"],(name,r)
        row["resource"][name]=r
        print(a,b,"RESOURCE",name,r)
    summary[a+"-vs-"+b]=row
(root/"summary.json").write_text(json.dumps(summary,indent=2))
for a,b in pairs:
    for m in (a,b):
        for phase in ("chrome-native","firefox-native","chrome-ui-1","chrome-ui-2","firefox-ui-1","resource-1","resource-2","null","lint","format"):
            assert status.get((m,phase))==0,(m,phase,status.get((m,phase)))
for phase in ("native","build","standalone","demo","docker","commitlint-install","commitlint"):
    assert status.get(("narrow",phase))==0,(phase,status)
assert all(c==0 for c in status.values()),status
print("PASS paired native and SVG equivalence; resource tradeoffs require review")
