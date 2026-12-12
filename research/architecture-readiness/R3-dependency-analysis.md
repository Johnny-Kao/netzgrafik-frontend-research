# R3 — Dependency and execution analysis

Status: R3A initial source audit and R3B first candidate matrix recorded; R3C–F provisional analysis below; validation open. [State ownership](R3A-state-ownership.md), [89 x 9 semantic dependency matrix](evidence/R3B-dependency-matrix.json). 801 cells: 156 N necessary in relevant successful branch and demanded consumer; 471 C conditional; 10 U explicitly unresolved; 164 D no direct dependency identified (not proven removable). These are classification counts, not test pass rates or savings. R2H all 89 families have partial evidence; no full business acceptance. Pinned frontend 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d, backend a103a56ebb6943e037fae2dc7f01941c9d4d129b. No production changes or architecture decision.

## R3C measured amplification (reconcile R2 evidence, not projected savings)

[R2A](evidence/R2A-baseline.json) 5-node fixture: one selected viewport refresh broadcasts 6 layer events, PK builds 5 times, DTO reads 2 and undo push called once; DTO unchanged. Two culls in same task: 12 events, 10 PK builds, 2 DTO reads, one debounced change. Arrow toggle: 6 layer events, 5 PK builds, two DTO reads, one filter Operation, unchanged DTO. Stop-count edit: one section emission, one PK build, two DTO reads, one section Operation, changed DTO. Existing debouncing already coalesces snapshot attempts; do not count attempts as stored snapshots.

[R2D](evidence/R2D-profile-baseline.json) actual mounted SVG 10x disconnected demo: one wheel = two culls, 12 post-render, 10 PK calls, 4080 route calls; five-move pan = three culls, 18 post-render, 15 PK calls, 6120 route calls. R2D method instrumentation affects latency; use R2F low-overhead medians: 10x baseline viewport 6.8ms, wheel 13.8ms, pan 21.0ms, selection 11.9ms, arrow 7.9ms. Exact #1521 patch comparison wheel 10.0ms, pan 15.7ms; separate CI runners, not guaranteed causal percentage. [R2F](evidence/R2F-resource-baseline.json).

[R2E](R2E-deep-attribution.md) high-frequency nested transition scan eliminated by #1521; instrumentation-heavy timings not actual speedup. R2E/R2G cosmetic arrow controls show unchanged ordered OD outputs and selected SG projection while active consumers recompute. R2G 3 fixtures: four OD and eight SG emissions across toggle+restore, all scoped outputs equal. **Exception:** FilterService.filterChanged resets temporary global override by default, so a cosmetic toggle can change effective scope. Test this before deciding invalidation rules. R2D synthetic simultaneous cull + OD/SG is not normal UI path: views are mutually exclusive; do not claim actual pan triggers mounted OD matrix.

[R2G](evidence/R2G-density-baseline.json) equal 612 sections and 69 trains: disconnected 142,517 OD edges / 46.2ms P50; shared hub 206,633 / 85.7ms; dense shared stations 395,771 / 152.4ms. Different dense query endpoints and visibility; no density-only latency attribution.

## R3D transaction and consistency boundaries (candidate requirements, not current guarantees)

- View-only action: no persisted edit; preserve public operations and active filter semantics; do not suppress solely by event name. Active filter override can change query input.
- Gesture: intermediate preview/geometry allowed; commit final snapped positions once per meaningful gesture for undo grouping; inspect existing pause/resume behavior. Background drop may delete section or undock, not cancel.
- Domain edit: preserve graph identities, port links, transition/connection and time lock invariants; distinguish intermediate synchronous emissions from stable externally consumed state. Debounce is not atomic transaction. Frequency edit mutates multiple sections before final Operation; observe state transitions.
- Full load: migration, per-store initialization, links, routing/order, validation, consecutive times, style and final loaded event; undo/preview/variant context must remain coherent. Failure/rollback unproven.
- Persistence: changed DTO is not necessarily an observed change event. Test direct metadata setter separately from UI handler. Dirty detection, undo and remote save are separate; existing snapshot queue/retry refreshes parent then uploads full local DTO, not a merge. Preserve explicit conflict semantics; real concurrent backend still open.
- Embedded interface: stable DTO and public Operation contract, including note anti-echo; no generic automation protocol chosen.

## R3E computation scope candidates

