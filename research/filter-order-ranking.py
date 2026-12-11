#!/usr/bin/env python3
"""Cost proxy on maintainer fixture, rank all 120 fixed orders, preserve symmetry contract."""
import itertools,json,re,statistics,subprocess,sys
from pathlib import Path
SOURCE=Path("src/app/services/ui/filter.service.ts")
PROBE=Path("src/app/view/editor-main-view/data-views/section-store-call-frequency.research.spec.ts")
# Mask counts verified against A-profile.log in artifact 16472450868.
MASKS={"11111":2747546,"11011":39610,"10111":18440,"11101":12010,"11110":12010}
NAMES=["label","frequency","category","time-category","direction"]
A=(0,1,2,3,4)
B=(1,2,3,4,0)
BASE="59d18512da0d06ddded83e481054b09f35bc0a69"
def gen(mode):
    subprocess.run([sys.executable,"research/filter-order-lifecycle-probe.py",mode],check=True)
def readlog(path,marker):
    out=[]
    for line in Path(path).read_text(errors="replace").splitlines():
        if marker in line:
            out.append(json.JSONDecoder().raw_decode(line.split(marker,1)[1])[0])
    return out
def costprobe():
    gen("timing")
    s=PROBE.read_text()
    start=s.index('    await measure("load"')
    end=s.index('  },240000);',start)
    s=s[:start]+'''    dataService.loadNetzgrafikDto(structuredClone(dto));
    const trains=trainrunService.getTrainruns();
    expect(trains.length).toBe(46);
    const checks=[
      (train:Trainrun)=>filterService["checkFilterTrainrunLabels"](train.getLabelIds()),
      (train:Trainrun)=>filterService.isFilterTrainrunFrequencyEnabled(train.getTrainrunFrequency()),
      (train:Trainrun)=>filterService.isFilterTrainrunCategoryEnabled(train.getTrainrunCategory()),
      (train:Trainrun)=>filterService.isFilterTrainrunTimeCategoryEnabled(train.getTrainrunTimeCategory()),
      (train:Trainrun)=>filterService.isFilterDirectionEnabled(train.getDirection()),
    ];
    const samples:number[][]=checks.map((): number[] => []);
    let sink=0;
    const measureCheck=(index:number,loops:number)=>{
      const check=checks[index];
      let count=0;
      const start=performance.now();
      for(let i=0;i<loops;i++)for(const train of trains)count+=Number(check(train));
      sink+=count;
      return (performance.now()-start)*1000000/(loops*trains.length);
    };
    for(let round=0;round<7;round++){
      for(let j=0;j<checks.length;j++){
        const index=(j+round)%checks.length;
        measureCheck(index,300);
        samples[index].push(measureCheck(index,4000));
      }
      await new Promise<void>(resolve=>setTimeout(resolve,500));
    }
    console.log("FILTER_ORDER_COST "+JSON.stringify({samples,sink,trainruns:trains.length}));
    expect(sink).toBeGreaterThan(0);
'''+s[end:]
    PROBE.write_text(s)
