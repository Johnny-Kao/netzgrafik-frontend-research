#!/usr/bin/env python3
import json, re, statistics, sys
from pathlib import Path
root=Path(sys.argv[1])
modes=["baseline","indexed-noop","array","binary-section","binary-trainrun","group-map","section-map"]
status={}
for line in (root/"status.tsv").read_text().splitlines():
    mode,stage,code=line.split("\t")
    status[mode,stage]=int(code)
def load(mode,run):
    records={}
    path=root/f"{mode}-bench-{run}.log"
    if not path.exists(): return records
    for line in path.read_text(errors="replace").splitlines():
        marker="SECTION1421 "
        if marker not in line: continue
        try: x=json.JSONDecoder().raw_decode(line.split(marker,1)[1])[0]
        except (ValueError,TypeError): continue
        records[x["kind"],x["dataset"],x["name"]]=x["value"]
    return records
runs={m:[load(m,1),load(m,2)] for m in modes}
base=runs["baseline"]
keys={k for k in base[0] if k[0] in ("SIZE","STATE","ORDER")}
bench_keys={k for k in base[0] if k[0]=="BENCH"}
if not keys or not bench_keys or status.get(("baseline","native"))!=0 or any(status.get(("baseline",f"bench-{r}"))!=0 for r in (1,2)):
    sys.exit("BASELINE OR HARNESS INVALID")
base_stable=all(base[0].get(k)==base[1].get(k) for k in keys)
print("BASELINE STATE/ORDER REPEATABLE:",base_stable)
print("Records: state/order/size",len(keys),"benchmark workloads",len(bench_keys))
if not base_stable:
    for k in sorted(keys):
        if base[0].get(k)!=base[1].get(k):print("BASELINE_DRIFT",k,base[0].get(k),base[1].get(k))
summary={}
for m in modes:
    r=runs[m]
    ok_native=status.get((m,"native"))==0
    ok_bench=all(status.get((m,f"bench-{i}"))==0 for i in (1,2))
    state=[k for k in keys if k[0]!="ORDER" and all(v.get(k)==base[0].get(k) for v in r)]
    order=[k for k in keys if k[0]=="ORDER" and all(v.get(k)==base[0].get(k) for v in r)]
    expected_state=sum(k[0]!="ORDER" for k in keys)
    expected_order=sum(k[0]=="ORDER" for k in keys)
    exact=base_stable and ok_native and ok_bench and len(state)==expected_state and len(order)==expected_order
    print(f"\n{m}: native={'PASS' if ok_native else 'FAIL'} bench={'PASS' if ok_bench else 'FAIL'} state={len(state)}/{expected_state} order={len(order)}/{expected_order} exact={'PASS' if exact else 'HOLD'}")
    for k in sorted(keys):
        if k not in state and k not in order: print("DIFF",k,[v.get(k) for v in r],"baseline",base[0].get(k))
    rows=[]
    for k in sorted(bench_keys):
        if not all(k in d for d in base+r):continue
        a=[x for d in base for x in d[k]["samples"]]
        b=[x for d in r for x in d[k]["samples"]]
        aa=statistics.median(a);bb=statistics.median(b)
        pct=(bb/aa-1)*100 if aa else None
        print(f"  {k[1]:14s} {k[2]:20s} {aa:10.3f} -> {bb:10.3f} ms  "+(f"{pct:+8.2f}%" if pct is not None else "below timing resolution"))
        rows.append({"dataset":k[1],"workload":k[2],"operations":base[0][k]["operations"],"baseline_ms":aa,"candidate_ms":bb,"change_percent":pct,"baseline_samples":a,"candidate_samples":b})
    summary[m]={"native_pass":ok_native,"bench_pass":ok_bench,"state_matches":len(state),"state_total":expected_state,"order_matches":len(order),"order_total":expected_order,"exact":exact,"benchmarks":rows}
(root/"summary.json").write_text(json.dumps(summary,indent=2))
# Candidate failures are useful screening results, not a failure of the research harness.
