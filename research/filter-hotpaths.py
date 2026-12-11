#!/usr/bin/env python3
"""Compare scoped FilterService hot paths against exact #1615; no cross-call cache."""
import json,statistics,subprocess,sys
from pathlib import Path
src=Path("src/app/services/ui/filter.service.ts")
probe=Path("src/app/view/editor-main-view/data-views/section-store-call-frequency.research.spec.ts")
base="59d18512da0d06ddded83e481054b09f35bc0a69"
def replace(s,a,b):
    assert s.count(a)==1,(a,s.count(a))
    return s.replace(a,b,1)
def candidates(root):
    a=subprocess.check_output(["git","show",base+":"+str(src)],text=True)
    start=a.index("  isJunctionNode(node: Node): boolean {")
    end=a.index("\n  isNodeVisible",start)
    b=a[:start]+'''  isJunctionNode(node: Node): boolean {
    const ports = node.getPorts();
    if (ports.length <= 2) return false;
    const oppNodes = new Set<number>();

    for (const p of ports) {
      const section = p.getTrainrunSection();
      const oppNode = node.getOppositeNode(section);
      if (oppNode === undefined || oppNodes.has(oppNode.getId())) continue;
      if (!this.filterTrainrun(section.getTrainrun())) continue;

      oppNodes.add(oppNode.getId());
      if (oppNodes.size > 2) return true;
    }

    return false;
  }
'''+a[end:]
    c=replace(a,"""    const oppNodes = new Set<number>();

    for (const p of node.getPorts()) {""","""    const oppNodes = new Set<number>();
    const visible = new Map<Trainrun, boolean>();

    for (const p of node.getPorts()) {""")
    c=replace(c,"      if (!this.filterTrainrun(trainrun)) continue;","""      let allowed = visible.get(trainrun);
      if (allowed === undefined) {
        allowed = this.filterTrainrun(trainrun);
        visible.set(trainrun, allowed);
      }
      if (!allowed) continue;""")
    d=replace(b,"""    const filterSourceNode = this.checkFilterNode(trainrunSection.getSourceNode());
    const filterTragetNode = this.checkFilterNode(trainrunSection.getTargetNode());
    return (
      this.filterTrainrun(trainrunSection.getTrainrun()) && (filterSourceNode || filterTragetNode)
    );""","""    return (
      (this.checkFilterNode(trainrunSection.getSourceNode()) ||
        this.checkFilterNode(trainrunSection.getTargetNode())) &&
      this.filterTrainrun(trainrunSection.getTrainrun())
    );""")
    d=replace(d,"""    if (!this.checkFilterNode(node)) {
      return true;
    }

    if (!this.isFilteringAllNonStopNodes()) {""","""    if (!this.isFilteringAllNonStopNodes()) {
      return true;
    }

    if (!this.checkFilterNode(node)) {""")
    d=replace(d,"""    let retVal = false;
    node.getPorts().forEach((p: Port) => {
      retVal = retVal || this.filterTrainrun(p.getTrainrunSection().getTrainrun());
    });
    return retVal;""","""    return node.getPorts().some((p: Port) => this.filterTrainrun(p.getTrainrunSection().getTrainrun()));""")
    for name,s in zip("ABCD",(a,b,c,d)):
        (root/(name+".ts")).write_text(s)
