#!/usr/bin/env python3
"""Generate native comparison probes supporting both immediate and #1522 microtask rendering."""
import subprocess,re
from pathlib import Path
directory=Path("src/app/view/editor-main-view/data-views")
subprocess.run(["python3","research/section-store-selection-probe.py","filter1615"],check=True)
p=directory/"section-store-call-frequency.research.spec.ts"
s=p.read_text()
s=s.replace('it("counts native grouped queries during representative operations", () => {','it("counts native grouped queries during representative operations", async () => {')
s=s.replace('    const measure=(name:string,fn:()=>unknown,repeats=5)=>{','    const measure=async(name:string,fn:()=>unknown,repeats=5)=>{')
s=s.replace('        fn();\n        ms.push','        fn();\n        await Promise.resolve();\n        await Promise.resolve();\n        ms.push')
s=re.sub(r'(?m)^(\s*)measure\(',r'\1await measure(',s)
s=s.replace('    snapshot("changed-selection");','    await Promise.resolve();\n    await Promise.resolve();\n    snapshot("changed-selection");').replace('    snapshot("unselected");','    await Promise.resolve();\n    await Promise.resolve();\n    snapshot("unselected");')
p.write_text(s)
subprocess.run(["python3","research/section-store-final-ui.py"],check=True)
p=directory/"section-store-final.research.spec.ts";s=p.read_text()
i=s.index('  it("renders the live graph')
head,tail=s[:i],s[i:]
tail=tail.replace('", () => {','", async () => {\n    await Promise.resolve();\n    await Promise.resolve();')
tail=re.sub(r'(?m)^(\s*)(dataService.loadNetzgrafikDto\(structuredClone\(dto\)\);)',r'\1\2\n\1await Promise.resolve();\n\1await Promise.resolve();',tail)
tail=re.sub(r'(?m)^(\s*)(viewport.onViewportChangeUpdateRendering\(false\);|editorView.onViewboxChanged\(vb\);)',r'\1\2\n\1await Promise.resolve();\n\1await Promise.resolve();',tail)
p.write_text(head+tail)
# Resource probe uses identical main-thread instrumentation and flushes viewport microtasks
# before its elapsed-time sample; this avoids comparing scheduled work to completed work.
subprocess.run(["python3","research/section-store-resource-probe.py"],check=True)
p=directory/"section-store-resource.research.spec.ts";s=p.read_text()
s=s.replace("fn(i);layout();await pause();","fn(i);await Promise.resolve();await Promise.resolve();layout();await pause();")
s=s.replace("        fn(i);layout();","        fn(i);await Promise.resolve();await Promise.resolve();layout();")
p.write_text(s)
# Resource generator deletes the UI spec, so regenerate the async variant.
(directory/"section-store-final.research.spec.ts").write_text(head+tail)
