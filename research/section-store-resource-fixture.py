#!/usr/bin/env python3
"""Scale the valid maintainer graph without altering per-train topology."""
import copy,json,sys
from pathlib import Path
source=Path(sys.argv[1]);dest=Path(sys.argv[2])
d=json.loads(source.read_text())
assert len(d["nodes"])==102 and len(d["trainrunSections"])==408 and len(d["trainruns"])==46
assert not d["labels"] and not d["labelGroups"] and not d["freeFloatingTexts"]
assert not any(n["connections"] for n in d["nodes"])
result=copy.deepcopy(d)
for k in ("nodes","trainrunSections","trainruns","resources"):result[k]=[]
span=max(n["positionX"] for n in d["nodes"])-min(n["positionX"] for n in d["nodes"])+2000
for i in range(4):
    a=copy.deepcopy(d);offset=i*100000;dx=i*span
    for n in a["nodes"]:
        n["id"]+=offset
        n["resourceId"]+=offset
        n["positionX"]+=dx
        if i:n["betriebspunktName"]+=f"_{i}";n["fullName"]+=f"_{i}"
        for p in n["ports"]:
            p["id"]+=offset;p["trainrunSectionId"]+=offset
        for t in n["transitions"]:
            t["id"]+=offset;t["port1Id"]+=offset;t["port2Id"]+=offset
    for s in a["trainrunSections"]:
        for k in ("id","sourceNodeId","targetNodeId","sourcePortId","targetPortId","trainrunId"):s[k]+=offset
        assert s["resourceId"]==0
        for v in s["path"]["path"]:v["x"]+=dx
        for v in s["path"]["textPositions"].values():v["x"]+=dx
    for t in a["trainruns"]:
        t["id"]+=offset
        if i:t["name"]+=f"_{i}"
    for r in a["resources"]:r["id"]+=offset
    for k in ("nodes","trainrunSections","trainruns","resources"):result[k].extend(a[k])
nodes={n["id"]:n for n in result["nodes"]};sections={s["id"]:s for s in result["trainrunSections"]};trains={t["id"] for t in result["trainruns"]}
assert len(nodes)==408 and len(sections)==1632 and len(trains)==184
ports={p["id"]:(n["id"],p["trainrunSectionId"]) for n in nodes.values() for p in n["ports"]}
assert len(ports)==3264
for s in sections.values():
    assert s["trainrunId"] in trains
    for end in ("source","target"):assert ports[s[end+"PortId"]]==(s[end+"NodeId"],s["id"])
for n in nodes.values():
    for t in n["transitions"]:
        assert ports[t["port1Id"]][0]==n["id"]==ports[t["port2Id"]][0]
dest.write_text(json.dumps(result,separators=(",",":")))
print("valid remapped fixture:",len(nodes),len(sections),len(trains))
