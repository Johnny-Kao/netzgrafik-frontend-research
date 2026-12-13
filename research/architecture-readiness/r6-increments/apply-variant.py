"""Build independent R6 candidates from the existing R5 evidence, on pinned upstream only."""
from pathlib import Path
import sys
import subprocess
root=Path(__file__).resolve().parents[1]
variant=sys.argv[1]
assert variant in {"baseline","viewport","od","section","styles","combined"}
param=(root/"r5-parameter/apply-prototype.py").read_text()
split='edit("src/app/services/analytics/origin-destination/components/origin-destination.service.ts", ['
assert param.count(split)==1
section,od=param.split(split)
if variant in ("section","combined"):
    exec(compile(section,"R5 section-only prototype","exec"))
if variant in ("od","combined"):
    helper=section[:section.index('edit("src/app/services/data/trainrun.service.ts"')]
    exec(compile(helper+split+od,"R5 OD-only prototype","exec"))
if variant in ("viewport","combined"):
    subprocess.run([sys.executable,str(root/"r5-batch/apply-boundaries.py"),"viewport"],check=True)
if variant in ("styles","combined"):
    subprocess.run([sys.executable,str(root/"r5-batch/apply-boundaries.py"),"styles"],check=True)
    p=Path("src/app/services/data/data.service.ts")
    s=p.read_text()
    def once(old,new):
        global s
        assert s.count(old)==1,old
        s=s.replace(old,new,1)
    # The setting describes this service instance, not one individual reload.
    once("  loadNetzgrafikDto(netzgrafikDto: NetzgrafikDto, preview = false, installPresentationStyles = true) {",
         "  private installPresentationStyles = true;\n\n  loadNetzgrafikDto(netzgrafikDto: NetzgrafikDto, preview = false, installPresentationStyles = this.installPresentationStyles) {\n    this.installPresentationStyles = installPresentationStyles;")
    once("  initializeDataServices(installPresentationStyles = true) {",
         "  initializeDataServices(installPresentationStyles = this.installPresentationStyles) {")
    p.write_text(s)
expected={"baseline":0,"viewport":2,"od":1,"section":2,"styles":2,"combined":7}
changed=subprocess.check_output(["git","diff","--name-only","--","src"],text=True).splitlines()
assert len(changed)==expected[variant],(variant,changed)
print("R6_PATCH",variant,changed)