| Changed semantic input | Candidate scope | Constraint to validate |
|---|---|---|
| Viewport/LOD | visibility and demanded rendering | full extent export, newly visible geometry, global styles |
| Selection | highlight + selected projections | node selection changes OD scope; selected section constrains shortest-path query; SG template |
| Position / port order | affected geometry, possibly global ordering | root/iterator orientation and nonlocal clutter optimization; cannot assert OD independent until checked |
| Train frequency/time/direction/stop | affected train chain and station transfer edges, then affected OD paths | non-stop/locks/asymmetry/one-way and full 24h horizon; shortest paths may be global |
| Explicit Connection | local visual/PK connection | passenger graph builds transfers from timetable and station transfer time; test indirect effects |
| Minimum transfer time | station transfer candidates and OD paths | may change globally optimal route; no local-only path promise |
| Filter membership | changed visible train/node/note sets; demanded projections | selected vs visible output scope, override side effects |
| Note-only edit | note and associated labels/filter scope | z-order persisted, host anti-echo |
| Scenario load | all state | identity, version, static routing/ID/CSS and lifetime boundaries |

No implementation choice (cache, stores, signals, events, worker, command bus) implied. Incremental scope must produce equivalent outputs to full recomputation for matched fixtures, including density/transfer and positive controls.

## R3F initial requirements for R4

R4 candidates must demonstrate semantic state ownership and stable identity; precise changed-input and demanded-consumer semantics; coherent multi-store edits and undo/save/operation contracts; full-load migration and standalone/embedded compatibility; bounded computation under both scale and density; fallback to correct global recomputation when dependencies cannot be proven; equivalent outputs under all relevant R1C oracles. Compare complexity, maintainability, integration migration and real measured benefit, not merely number of changed files or projected speedup. No AI-specific requirement beyond optional future automation compatibility. Real planner frequency and business validation unknown; do not estimate daily savings.

## Focused validation

