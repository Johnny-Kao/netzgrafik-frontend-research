"""Apply one isolated research variant to a disposable checkout of f1a34c7."""
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1])
variant = sys.argv[2]
nodepath = "src/app/services/data/node.service.ts"
sectionpath = "src/app/services/data/trainrunsection.service.ts"
base = "34ce5f7d8ae02e5f0714b7180fb9379622d572e9"
staged = "f1a34c7ce9c73672fef6425d3732359a9370f707"

def original(rev, path):
    return subprocess.check_output(["git", "show", f"{rev}:{path}"], cwd=root, text=True)

def replace(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new, 1)

revision = base if variant == "baseline" else staged
node = original(revision, nodepath)
section = original(revision, sectionpath)
if variant in ("fused", "early", "specialized"):
    # Preserve the snapshot of both endpoint predicates before any mutation.
    node = replace(node, "Number(sourceNode.getFreePortsForTrainrun(trainrun.getId()).length > 1) +\n        Number(targetNode.getFreePortsForTrainrun(trainrun.getId()).length > 1)",
        "Number(this.hasTwoFreePorts(sourceNode, trainrun.getId())) +\n        Number(this.hasTwoFreePorts(targetNode, trainrun.getId()))")
    predicate = """  private hasTwoFreePorts(node: Node, trainrunId: number): boolean {
    return (
      node.getPorts().filter(
        (port) =>
          port.getTrainrunSection().getTrainrunId() === trainrunId &&
          node.getTransitionFromPortId(port.getId()) === undefined,
      ).length > 1
    );
  }

"""
    if variant != "fused":
        predicate = """  private hasTwoFreePorts(node: Node, trainrunId: number): boolean {
    let count = 0;
    for (const port of node.getPorts()) {
      if (
        port.getTrainrunSection().getTrainrunId() === trainrunId &&
        node.getTransitionFromPortId(port.getId()) === undefined &&
        ++count === 2
      ) {
        return true;
      }
    }
    return false;
  }

"""
    node = replace(node, "  nodesUpdated() {", predicate + "  nodesUpdated() {")
    if variant == "specialized":
        begin = node.index("    // A section-local repair uses its existing eligibility rule.")
        end = node.index("\n  private hasTwoFreePorts(", begin)
        node = node[:begin] + """    if (section) {
      if (this.isConditionToAddTransitionFullfilled(sourceNode, section)) {
        this.addTransition(sourceNode, trainrun);
      }
      if (this.isConditionToAddTransitionFullfilled(targetNode, section)) {
        this.addTransition(targetNode, trainrun);
      }
      return;
    }
    const trainrunId = trainrun.getId();
    const sourceNeedsRepair = this.hasTwoFreePorts(sourceNode, trainrunId);
    const targetNeedsRepair = this.hasTwoFreePorts(targetNode, trainrunId);
    if (sourceNeedsRepair) {
      this.addTransition(sourceNode, trainrun);
      this.addTransition(targetNode, trainrun);
    }
    if (targetNeedsRepair) {
      this.addTransition(sourceNode, trainrun);
      this.addTransition(targetNode, trainrun);
    }
  }
""" + node[end:]
elif variant not in ("baseline", "staged"):
    raise ValueError(variant)
(root / nodepath).write_text(node)
(root / sectionpath).write_text(section)
print(variant)
