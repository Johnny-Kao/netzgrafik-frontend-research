#!/usr/bin/env python3
import json,statistics,sys
from pathlib import Path
root=Path(sys.argv[1]); stage=sys.argv[2]
def read(name):
    out={}
    for line in (root/(name+".log")).read_text(errors="replace").splitlines():
        if "FILTER_ORDER_OP " in line:
            row=json.JSONDecoder().raw_decode(line.split("FILTER_ORDER_OP ",1)[1])[0]
            assert row["name"] not in out,(name,row["name"])
            out[row["name"]]=row
    assert len(out)>=20,(name,len(out))
    return out
if stage=="profile":
    a,b=read("A-profile"),read("B-profile")
    assert a.keys()==b.keys(),(a.keys(),b.keys())
    for name in a:
        x,y=a[name]["stats"],b[name]["stats"]
        print(name,json.dumps({"A":x,"B":y},sort_keys=True))
        for stats in (x,y):
            assert stats["mismatches"]==stats["actualErrors"]==stats["referenceErrors"]==0,(name,stats)
        assert x==y,(name,x,y)
    print("LIFECYCLE_PROFILE_EQUIVALENCE",len(a))
else:
    sets={k:read(k) for k in ("A-timing-1","B-timing-1","B-timing-2","A-timing-2")}
    keys=sets["A-timing-1"].keys()
    assert all(v.keys()==keys for v in sets.values())
    for name in keys:
        a=sets["A-timing-1"][name]["ms"]+sets["A-timing-2"][name]["ms"]
        b=sets["B-timing-1"][name]["ms"]+sets["B-timing-2"][name]["ms"]
        print(json.dumps({"operation":name,"A_median_ms":statistics.median(a),"B_median_ms":statistics.median(b),"A_range":[min(a),max(a)],"B_range":[min(b),max(b)]}))