[Five boundary probes](r3-boundary/architecture-dependency.spec.ts), workflow commit b6113c23a4c3ffc7ac907191219d689950063cc8. Test cosmetic arrow with override active, explicit Connection deletion vs OD, geometry movement vs OD, metadata-only dirty detection, and synchronous frequency edit emissions. Characterize actual results rather than force a preferred architecture. Comparison of OD numeric rows keyed by IDs is not full graph equivalence or proof across all fixtures; geometry movement preserves topology by assertion. Direct metadata setter probe is not UI workflow. Observer snapshots themselves add cost, so no timing claim. No native full rerun, no production modifications.
[GC #48936826077](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48936826077) initiated; results pending.

Gate: reconcile results and update disputed matrix cells with evidence; distinguish supported facts from proposed semantic contracts. R3 not signed off; no R4 selection.

## First boundary results — 5/5 PASS

GC #48936826077, job 150512036635; [raw evidence](evidence/R3-boundary-baseline.json), [annotated matrix](evidence/R3B-dependency-review-01.json). All five probes executed and passed, but PASS means characterization, not necessarily desirable behavior.

- Filter override: 5 visible trains under override → 4 after cosmetic arrow toggle; 20 OD rows in each, numeric output differs; DTO unchanged, one public Operation. This is a demonstrated conditional dependency, not a universally cosmetic operation.
- Connection removal: explicit connection removed; all 20 OD numeric rows, time projection and topology unchanged in this fixture.
- Geometry: moved node (736,64)→(1824,384); all 20 OD numeric rows and time projection unchanged; topology equality asserted. Supports local geometry/OD separation but no general guarantee.
- Metadata-only: direct penalty setter changes serialized DTO, 0 debounced change events and dirty=false after 420ms. After explicit nodesUpdated, 1 event and dirty=true. Trace actual UI penalty handler before calling this a production bug.
- Frequency: trainrun 0 with two sections, frequency ID 3→0, six synchronous emissions (sections, transitions, connections, nodes, trainruns, operation), one distinct observed frequency/time state, zero non-final emissions. However times did not change. Does not settle atomicity of multi-section time mutation; positive timing-changing control needed.

R3 next: refine conditional matrix branches and check actual UI penalty handler, test a frequency change with nonzero offset and distinct section times plus local geometry/connection variants on dense/one-way fixtures. Then finish bounded R3C–F decision requirements. No native rerun or production changes; R3 remains open.

## Second boundary batch — positive controls and locality

[Spec](r3-positive/architecture-positive.spec.ts), commit 4e55d6911e16ac33d4f880bb5d10aa140f0f1112; workflow b5654ac9904c40b11e6aa83503465062c8a4f4b1. [GC #48937785399](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48937785399). Seven cases, no native suite rerun or production changes.

- Frequency offset 7 on unit and dense fixture, require >1 section genuinely changes timing, preserve other trains' times and endpoint topology. Record synchronous subscriber states and non-final emissions; no claim of rollback atomicity or browser frame consistency.
- Four network fixtures: disconnected, shared hub, dense, dense with one existing train changed to one-way at input. Each has 612 sections, 69 trains and six fixed output nodes (30 directed OD rows); endpoint sets differ between dense and replicated layouts. Compare exact OD edge multiset including vertex identity/time/direction, weights, multiplicity and successor/expansion maps after node movement, graphical Connection add/remove and a large local transfer-time change. Transfer-time edit should affect only hub-local edge groups; path results may change at remote endpoints. Disconnected other components must retain unaffected rows. These are full recomputation comparisons, not incremental algorithm implementation, all-pairs coverage or performance benchmark.
- OD penalty UI correction: default branch search found only DataService setter definition and DTO TODO about a possible UI. Pinned git grep over tracked src TS/HTML before copying probe will record actual references; no UI editing handler established. Use actual JSON export handler (local download captured), native version DTO reload, actual traffic-side metadata interaction as notification positive control, and explicit version snapshot serialization with local transport stub. Direct setter dirty gap is not a confirmed production UI bug.

Pending actual results. Any failed expectation is preserved and investigated before sign-off; no assumption of independence or atomicity.

## Second boundary results — 7/7 PASS

GC #48937785399 job 150515195039, 12.184s Jasmine. [Raw evidence and pinned call-site audit](evidence/R3-positive-baseline.json), [updated matrix](evidence/R3B-dependency-review-02.json). Both R3 batches now 12/12 scoped PASS.

| Fixture | OD edges before transfer edit | after | removed | added | affected OD rows /30 |
|---|---:|---:|---:|---:|---:|
| disconnected | 143385 | 142269 | 10432 | 9316 | 4 |
| shared hub | 207501 | 196993 | 94898 | 84390 | 26 |
| dense | 398655 | 388371 | 95760 | 85476 | 18 |
| dense with one one-way train | 394883 | 384599 | 95760 | 85476 | 18 |

All four: station move, explicit graphical connection creation and removal produce zero changed OD edge groups, zero changed selected OD rows; successor and expansion mappings equal. Station move retains measured timetable fields and endpoint topology. Local transfer minimum 3→183min (deliberately extreme positive control, not normal operating change) changes only the hub-to-hub edge group, while up to 26 of 30 OD pairs whose endpoints exclude the hub change. Disconnected other component rows equal. Edge multiset removal/addition includes changed edge weights or vertex identities, not solely edge count decrease. The tests compare full recomputation, not an incremental implementation; no speedup inferred. Six output nodes per fixture, not exhaustive all pairs or real operating frequency. Dense one-way scenario changes one existing train only.

Frequency offset 7: unit 2/2 and dense 13/13 sections genuinely change times. Other train timing fields and endpoint topology unchanged. Six synchronous notifications each (sections, transitions, connections, nodes, trainruns, Operation); all sampled frequency/time states equal final. Supports reusing existing successful edit boundary; does not establish atomicity of every field, every operation or rollback on failure.

Penalty pinned git grep: setter definition only, no UI call site identified. Direct setter changed DTO with dirty=false, zero events/operations. Native JSON export and version DTO load retain penalty 22; load clean baseline. Actual traffic-side interaction positive control yields dirty=true, one change and one Operation. Real VersionControlService serializes penalty 22 to explicit snapshot with local transport (parent12→13), not actual server or autosave success. Correct R1C K01/X11 assumption: penalty is a DTO/config input, no established existing UI editor. Treat as potential interface gap, not proven production user bug.

## R3 technical closeout recommendation

R3A ownership, R3B initial 89×9 semantic matrix, R3C measured amplification, R3D successful edit boundary and persistence characterization, R3E local graph vs global result dependence, R3F candidate requirements are sufficient to begin R4 option comparison. Do not claim every matrix cell proven or all business acceptance signed off. Ten explicit unresolved cells and conditional branches remain conservative; matrix annotations do not upgrade all such cells. Remaining full rollback, scenario isolation, PostgreSQL/E2E, user workflow frequency and complete visual/business acceptance are R4/R5 constraints. R4 should compare minimal event segregation/coalescing, more explicit change-set/invalidation boundaries, and larger restructuring only if justified. Preserve existing domain methods, full recomputation correctness fallback, host operations, selection/filter semantics and version compatibility. No production edits or target chosen.
