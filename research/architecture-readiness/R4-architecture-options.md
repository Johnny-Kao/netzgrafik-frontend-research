# R4 — TO-BE architecture option comparison

Date: 2026-12-12. Status: architecture design comparison; provisional prototype shortlist, not an accepted ADR. Research baseline frontend 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d, backend a103a56ebb6943e037fae2dc7f01941c9d4d129b. R3 12/12 scoped PASS, 89×9 candidate matrix, 10 unresolved OD cells retained. No full business sign-off, production change or upstream PR.

## A. Evidence and problem definition

Inputs: [R3 report](R3-dependency-analysis.md), [R3 matrix](evidence/R3B-dependency-review-02.json), [R3 positive controls](evidence/R3-positive-baseline.json), [R2F low-overhead baseline](evidence/R2F-resource-baseline.json), [R2H acceptance ledger](evidence/R2H-coverage-review-05.json).
- Rendering amplification: selected viewport 6 layer notifications, 5 PK calls; wheel 12/10 and five-move pan 18/15; 10x wheel 4080 routing calls and pan 6120 in instrumented R2D. These are calls, not frames. R2F uninstrumented synchronous medians viewport6.8, wheel13.8, pan21.0, selection11.9, arrows7.9ms. Separate harnesses and synthetic disconnected workload; not real user distribution.
- Ordinary cosmetic arrow toggles leave OD rows and selected SG projection equal yet can cause actual active consumers to recalculate. With temporary filter override active, same toggle restores effective membership (5→4) and changes OD rows. Do not filter by button name alone.
- Four network fixtures show station move and explicit graphical Connection add/remove leave exact OD edge multiset and sampled output equal. Changing a single station transfer minimum affects only its local edge group yet changes up to 26/30 sampled OD rows. Need distinct input, graph and result invalidation boundaries; no incremental algorithm proven.
- Frequency update with actual changed times on 2 and 13 sections yields six synchronous notifications, all observed time/frequency snapshots final; other train timing fields equal. No evidence to justify replacing successful domain mutation methods with transaction framework. Failure rollback unproven.
- Direct penalty setter does not mark dirty; pinned source audit found no UI editor. Native JSON export/load and explicit snapshot serialize penalty; traffic-side UI setter notifies. Do not redefine user behavior or change save policy based on unused setter.
- Existing public host operation stream is not a complete change log; external note sync deliberately emits no outbound operation. Do not use it as sole internal invalidation source.
- DataService.getNetzgrafikDto materializes all stores and writes metadata. Broad event interception plus full DTO stringify on each action may move rather than eliminate cost.

## B. Rechecked upstream change landscape

GitHub PR REST snapshots on 2026-12-12 (all 12 open, unmerged). The recorded heads are exact snapshots; applicability to pinned baseline not tested.
| PR | Head | Files | Relevance |
|---|---|---:|---|
| [1522](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1522) | 74ca7bc67576b3a4ce33e8129d1de41d62af3b8f | 18 | Direct viewport-only redraw, microtask coalescing, shared key context, cached view objects, muted classes. Candidate external patch, not ours to duplicate. |
| [1521](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1521) | 3a036e182fb1be1eb19438465cf33e498245130d | 6 | Owner reference lookup; R2F separately measured. Keep independent/fixed across comparisons. |
| [654](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/654) | 279a681f73bd6cebb57f9c867d1cf3fbc608 | 85 | Draft collapsed nodes, model and DTO, port/routing, timing, SG and rendering changes. Rebase needed per author. |
| [1454](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1454) | bc39433758c0fba00bc6f1f20e466c030eaa8f9f | 2 | LOD methods in section/connection rendering. |
| [1599](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1599) | a09355327b59f2f7a32c30a959c3631b1294c17a | 5 | Asymmetric label geometry, approximate widths; changes expected spacing. |
| [1615](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1615) | 7e15bd0df2b27e307b007ccebcc90b56f2430cd8 | 2 | Avoid unnecessary symmetry scans. |
| [1609](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1609) | ad2a6cc678a0a6a4c149e13e5bdef1eb89146b49 | 1 | Local section-port lookup. |
| [1306](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1306) | cde3d2923bef64d24c8f55896b1e05d1be194aec | 2 | Draft Map-backed section store. |
| [1616](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1616) | 098e85bbf9a4b9a9c4be34448df4ee6200c5820c | 3 | Missing transition repair consolidation. |
| [1514](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1514) | 511577013e9d02fdd198fb632389332b6f9e035f | 27 | Playwright rendering benchmark; potential R5 real interaction harness. |
| [1449](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1449) | aa94a34b93750738ca37c112f4d0b2f06706be9e | 84 | Draft timetable optimizer, experimental. Not deployed AI API. |
| [1614](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1614) | 5e8899912dae26cb7342886c4ba68494ac9a5056 | 52 | Draft corridor topology, DTO/resources, routing and undo. |

Reviewed changed-file lists for 1522/1521/654/1454/1306/1599/1614; 1522 main scheduling diff confirmed. File overlaps are not verified merge conflicts. Recheck head/status before any R5 run and before staging. #1522 author's 12-run medians from R0 are not independent measurements.

## C. Options, including do nothing

B0 — current architecture / accept upstream local optimizations. Existing mutable model and broadcast services. Lowest migration cost. Revisit if #1522 plus independent upstream optimizations provide sufficient user-visible benefit; retain reference baseline.

