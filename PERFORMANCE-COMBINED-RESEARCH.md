# Combined upstream performance research

Date: 2026-12-09

## Baseline and candidates

Pinned upstream main: ede0ececd861da88d112b12d5269397310a21324.

Integrated PR heads:

- #1514: 511577013e9d02fdd198fb632389332b6f9e035f (rendering benchmark)
- #1521: 3a036e182fb1be1eb19438465cf33e498245130d (transition/connection owner)
- #1522: 74ca7bc67576b3a4ce33e8129d1de41d62af3b8f (rendering optimization)

Research-only branches:

- research/perf-combined-baseline: afc900b (all three upstream PRs plus identical research benchmark).
- research/perf-node-only: 58bf024 (baseline plus PERF-01).
- research/perf-combined-candidate: fb62f5c (baseline plus PERF-01/02/03).

The older upstream PRs required merge conflict resolution: retained current oxfmt and added Playwright; preserved current-main section rendering style and node dimensions in the render key while adopting #1522's shared context and muted-class handling. Updated the benchmark fixture to use the owner-aware Transition constructor.

## Native replay on upstream dataset

The #1514 reticulaire.json dataset contains 153 nodes, 69 trainruns, 612 sections and 1,224 endpoint ports. Median/p95/max ports per node: 8/18/23. Median/p95/max sections per trainrun: 8/14/16. Section counts are per trainrun, not directly measured traversal lengths. No trainrun has 32 sections.

Load the dataset through the production DataService, then replay all endpoint lookups and traversals using the native model and iterator. Same benchmark source on all three branches, same machine, nine measured batches, median reported. Each batch has 100 full lookup replays or 20 full traversal replays.

| Native workload      | Combined upstream | PERF-01 only | PERF-01/02/03 |
| -------------------- | ----------------: | -----------: | ------------: |
| Node lookup          |            9.9 ms |       4.6 ms |        3.8 ms |
| Iterator traversal   |           12.0 ms |       3.8 ms |        3.6 ms |
| Node lookup checksum |        1592731800 |   1592731800 |    1592731800 |
| Iterator checksum    |        1063121760 |   1063121760 |    1063121760 |

The isolated Node change reduces lookup time 53.5% and traversal time 68.3% in this replay. The combined candidate reduces lookup time 61.6% and traversal time 70.0%. The small difference between isolated and combined cases is not sufficient evidence of a standalone PERF-02 benefit; JIT/order and run variance are material. Real-data replay is not end-to-end editor interaction latency.

Synthetic stress cases (same benchmark, combined baseline versus candidate): 230-port station 111.3 -> 3.1 ms, chain of 1,000 sections 87.0 -> 11.5 ms. Short synthetic chain timings regress in some runs; do not promote PERF-02 without representative workload and repeated cross-run evidence.

## Validation

- Combined upstream native suite: 676/676 pass.
- Upstream benchmark utility tests: 17/17 pass.
- Combined candidate native suite: 686/686 pass after adapting the benchmark fixture.
- All three branches: 5/5 research benchmark tests pass; checksums match for the two real-data replays.
- Full Playwright interaction benchmark: NOT COMPLETE. First run timed out waiting for page load; a local browser smoke check confirmed DOM and graph selector readiness. Switched to DOMContentLoaded plus the existing graph-render wait on both comparison branches. Subsequent whole-scenario attempts returned tool-internal errors, no usable report. Do not infer UI gains or a culling visual-fidelity pass.
- GitHub Actions: not run in this iteration.

## Decision

PERF-01 is the strongest candidate: independent from #1521, meaningful native-model savings on the upstream dataset, no change to persisted representation. PERF-03 is a distinct correctness fix, still needs real export/viewport validation with #1522 and compatibility check against #1455 before promotion. PERF-02 remains research-only because the real dataset rarely needs the long-chain optimization and its incremental gain is not established. PERF-04/05 remain exploratory.

Next gate: repeated UI benchmarks on combined baseline vs isolated Node change and combined candidate, actual SVG/PNG export including graph DOM restoration, output fidelity and error handling, CPU/heap/GC, then GitHub Actions. No upstream issue/PR and no staging promotion.
