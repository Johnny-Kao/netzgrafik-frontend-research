"""Compare five exact variants; reject changed native behavior."""
import json
import re
import statistics
import sys
from pathlib import Path

root = Path(sys.argv[1])
keys = {"NATIVE_SNAPSHOT": ("fixture", "removed"), "MERGE": ("scenario",),
        "SEQUENCE": ("fixture", "order", "step"), "STRESS": ("mode", "count"),
        "EVENTS": ("fixture", "removed"), "BENCH": ("size", "mode")}
expected = {"NATIVE_SNAPSHOT": 27, "MERGE": 3, "SEQUENCE": 96, "STRESS": 12, "EVENTS": 14, "BENCH": 4}
pattern = re.compile(r"'RESEARCH_885_(NATIVE_SNAPSHOT|MERGE|SEQUENCE|STRESS|EVENTS|BENCH)', '(.*)'")
variants = ("baseline", "staged", "fused", "early", "specialized")
records = {}
for name in variants:
    for repeat in (1, 2):
        label = f"{name}-{repeat}"
        data = {k: {} for k in keys}
        log = (root / f"{label}.log").read_text()
        assert "Executed 55 of 55 SUCCESS" in log, label
        for line in log.splitlines():
            match = pattern.search(line)
            if match:
                kind, payload = match.groups()
                obj = json.loads(payload)
                key = tuple(obj[field] for field in keys[kind])
                assert key not in data[kind], (label, kind, key)
                data[kind][key] = obj
        assert {k: len(v) for k, v in data.items()} == expected, (label, {k: len(v) for k, v in data.items()})
        records[label] = data
reference = records["baseline-1"]
for name in variants:
    for repeat in (1, 2):
        label = f"{name}-{repeat}"
        for kind in keys:
            if kind != "BENCH":
                assert records[label][kind] == reference[kind], (label, kind)
    print(f"{name}: 152/152 identical in both runs")
print("variant,size,mode,baseline_ms,variant_ms,delta_pct")
for name in variants:
    for key in sorted(reference["BENCH"]):
        b = [x for repeat in (1,2) for x in records[f"baseline-{repeat}"]["BENCH"][key]["samples"]]
        c = [x for repeat in (1,2) for x in records[f"{name}-{repeat}"]["BENCH"][key]["samples"]]
        assert len(b) == len(c) == 14
        bm, cm = statistics.median(b), statistics.median(c)
        print(f"{name},{key[0]},{key[1]},{bm:.3f},{cm:.3f},{(cm/bm-1)*100:+.2f}")