def rank(log,outdir):
    records=readlog(log,"FILTER_ORDER_COST ")
    assert len(records)==1,records
    samples=records[0]["samples"]
    assert len(samples)==5 and all(len(x)==7 and min(x)>0 for x in samples)
    costs=[statistics.median(x) for x in samples]
    def score(order,weights=costs):
        total=0
        for mask,n in MASKS.items():
            for idx in order:
                total+=n*weights[idx]
                if mask[idx]=="0":break
        return total
    orders=list(itertools.permutations(range(5)))
    rows=sorted(orders,key=lambda o:(score(o),o))
    # C: measured best distinct order. D: equal-cost robustness alternative.
    c=next(o for o in rows if o not in (A,B))
    equal=sorted(orders,key=lambda o:(score(o,[1]*5),score(o),o))
    d=next(o for o in equal if o not in (A,B,c))
    variants={"A":A,"B":B,"C":c,"D":d}
    outdir=Path(outdir)
    result={"cost_proxy_ns":dict(zip(NAMES,costs)),"masks":MASKS,
      "rankings":[{"order":[NAMES[i] for i in o],"proxy_ns":score(o),
        "equal_cost_checks":score(o,[1]*5)} for o in rows],
      "variants":{k:{"order":[NAMES[i] for i in o],"proxy_ns":score(o),
      "relative_to_A_pct":(score(o)/score(A)-1)*100} for k,o in variants.items()}}
    (outdir/"ranking.json").write_text(json.dumps(result,indent=2))
    print(json.dumps({"cost_proxy_ns":result["cost_proxy_ns"],"variants":result["variants"]},indent=2))
    base=subprocess.check_output(["git","show",BASE+":"+str(SOURCE)],text=True)
    m=re.search(r"    if \(\n((?:      !this\.[^\n]+\n){5})    \) \{\n      return false;\n    \}\n\n    const symmetry",base)
    assert m,"unexpected exact #1615 block"
    terms=[line.strip().removesuffix(" ||") for line in m.group(1).splitlines()]
    assert len(terms)==5 and "checkFilterTrainrunLabels" in terms[0]
    for name,order in variants.items():
        ordered="\n".join("      "+terms[i]+(" ||" if j<4 else "") for j,i in enumerate(order))+"\n"
        candidate=base[:m.start(1)]+ordered+base[m.end(1):]
        (outdir/(name+".ts")).write_text(candidate)
    # Verify both original and Adrian production blobs against pinned sources before comparison.
    assert (outdir/"A.ts").read_text()==base
    expected=subprocess.check_output(["git","show","2fabae4c2b5817fe7b7bb4e469f82a2ed5c97269:"+str(SOURCE)],text=True)
    assert (outdir/"B.ts").read_text()==expected
def profile(root):
    root=Path(root)
    ref={x["name"]:x["stats"] for x in readlog(root/"A-profile.log","FILTER_ORDER_OP ")}
    assert len(ref)==27,len(ref)
    for variant in "ABCD":
        actual={x["name"]:x["stats"] for x in readlog(root/(variant+"-profile.log"),"FILTER_ORDER_OP ")}
        assert actual==ref,(variant,[n for n in ref if ref[n]!=actual.get(n)])
        assert all(x["mismatches"]==x["actualErrors"]==x["referenceErrors"]==x["invalidInputs"]==x["latentErrors"]==0 for x in actual.values()),variant
    print("PROFILE_EQUIVALENCE=4x27; filter calls per variant",sum(x["calls"] for x in ref.values()))
def timing(root):
    root=Path(root)
    series={}
    for v in "ABCD":
        records=[readlog(root/(v+"-timing-"+str(i)+".log"),"FILTER_ORDER_OP ") for i in (1,2)]
        assert all(len(r)==26 for r in records),(v,[len(r) for r in records])
        series[v]={x["name"]:x["ms"]+next(y["ms"] for y in records[1] if y["name"]==x["name"]) for x in records[0]}
    keys=series["A"].keys()
    assert all(s.keys()==keys for s in series.values())
    output={}
    for op in keys:
        output[op]={v:{"median_ms":statistics.median(series[v][op]),"min_ms":min(series[v][op]),"max_ms":max(series[v][op])} for v in "ABCD"}
        print(op,json.dumps(output[op]))
    (root/"operation-timing.json").write_text(json.dumps(output,indent=2))
    print("TIMING_COMPLETE 4x26 operations, two mirrored passes")
if sys.argv[1]=="cost":costprobe()
elif sys.argv[1]=="rank":rank(*sys.argv[2:])
elif sys.argv[1]=="profile":profile(sys.argv[2])
elif sys.argv[1]=="timing":timing(sys.argv[2])
else:raise ValueError(sys.argv[1])
