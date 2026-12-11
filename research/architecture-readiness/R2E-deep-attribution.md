# R2E — Deep attribution and positive controls (execution record)

Status: scoped GC PASS (both jobs, 2/2 each); R2 remains open. Baseline upstream 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d. Research workflow e718aa69c3dcd30c39b1c2ee1575f8480a71eb95. [GC #48854957533](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48854957533). [Probe](r2-deep/architecture-deep.spec.ts), [pinned PR patch](r2-deep/pr1521.patch). Baseline and exact upstream #1521 patch are run in separate temporary checkouts. Neither upstream nor production branch is changed. The patch applied cleanly in the comparison job.

## Questions and static evidence

- Transition lookup: NodeService.getNodeFromTransition/getNodeForConnection scan the node array and call the corresponding node lookup. TransitionViewObject construction resolves owner before culling; visible transitions are later projected for selected and non-selected layers. PR #1521 (head 3a036e182fb1be1eb19438465cf33e498245130d, open when inspected) introduces a direct readonly owner reference, initialized on load and creation. DTO stays unchanged in the patch. Compare actual wheel/pan, owner lookup and nested scan calls in the same datasets; do not infer total benefit from complexity alone. [PR](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1521).
- OD: separate exported buildEdges, computeNeighbors, topoSort and computeShortestPaths. Existing OD matrix path uses 24-hour schedule expansion, visible trainruns, selected output stations, connection penalty; buildEdges includes section expansion, sorted arrivals/departures and transfer edges. Stage probe uses same inputs and algorithms, separately from end-to-end matrix assembly. [Source](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/util/origin-destination-graph.ts#L37-L168).
- SG6: extractStreckenGleis groups sections then allocates a dense distance/time occupancy matrix in extractSectionTracks, projects frequency repetitions and headway bands, then merges adjacent equal track-count segments. Default time-axis 15 * 2 * 240 = 7200 cells per distance row; distance rows depend on maximum section travel time. This explains possible allocation/loop cost, not measured CPU or peak memory yet. [Source](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-6-track.service.ts#L173-L251).
- Positive control: mutate actual frequency through TrainrunService and capture DTO and SG output; recompute OD and compare rows. A changed DTO must not automatically imply changed OD rows (alternative routes can mask a change). Verify positive-control output and emitted counts; add fixture with unambiguous scope/timetable impact if necessary.
- Resource probe: requestAnimationFrame interval during wheel replay is not input-to-paint latency; browser heap snapshots are not retained heap. Selected-method wall-time is not sampled CPU profile. True CPU sampling, retained-memory experiment and full browser interaction/frame study remain separate deliverables.

## R2 completion and R3 handoff

R2 gate: reproducible pinned baseline, operation reachability and call fan-out, scale and representative dense connected workloads, per-function/resource cost, positive/negative controls with defined domain invariants, relevant full acceptance scenarios, documented limits. Real user frequency and business validation are separate evidence gaps; no invented usage weights.

R3 deliverables: operation-to-state-change matrix, explicit dependencies, necessary versus avoidable computations, business invariants and external contracts (DTO, operations, undo/version/permissions), evidence-linked priorities with human versus automation workloads separated. R4: compare minimal event cleanup, targeted domain/projection separation, and only if justified larger redesign; quantify complexity, compatibility, resource costs and manual editability. R5 validates candidates against identical baseline and acceptance matrix. R6 designs reversible incremental migration and reconciles upstream PRs. No target technology or architecture selected before evidence review.

## Measured results (2026-12-12)

Both jobs completed successfully, each 2/2 dataset tests. [Raw evidence](evidence/R2E-deep-baseline.json). Baseline job 150230108030; exact #1521 patch job 150230108719. No native suite executed on patch in R2E.

| 10x action | Baseline transition-owner calls | Baseline nested node transition-ID scans | Patched nested scans |
|---|---:|---:|---:|
| Wheel | 3632 | 921058 | 0 |
| Pan gesture | 5448 | 1381587 | 0 |

These counts establish that #1521 removes the repeated owner scan. **Do not use instrumented latency as a PR speedup claim**: wrapping each of ~1M calls with performance.now and stack bookkeeping massively inflates baseline cost. R2F must measure without the high-frequency instrumentation on identical fixtures. Separate runner variability also exists. Frame intervals recorded here have the same instrumentation distortion.

Baseline OD two-output, 10x, six stage repetitions: buildEdges mean 107.60ms, adjacency 18.18ms, topological sort 44.47ms, two-origin search 20.95ms; ~474652 edges and 103204 vertices. Total four-stage mean 191.20ms; buildEdges ~56%. Stage instrumentation omits final row assembly. Graph construction includes per-station connection generation; no finer attribution yet. SG 10x arrow toggle: SG1 loadItem 77.47ms/action exclusive, SG6 extractSectionTracks 76.08ms/action exclusive; grouping 0.15ms and merging 0.07ms. This suggests the occupancy grid projection itself, not grouping/compaction, dominates; no allocation/inner-loop split established.

All four variant/dataset combinations: OD 5/5 equal rows on viewport/arrow/restore; SG selected projection fields all equal (2/2 viewport, 4/4 arrow, 4/4 restore); actual frequency edit changed DTO and OD result, emitted two SG outputs and at least one changed SG projection. OD is a direct query after edit (not evidence of active OD subscription delivery in this positive control). SG comparison limited to documented fields. These are test fixture results, not blanket authorization to skip all filters or all updates.

Next R2F: low-overhead #1521 comparison, complete native suite on baseline and patch, sampled CPU and forced-GC heap / frame measurements if available. Dense connected fixture and full 89-family acceptance still open.
