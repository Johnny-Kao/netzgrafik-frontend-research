"""Adapt the actual R5 no-DOM harness without using parameter APIs in the styles-only variant."""
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]
s=(root/"r5-combined/headless-handoff.ts").read_text()
if sys.argv[1]=="styles":
    start=s.index('  stage="explicit OD query";')
    end=s.index('  // Characterize whether the existing UndoService')
    s=s[:start]+'''  stage="native OD and reload";
  const od=new OriginDestinationService(node,data,train);
  const rows=od.originDestinationData();
  if(!rows.some(r=>r.found))throw Error("Empty OD control");
  const original=JSON.stringify(data.getNetzgrafikDto());
  data.loadNetzgrafikDto(JSON.parse(original));
  if(JSON.stringify(od.originDestinationData())!==JSON.stringify(rows))throw Error("OD reload mismatch");
  console.log("R6_STYLES_NODE "+JSON.stringify({noDocument:true,nativeOD:true,reload:true}));
'''+s[end:]
old='if(!(error instanceof ReferenceError)||!/document|CSSStyleSheet/.test(error.message))throw error;'
assert s.count(old)==1
s=s.replace(old,'throw error; // R6 requires the previously blocked Undo path to succeed.')
Path("r6-no-browser.ts").write_text(s)