A — rendering boundary and scheduling only. Keep business streams and mutable models. Viewport-only refresh and post-display coalescing; compare exact #1522 as supplied. A no-cache reference variant uses current live getters for each relevant layer rather than view-object reuse; refresh all affected visible presentation, synchronous full extent on export. Must preserve variant change callback, drag guards, LOD and deferred cancellation on destroy. No blanket conversion of onViewportChangeUpdateRendering(false) into asynchronous render. A does not solve actual OD/SG filter invalidation or save semantics for all gestures. Do not propose a competing PR while #1522 unresolved.

B — narrow semantic notifications, no new persistent model cache. Existing services remain authoritative; existing broad streams and public Operation unchanged. Add only consumer-specific notification for a proven narrow filter branch (direction-arrow and possibly asymmetry-arrow once tested). When no effective override reset occurs, skip OD graph recomputation and SG domain projection recomputation if output and actual rendering contract is proven independent; retain view-only updates required by active consumer. If override was active, unknown reason, reset/activate/saved filter, selection or structural edit: existing full recomputation. Use actual filter mutation paths; no assumption that same object identity means same data. First prototype may be OD-only if SG output fields not adequately covered. No full DTO/hash on each event. This is independent of 1522 by intent, not proven conflict-free. Maintain one conservative default, not a manually maintained table of all 89 operation names. Test base B and A+B only if exact A applies. If no meaningful independent benefit, stop.

C — explicit typed change description and stable logical edit boundaries, still same domain services. Producer indicates actual changes to relevant field categories, entity scope or unknown/full; separate persisted vs runtime and operation emissions. Nested edits aggregate at outer successful boundary, consumers invalidate on demand, default global full rebuild. No graph/result cache or incremental solver required initially. Existing domain code, serialization and backend remain. Compare conceptual cost against B: broader producer audit, transactions/exception semantics, direct setters and host anti-echo; avoid parallel event systems long-term. Cannot treat new change set as a promise of rollback. Only prototype after B proves value and repeated unclassifiable invalidation costs remain. Potential bridge for manual and future programmatic consumers.

D — extract domain core / explicit command-query API and rendering adapters. Potentially supports independent scenario instances and headless planning; would need decouple global CSS, static IDs/router and selection-driven APIs, maintain DTO/version/host and manual workflow, clarify command validation and atomicity. Highest migration burden with 654/1614/1449 still draft. No current need for a new framework, event-sourcing, microservice, global normalized store, generalized command bus or AI-specific integration. Defer until demonstrated requirements cannot be met incrementally.

## D. Design contracts (requirements, not implementations)

1. One authoritative owner per semantic field. Runtime selection, filter membership, viewport, persisted layout, timetable, derived projections and version lineage are distinct. Do not duplicate authoritative state.
2. Distinguish update source from effective changed inputs. Cosmetic toggle with temporary override active may be semantic; active filter not persisted unless saved; external notes do not echo. Unknown/full load follows full refresh.
3. Preserve existing legal operation ordering, selected train/section and exact scope. Do not suppress outward Operation or domain event to optimize an internal consumer. Existing public note methods remain compatible.
4. View-only demand path may bypass data update broadcasts only if dependent view behavior survives (PK selection, variant recenter, print/export, preview/drag, LOD). Synchronous export is a distinct hard boundary; async scheduling must flush/cancel or retain existing synchronous path. No queued work on destroyed view.
5. Successful domain mutation publishes coherent observed values. Keep tested frequency path. No universal rollback guarantee inferred; do not add transaction abstraction without testable need. Full scenario/preview load invalidates all local derived state.
6. Dirty and snapshot/version logic concerns persisted state, not arbitrary event counts. Preserve exact JSON model semantics and undo grouping; no new backend protocol. Unsupported metadata setter remains separately scoped.
7. Graph local change does not bound path result changes. Full recomputation is reference oracle and mandatory fallback. Local graph indexing/path invalidation deferred until correctness and cost demonstrated.
8. Actual headless support is optional future objective; no change justified solely by hypothetical AI workflows.

## E. Relative comparison (engineering estimates, not measured speedup)

| Dimension | B0 | A | B | C | D |
|---|---|---|---|---|---|
| Main viewport cost | current/upstream dependent | direct target | little direct benefit | potential | potential |
| Active OD/SG redundant work | remains | mostly remains | direct narrow target | broad potential | broad potential |
| Correctness change surface | lowest | rendering timing/export | filter scope + consumer | multiple producers/lifecycle | whole architecture |
| Added persistent cache | depends on upstream | exact #1522 yes; no-cache control no | none | none initially | not required |
| Migration/review effort | lowest | low–medium | low–medium | medium–high | highest |
| Risk of overlap with #654/#1614 | low | high in view paths | lower in analytics/filter boundary, not proven | high | highest |
| Future programmatic planning reuse | existing host only | unchanged | unchanged | possible clearer boundary | strongest potential, unproven |

No weighted composite score: planner frequency, product direction and maintenance valuation unknown. No predicted percent improvement or file/LOC claim before prototype.

## F. R5 entry and stop rules

Shortlist A (external #1522 comparison and no-cache control where appropriate), B (narrow semantic filter notifications). B0 remains valid outcome. C/D design-only unless evidence justifies expansion. Do not implement all architecture alternatives simultaneously. [Prototype test contract](R5-prototype-validation-plan.md).

## G. Revised decision basis (user direction, 2026-12-12)

[Engineering principles and parameterized planning interface](R4-engineering-principles.md) supersedes the performance-first shortlist where inconsistent. Correctness, stability and functionality are hard gates; compare efficiency, add/update/delete maintainability, coupling and explicit reusable operations. Pending upstream WIP is integration context, not an architecture veto. R5 adds P1/P2 parameterized operation and change-impact probes, alongside A/B reference experiments. No need for a generalized transaction engine or AI-specific stack; reuse existing methods when sufficient. No final architecture selected.
