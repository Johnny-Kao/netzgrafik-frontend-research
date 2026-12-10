"""Check the native equivalence records and report timing, without a timing gate."""
import json
import re
import statistics
import sys
from pathlib import Path

root = Path(sys.argv[1])
keys = {
    "NATIVE_SNAPSHOT": ("fixture", "removed"),
    "MERGE": ("scenario",),
    "SEQUENCE": ("fixture", "order", "step"),
    "STRESS": ("mode", "count"),
    "EVENTS": ("fixture", "removed"),
    "BENCH": ("size", "mode"),
}
expected = {"NATIVE_SNAPSHOT": 27, "MERGE": 3, "SEQUENCE": 96, "STRESS": 12, "EVENTS": 14, "BENCH": 4}
pattern = re.compile(r"'RESEARCH_885_(NATIVE_SNAPSHOT|MERGE|SEQUENCE|STRESS|EVENTS|BENCH)', '(.*)'")
variants = ("baseline-1", "candidate-1", "candidate-2", "baseline-2")
records = {}
for name in variants:
    data = {k: {} for k in keys}
    for line in (root / f"{name}.log").read_text().splitlines():
        match = pattern.search(line)
        if match:
            kind, payload = match.groups()
            obj = json.loads(payload)
            key = tuple(obj[field] for field in keys[kind])
            assert key not in data[kind], (name, kind, key)
            data[kind][key] = obj
    assert {k: len(v) for k, v in data.items()} == expected, (name, {k: len(v) for k, v in data.items()})
    records[name] = data
for kind in keys:
    if kind != "BENCH":
        assert all(records[name][kind] == records["baseline-1"][kind] for name in variants), kind
        print(f"{kind}: {expected[kind]}/{expected[kind]} identical across all four runs")
print("TOTAL_EQUIVALENCE=152/152")
for key in sorted(records["baseline-1"]["BENCH"]):
    b = [x for name in ("baseline-1", "baseline-2") for x in records[name]["BENCH"][key]["samples"]]
    c = [x for name in ("candidate-1", "candidate-2") for x in records[name]["BENCH"][key]["samples"]]
    assert len(b) == len(c) == 14
    bm, cm = statistics.median(b), statistics.median(c)
    print(f"{key}: {bm:.2f} -> {cm:.2f} ms ({(cm/bm-1)*100:+.2f}%), 20000 iterations/sample; baseline={b}, candidate={c}")
