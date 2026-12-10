#!/usr/bin/env python3
"""Verify exact Staging source, allowing only four documented comments and one added spec."""
import subprocess,sys
from pathlib import Path
stage=Path(sys.argv[1])
base="34ce5f7d8ae02e5f0714b7180fb9379622d572e9"
parent="7e15bd0df2b27e307b007ccebcc90b56f2430cd8"
head="717f04d1646f7755be99d0755d70428fedcb2d7a"
def git(repo,*args):
    return subprocess.check_output(["git","-C",str(repo),*args],text=True)
assert git(stage,"rev-parse","HEAD").strip()==head
assert git(stage,"rev-list","--count",parent+"..HEAD").strip()=="2"
comments={
"src/app/models/trainrunsection.model.ts":"  /** Updates the trainrun reference and its serialized ID together. */\n",
"src/app/services/data/trainrunsection.service.ts":"  /** Returns a fresh array of matching sections in store order. */\n",
"src/app/view/editor-main-view/data-views/trainrunSectionViewObject.ts":"  /** Generates a view key using the selection and connections from the current rendering pass. */\n",
"src/app/view/editor-main-view/data-views/trainrunsections.view.ts":"  /** Creates view objects using a shared selection and connected trainrun list for this pass. */\n",
}
extra="src/app/services/data/trainrunsection.service.spec.ts"
expected=set(git(".","diff","--name-only","--","src/app").splitlines())
actual=set(git(stage,"diff","--name-only",base,"HEAD").splitlines())
assert actual==expected|{extra},(actual,expected)
assert len(expected)==13 and len(actual)==14
for file in sorted(expected):
    research=Path(file).read_text()
    candidate=(stage/file).read_text()
    if file in comments:
        assert candidate.count(comments[file])==1
        candidate=candidate.replace(comments[file],"",1)
    assert research==candidate,file
    print("MATCH",file,"documentation only" if file in comments else "exact")
assert "returns current trainrun membership in store order without sharing the result array" in (stage/extra).read_text()
print("PASS: 13 selected Research files match (4 comment-only differences); 1 additional native regression file")
