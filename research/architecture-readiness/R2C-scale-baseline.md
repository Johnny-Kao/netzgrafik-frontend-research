# R2C — Scaling and cross-view computation baseline

Status: PASS for six dataset probes; R2 remains open. Pinned upstream 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d; measured research commit 37bc920319dc1f303fd4c824b83708a93503e922; [GC #48844889116](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48844889116), job 150194493870. 6/6 passed; 76 dataset/scenario measurement sets, 1,060 timed actions, excluding warmup. [Probe](r2-scale/architecture-scale.spec.ts), [parsed raw evidence](evidence/R2C-scale-baseline.json). The initial workflow #48844674470 failed TypeScript TS7006 in research fixture callbacks; corrected annotations and reset warmup counters before the successful run. No upstream/production source changed.

## Method

Native 5/8 fixture and two upstream demos (9/47 and 51/204 node/section counts). Synthetic 2x, 5x and 10x copies of the 51-node demo are disconnected, with remapped node/resource/trainrun/section/port/transition IDs and position offsets. The original component is retained. Fixture references and counts checked. No fabricated connectivity, real operational frequency or production dataset claim. For all four demo scales, selected trainrun is 13 sections, selected station has 2 ports, and mounted SVG contains 114 descendants after each measured action series. Data size changes, local corridor and viewport stay fixed. Demo contains no explicit connection objects/notes/labels; this is not a high-density or fully interconnected network stress test.

Actual main editor and SVG are mounted for four UI scenarios. Then main controller is detached before cross-view computation. OD uses real service and component subscriptions/matrix-data computation with renderView stubbed; two selected output nodes, actual full graph input. SG uses real SG1-SG6 service pipeline with clicked/selected trainrun and active/inactive editor mode, without SG SVG. Occupancy is real preparation method for one station, not component rendering. These contexts are isolated, not summed as simultaneous real-user workload. Direct cull call in an active analysis context characterizes subscriber reaction, not proof that the normal UI issues this action in that mode. Arrow toggle calls actual FilterService setter, not pointer click.

20 timed main-view actions per scenario after two warmups; selection alternates selected/unselected, zoom alternates in/out. Compute and cross-view scenarios use 10 repetitions except single-node occupancy (20). P50/P95 nearest-rank; with 10 samples P95 is max, not a stable tail latency estimate. Chrome Headless 158 Linux, one runner/run, test order randomized; wall time of synchronous action including spies and mutation record collection only outside the timed interval. Not paint/input-to-display latency, CPU time or production p95. Heap snapshots are unforced-GC browser readings (may include other tests, retained allocations and GC); no retained-memory conclusion. DTO read counters measured over action batches and debounce settlement, not per action. All main-view measurement sets confirmed unchanged persisted DTO across the even-numbered action series, not necessarily every intermediate state.

## Main-view P50 / P95 (ms)

| Dataset | viewport_selected | zoom_alternate | selection_alternate | direction_arrow_toggle |
|---|:---:|:---:|:---:|:---:|
| unit | 0.3 / 0.4 | 0.8 / 1.2 | 2.6 / 3.2 | 1.7 / 1.8 |
| ol_lz | 0.8 / 1.6 | 1.5 / 1.7 | 4.3 / 5.3 | 3.8 / 5.7 |
| demo_1x | 0.8 / 1.4 | 2.4 / 2.7 | 2.8 / 3.4 | 1.9 / 2.4 |
| demo_2x | 2.1 / 3.1 | 5.3 / 9.4 | 3.8 / 4.6 | 2.7 / 3.7 |
| demo_5x | 3.2 / 4.8 | 7.5 / 9.5 | 7.1 / 8.4 | 4.5 / 6.3 |
| demo_10x | 8.0 / 10.8 | 17.6 / 21.4 | 14.1 / 16.4 | 9.2 / 9.8 |

All four demo scale cases have same direct viewport notification count, 6 post-display calls, 5 PK builds, 0 SVG mutation records; zoom has 12 post-display and 10 PK builds, same alternating SVG mutation counts across scales. Direction toggle has 6 post-display, 5 PK builds, 519 attribute and 80 child-list mutation records at every demo scale. Selection alternates 5/6 post-display and 0/6 PK builds. Therefore per-action work grows with total dataset size even when local displayed size/mutation counts are fixed. This establishes size sensitivity, not exact asymptotic complexity or isolated root-function attribution. Zoom 1x→10x P50 2.4→17.6ms, viewport 0.8→8.0ms, selection 2.8→14.1ms, arrows 1.9→9.2ms. Full app and frame measurements needed before interpreting 16.7ms as actual dropped frames.

## Direct business calculations P50 / P95 (ms)

| Dataset | single_node_occupancy | single_origin_shortest_paths | od_all_visible | od_two_outputs |
|---|:---:|:---:|:---:|:---:|
| unit | 0.0 / 0.1 | 0.7 / 0.9 | 1.8 / 2.4 | 1.2 / 3.3 |
| ol_lz | 0.0 / 0.1 | 2.9 / 5.9 | 10.7 / 14.2 | 4.4 / 6.1 |
| demo_1x | 0.0 / 0.1 | 10.5 / 14.3 | 163.7 / 173.6 | 16.1 / 18.9 |
| demo_2x | 0.0 / 0.1 | 19.2 / 39.5 | 370.6 / 422.3 | 33.2 / 40.9 |
| demo_5x | 0.1 / 0.2 | 52.1 / 93.7 | not run | 79.4 / 108.9 |
| demo_10x | 0.1 / 0.2 | 112.2 / 180.8 | not run | 178.3 / 213.7 |

Fixed OD output two ordered pairs; single-origin result count stays 49 across demo scales. OD two-output P50 16.1→178.3ms (11.1x); single-origin 10.5→112.2ms (10.7x). Whole graph is reconstructed and traversed even for fixed local output. Source [buildEdges](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/util/origin-destination-graph.ts#L37-L126) and [computeShortestPaths](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/util/origin-destination-graph.ts#L162-L247) corroborate broad graph input. All-pairs rows grow from 2,550 to 10,302 for 51→102 nodes (4.04x), P50 163.7→370.6ms (2.26x); no all-pairs runs for 255 or 510 nodes. No claim of a measured quadratic runtime; row count is N(N-1) by contract. Single-station occupancy stays near timer resolution, not a demonstrated material bottleneck.

## Cross-view P50 / P95 (ms)

| Dataset | od_active_viewport | od_active_arrow_toggle | sg_active_viewport | sg_active_arrow_toggle | sg_inactive_viewport |
|---|:---:|:---:|:---:|:---:|:---:|
| unit | 1.2 / 1.3 | 2.3 / 2.8 | 5.5 / 6.6 | 11.2 / 11.7 | 0.0 / 0.1 |
| ol_lz | 4.5 / 9.9 | 8.7 / 12.9 | 22.7 / 24.4 | 43.2 / 47.0 | 0.0 / 0.1 |
| demo_1x | 16.8 / 23.2 | 35.2 / 53.2 | 41.3 / 42.6 | 81.1 / 82.9 | 0.0 / 0.2 |
| demo_2x | 33.3 / 40.1 | 69.8 / 107.8 | 48.2 / 62.1 | 94.7 / 102.9 | 0.0 / 0.1 |
| demo_5x | 85.4 / 112.9 | 167.2 / 190.7 | 59.8 / 82.8 | 119.8 / 129.6 | 0.1 / 0.2 |
| demo_10x | 179.6 / 199.0 | 355.2 / 393.8 | 80.0 / 85.3 | 160.3 / 186.4 | 0.1 / 0.3 |

All 6 datasets, all measured repetitions: active OD receives 1 compute on direct cull, 2 on arrow toggle. Active SG receives 1 SG1 invocation and 2 track alignments/output emissions on cull; 2 SG1 and 4 track alignments/output emissions on arrow toggle. Inactive SG receives 1 SG1 invocation and 0 track alignments/output, so mode guard works. OD P50 at 10x: direct cull 179.6ms, arrow toggle 355.2ms; SG P50 80.0ms and 160.3ms respectively. Do not add these mutually isolated contexts to main editor times. Direction-arrow visibility is not a timetable/infrastructure edit, but full equivalence of derived output across toggles must be established before suppressing notifications. Viewport/arrow are not proof that all filter changes can skip analysis.

## Findings / next decision

1. Highest observed conditional cost is broad analysis recomputation, especially OD and SG. Reducing event amplification and explicit scope/semantic invalidation are research hypotheses, not selected implementation. Confirm actual active-view action reachability and compare before/after derived outputs.
2. Whole-network processing is observable even in fixed-size local rendering. Profile CPU/call stacks, DTO construction, view-key work, filter predicates, culling and PK projection separately; compare against existing #1522/#1454/#1379/#654 architecture directions after evidence.
3. Necessary cost must remain: real viewport changes can require culling; all-pairs output size is inherently quadratic; selected trainrun and station may genuinely change; some filter changes affect business scope. Do not remove events based only on name or DTO equality.
4. R2C passes the scoped experiment; R2 overall remains OPEN. Need connected/dense representative data, actual pan/drag and cross-view lifecycle reachability, full 89 acceptance families, backend integration, CPU attribution/heap/frame, planner frequencies and business verification. No candidate architecture or migration chosen.

Research sequence unchanged: AS-IS evidence first, target comparison second, transition planning third.
