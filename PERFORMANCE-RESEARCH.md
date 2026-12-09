# Performance research — first iteration

Date: 2026-12-09

Upstream baseline: `ede0ececd861da88d112b12d5269397310a21324`.
Scope: independent research only; no upstream issue/PR or staging promotion.

## Candidates

- PERF-01: hoist the port lookup out of transition scans in the three Node methods. Preserve lookup precedence, direction and undefined results.
- PERF-02: preserve node/section pair identity and traversal order. Use a small linear list, promote to a Set at 32 recorded visits, and keep the existing loop termination semantics. The first all-Set candidate regressed short chains; threshold 16 also regressed 20-section chains. Threshold 32 is a research candidate, not yet an upstream recommendation.
- PERF-03: re-enable viewport culling and render the current viewport after SVG/PNG export, including exception paths.
- PERF-04: profile SVG style inlining. The current graphical timetable export already has an essential-property list. No production change: broad CSS caching or reducing the whitelist requires visual fidelity tests on actual exported timetables. Elements marked remove_on_export are mainly in the Netzgrafik view, not the graphical timetable, so skipping their inlining would not directly address the main #542 case.
- PERF-05: profile serialization. Undo listens with a 10 ms debounce and AutoSave with 300 ms; reset and forced snapshot paths also serialize independently. No shared cache or production change until snapshot timing, reset, preview, undo, and save semantics are verified.

## Local evidence

ChromeHeadless 156, macOS, Node 26.12.1, npm 11.20.0. Each benchmark reports the median of nine batches, three warm-up invocations, min/max and checksum. Model operations are real production methods over synthetic fixtures; serialization uses the bundled demo DTO, not live service DTO construction. No full UI latency, CPU, heap, GC or cross-browser performance measurements yet.

Run:

```sh
npm ci
npm test
npm run benchmark -- --include=src/benchmarks/performance-research.benchmark.spec.ts
npm run format:check
npm run lint
npm run lint:null
npm run build:standalonedemo
```

For the baseline, run the same benchmark file on the pinned upstream commit. Do not compare the numbers with end-to-end rendering measurements in #1522.

| Case                 | Repetitions per batch | Baseline median ms | Final candidate median ms | Result                                 |
| -------------------- | --------------------: | -----------------: | ------------------------: | -------------------------------------- |
| Station 10 ports     |                    30 |                0.2 |                       0.1 | Timer resolution limits interpretation |
| Station 50 ports     |                    30 |                1.9 |                       1.2 | 36.8% lower                            |
| Station 230 ports    |                    30 |              116.0 |                       2.6 | 97.8% lower                            |
| Chain 5 sections     |                20,000 |                1.5 |                       1.7 | Small regression; noisy at this scale  |
| Chain 20 sections    |                20,000 |                9.5 |                       8.2 | 13.7% lower                            |
| Chain 250 sections   |                   100 |                5.3 |                       2.2 | 58.5% lower                            |
| Chain 1,000 sections |                   100 |               87.7 |                      10.2 | 88.4% lower                            |

All corresponding benchmark checksums match. These are microbenchmarks; do not claim these speedups for the complete editor. Short-chain distribution in representative networks and memory/GC effects remain unverified.

PERF-04 exploratory profile: 1,500 synthetic SVG descendants, 5 runs per batch: clone only 1.0 ms vs native style inlining 110.2 ms (baseline). This isolates the work but does not reproduce real Streckengrafik exports or show an optimization yet.

PERF-05 exploratory profile: bundled demo DTO, 20 iterations: serializing twice 17.2 ms vs once 8.5 ms (baseline), equal length checksums. This measures only JSON.stringify cost, not actual Undo/AutoSave savings.

## Correctness and quality checks

- Baseline with 10 new targeted tests: 3 pass, 7 fail as expected (lookup complexity, iterator complexity, SVG/PNG restoration).
- Final candidate: 679/679 native tests pass, four benchmark tests pass, format/lint/partial null checks and standalone demo build pass.
- One intermediate full-suite run encountered a test initialization error and Chrome disconnect; the immediate rerun passed 679/679. Cause not established.
- No new GitHub Actions run at the time of local validation.

## Upstream coordination

- #1521 (Node owner references) modifies Node construction but not these lookup methods.
- #1522 (rendering optimization) modifies viewport culling and introduces enableViewportCheck; #1514 supplies a real interaction benchmark. Need combined-baseline compatibility and incremental benchmark before promotion.
- #1455 modifies SVG export behavior in the same component; rebase/check conflict and export fidelity before promotion.
- #844 plans removal of backward iterators; avoid changing that design in this research.
- #542 is the relevant export performance issue; #1079 concerns update events and is relevant to later snapshot optimization.

First promotion candidates: PERF-01 and PERF-03, after compatibility and real editor checks. PERF-02 remains conditional on real workload profiling. PERF-04/05 remain exploration only.