def generate(mode):
    subprocess.run([sys.executable,"research/filter-order-lifecycle-probe.py","timing"],check=True)
    s=probe.read_text()
    if mode=="profile":
        s=replace(s,"  let layout: AutoLayoutService;",'''  let layout: AutoLayoutService;
  type Entry = {calls:number, yes:number, hash:number};
  const fresh = (): Record<string,Entry> => ({});
  let stats = fresh();''')
        s=replace(s,"    controller.init();",'''    stats=fresh();
    const count = (name:string, value:boolean, id:number): boolean => {
      const e=stats[name] || (stats[name]={calls:0,yes:0,hash:2166136261});
      e.calls++;
      e.yes+=Number(value);
      e.hash=Math.imul(e.hash^id,16777619);
      e.hash=Math.imul(e.hash^Number(value),16777619);
      return value;
    };
    const trainrun=filterService.filterTrainrun.bind(filterService);
    const junction=filterService.isJunctionNode.bind(filterService);
    const section=filterService.filterTrainrunsection.bind(filterService);
    const node=filterService.filterNode.bind(filterService);
    const empty=filterService.checkFilterEmptyNode.bind(filterService);
    const nonStop=filterService.checkFilterNonStopNode.bind(filterService);
    const nodeLabel=filterService.checkFilterNode.bind(filterService);
    spyOn(filterService,"filterTrainrun").and.callFake(t=>count("trainrun",trainrun(t),t.getId()));
    spyOn(filterService,"isJunctionNode").and.callFake(n=>count("junction",junction(n),n.getId()));
    spyOn(filterService,"filterTrainrunsection").and.callFake(t=>count("section",section(t),t.getId()));
    spyOn(filterService,"filterNode").and.callFake(n=>count("node",node(n),n.getId()));
    spyOn(filterService,"checkFilterEmptyNode").and.callFake(n=>count("empty",empty(n),n.getId()));
    spyOn(filterService,"checkFilterNonStopNode").and.callFake(n=>count("nonStop",nonStop(n),n.getId()));
    spyOn(filterService,"checkFilterNode").and.callFake(n=>count("nodeLabel",nodeLabel(n),n.getId()));
    controller.init();''')
        s=replace(s,"    const dto=maintainer as NetzgrafikDto;",'''    console.log("HOTPATH_OP "+JSON.stringify({name:"controller-init",stats,ms:[]}));
    const dto=maintainer as NetzgrafikDto;''')
        s=replace(s,"      const ms:number[]=[];","      stats=fresh();\n      const ms:number[]=[];")
        s=replace(s,'console.log("FILTER_ORDER_OP "+JSON.stringify({name,stats:null,ms}));','console.log("HOTPATH_OP "+JSON.stringify({name,stats,ms}));')
    else:
        s=replace(s,'console.log("FILTER_ORDER_OP "','console.log("HOTPATH_OP "')
    # Include native hide-empty/non-stop cases, actual node label selection when present.
    s=replace(s,'    await measure("toggle-symmetry",()=>{filterService.disableFilterSymmetry(false);filterService.resetFilterSymmetry();});','''    await measure("toggle-symmetry",()=>{filterService.disableFilterSymmetry(false);filterService.resetFilterSymmetry();});
    await measure("hide-empty",()=>{filterService.enableFilterAllEmptyNodes();filterService.disableFilterAllEmptyNodes();});
    await measure("hide-nonstop",()=>{filterService.enableFilterAllNonStopNodes();filterService.disableFilterAllNonStopNodes();});
    const taggedNode=nodeService.getNodes().find(n=>n.getLabelIds().length>0);
    if(taggedNode) {
      await measure("toggle-node-label",()=>{filterService.setFilterNodeLabels([taggedNode.getLabelIds()[0]]);filterService.clearFilterNodeLabels();});
    }''')
    probe.write_text(s)
def read(root,name):
    out={}
    for line in (root/(name+".log")).read_text(errors="replace").splitlines():
        if "HOTPATH_OP " in line:
            x=json.JSONDecoder().raw_decode(line.split("HOTPATH_OP ",1)[1])[0]
            assert x["name"] not in out
            out[x["name"]]=x
    assert len(out)>=27,(name,len(out))
    return out
def compare(root,mode):
    if mode=="profile":
        rows={v:read(root,v+"-profile") for v in "ABCD"}
        assert all(x.keys()==rows["A"].keys() for x in rows.values())
        for op in rows["A"]:
            # Public decision sequence must be equal even as internal predicate counts change.
            a=rows["A"][op]["stats"]
            for v in "BCD":
                b=rows[v][op]["stats"]
                for key in ("junction","section","node","empty","nonStop"):
                    assert a.get(key)==b.get(key),(op,v,key,a.get(key),b.get(key))
            print(op,json.dumps({v:{k:x["calls"] for k,x in rows[v][op]["stats"].items()} for v in rows}))
        (root/"profile.json").write_text(json.dumps(rows,indent=2))
        print("PUBLIC_DECISION_EQUIVALENCE",4*len(rows["A"]))
    else:
        rows={v:[read(root,v+"-timing-"+str(i)) for i in (1,2)] for v in "ABCD"}
        keys=rows["A"][0].keys()
        assert all(x.keys()==keys for rr in rows.values() for x in rr)
        out={}
        for op in keys:
            out[op]={}
            for v,rr in rows.items():
                t=rr[0][op]["ms"]+rr[1][op]["ms"]
                out[op][v]={"median_ms":statistics.median(t),"min_ms":min(t),"max_ms":max(t)}
            print(op,json.dumps(out[op]))
        (root/"timing.json").write_text(json.dumps(out,indent=2))
if sys.argv[1]=="candidates":candidates(Path(sys.argv[2]))
elif sys.argv[1]=="generate":generate(sys.argv[2])
elif sys.argv[1]=="compare":compare(Path(sys.argv[2]),sys.argv[3])
else:raise ValueError(sys.argv[1])
