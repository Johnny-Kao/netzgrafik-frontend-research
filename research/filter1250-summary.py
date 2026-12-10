import json
import pathlib
import re
import statistics
import sys

root = pathlib.Path(sys.argv[1])
variants = ("original-1", "baseline-1", "candidate-1", "candidate-2", "baseline-2", "original-2")
records = {}
for variant in variants:
    data = {}
    for line in (root / f"{variant}.log").read_text().splitlines():
        match = re.search(r"FILTER1250_EXACT', '(\{.*\})'", line)
        if match:
            obj = json.loads(match.group(1))
            key = (obj["name"], obj["mode"], obj["excluded"])
            data[key] = obj
    assert len(data) == 48, (variant, len(data))
    records[variant] = data

print("fixture,mode,category_excluded,calls,original_ms,baseline_ms,candidate_ms,incremental_delta_pct,baseline_range,candidate_range")
for key in sorted(records[variants[0]]):
    rows = [records[v][key] for v in variants]
    assert len({r["visible"] for r in rows}) == 1, key
    assert len({r["calls"] for r in rows}) == 1, key
    original = rows[0]["samples"] + rows[5]["samples"]
    base = rows[1]["samples"] + rows[4]["samples"]
    cand = rows[2]["samples"] + rows[3]["samples"]
    b, c = statistics.median(base), statistics.median(cand)
    print(f"{key[0]},{key[1]},{key[2]},{rows[0]['calls']},{statistics.median(original):.3f},{b:.3f},{c:.3f},{(c/b-1)*100:+.2f},{min(base):.3f}-{max(base):.3f},{min(cand):.3f}-{max(cand):.3f}")
print("ORDERED_VISIBILITY_EQUIVALENCE=48/48")
for variant in variants:
    print(variant, (root / f"{variant}.blob").read_text().strip())
    for line in (root / f"{variant}.resource").read_text().splitlines():
        if any(s in line for s in ("User time", "System time", "Maximum resident", "Elapsed (wall clock)")):
            print(line.strip())
