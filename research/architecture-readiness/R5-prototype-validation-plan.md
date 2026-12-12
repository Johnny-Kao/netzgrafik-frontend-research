# R5 prototype validation plan — proposed gate from R4

Status: design contract; no prototype run yet. [R4 options](R4-architecture-options.md). Test only on isolated public research repository using GitHub Actions; do not modify local OSS Toolkit, production branch, upstream PR or backend. Recheck upstream heads before starting; pinned R2/R3 baseline remains reference. If a patch cannot apply cleanly, record that result; do not silently resolve by changing behavior. A comparison against changed baseline requires a fresh matched control.

## R5A comparison matrix

| Variant | Change | Purpose |
|---|---|---|
| B0 | pinned unmodified production code (identical test-only R2F setup correction if running native suite) | reference |
| A1 | exact upstream #1522 head/base diff applied without behavioral edits | assess already-proposed work independently |
| A0 | research-only narrow viewport/post-render separation using live layer data, no persistent view cache | isolate cost of event separation vs view-object reuse; skip if no meaningful distinguishable experiment |
| B1 | narrow filter semantic notification, OD consumer first | avoid real redundant OD recomputation without changing public filter event/operation or other subscribers |
| B2 | extend B1 to SG only after verifying SG full relevant presentation input and selected projection | distinguish domain and presentation; optional, not presumed equivalent |
| A1+B1 | combine only after standalone success and clean application | measure independent additional value and interaction |

Do not build C (general change set) or D (headless core) in first experiment. A0 and A1 compete for same surface, not additive. #1521 fixed to absent in primary comparison; optionally repeat with #1521 held constant across all variants to avoid attributing owner-lookup improvement to event change. No other unrelated PR mixed. R5 does not need six variants executed before results: first apply A1 cleanly and B1, then assess whether A0/B2/combined warranted.

## Prototype B1 narrow contract

Keep FilterService.filter and Operation exactly as existing code. A dedicated internal semantic notification (name TBD) is triggered on existing filter mutation path: default to full semantic invalidation, special-case proven direction-arrow toggle only when temporary global override was false and no other semantic changes occur. Capture override before filterChanged resets it. When override was true, fall through to full, even if actual visible scope happens to equal. Avoid replacing general filter stream, avoid per-action full DTO hash, avoid new persisted cache. For OD, skip loadMatrixData only on proven independent event; retain render if visual state requires it. Consumer-specific event must be emitted in a defined order, no duplication of recompute. Ensure first BehaviorSubject/initial load and teardown semantics unchanged; if no reliable boundary found, preserve old subscription rather than add brittle inference. Do not optimize arbitrary category/label/symmetry filter, selected scope, note changes or geometry yet. Evaluate asymmetry arrow after independent proof. Do not use outbound Operation as internal truth.

## Test and evidence gate

A. Functional hard gate (zero unexpected differences; comparison must wait for stable intended boundary, not hide timing regression):
- Full native frontend suite (same pinned dependencies and same test-only fixture fix for every variant); preserve raw failures.
- R2G four connectivity/density/one-way variants and R3 positive controls, compare exact relevant graph/OD projection as appropriate; no-op plus actual timetable/frequency/transfer-time edits. Verify active override → cosmetic toggle positive case updates OD and preserves public operation.
- Real main SVG gesture replay: wheel, pan, selection, hover, drag preview/cleanup/background deletion, switch mode, active filter, mixed edits, load/undo and variant recenter; actual click/move where possible. Compare visible entity identities, labels and geometry within predeclared tolerance (exact stable identity/time fields), not just total descendants. Test deferred tasks after destroy and load; no stale references or skipped required redraw. Use #1514 Playwright harness if cleanly applicable; otherwise use repository-owned minimal browser harness.
- Full extent SVG/PNG export at different zoom/LOD/filter, immediate export after queued viewport change, restored LOD/viewport; check SVG structure, required element IDs, bounds, text and sampled image comparison. Explicitly test synchronous export path, no async bypass.
- OD/SG actual mode lifecycle separate from main editor, not synthetic concurrent cull as representative workflow. Direct output and active consumer compare. SG extension needs full relevant fields/visual output, not only previous partial projection.
- DTO, selection/active saved scope, undo stack restoration, dirty state, snapshot payload/order, anti-echo host note sync and Operation payloads/order. Backend transport stubs explicitly labeled; do not claim real PostgreSQL E2E.
- Preserve outstanding R1C gaps as known constraints. Re-run targeted R2H probes; all 89 families have partial coverage, not all full accepted. Ten unresolved OD cells remain conservative fallback, especially multi-move/order/scale/align/capacity/traffic side. Scenario isolation and rollback are deferred full acceptance gaps; test any changed lifecycle boundary directly. No weakening oracle for PASS.

B. Measured benefit gate:
- Test representative 1x, 10x replicated and R2G density fixtures (same inputs, same output pairs, same browser/lockfile). Alternate variants in same runner where practical, repeat independent jobs; fixed seed/native random seed recorded; separate instrumentation and low-overhead timing. 6 warmups and >=40 repeated UI actions per selected fixture, 6–10 repeated expensive OD/SG actions; report individual samples p50/p95 and per-run medians, don't claim production distribution from small samples.
- Record sync handling and input-to-next-paint with actual browser if reliable, long tasks, render/post/route/PK/OD/SG invocation counts, DTO serialization attempts vs persisted snapshots, CPU attribution and forced-GC retained heap trend with same scenario lifecycle/order. Artifact raw logs and environment. Do not treat rAF intervals as proof of frame rate; no timing comparisons from heavily instrumented traces.
- A targets redundant domain broadcasts from ordinary viewport actions and post-display amplification. B targets OD graph computations on ordinary cosmetic filter events with unchanged effective scope. Report counts avoided and overhead in unchanged and changed-scope cases. Positive controls must still compute. No fabricated speedup; narrow hypothesis is zero unnecessary graph recomputes for specifically proven case, not zero all rendering.
- No pre-committed percentage threshold since user has not set one and real planner frequency is unknown. Require reproducible material latency or resource benefit beyond observed between-run noise, no material regression on small normal workloads or relevant positive controls. If uncertain, report uncertainty and stop rather than claim gain.
- Count production files/LOC, new subscriptions/cache/flags, lifecycle complexity, test maintenance burden and overlaps with existing upstream PRs. Reuse actual upstream work if sufficient. Prefer the least invasive candidate that demonstrates measurable benefit without hidden semantic regression.

C. Decision:
- If A1 passes and covers rendering cost, avoid competing A0 production proposal; record independent upstream evidence. If A1 does not apply, document conflict and don't synthesize a different PR. If A0 offers comparable value with simpler lifecycle, discuss tradeoff without upstream action.
- If B1 is correct but cost/usage benefit negligible, retain B0/accepted upstream improvements, no broadened refactor. B2 only after independent positive benefit evidence and sufficient SG oracle.
- If remaining repeated dependency ambiguity demonstrably prevents substantial improvement, compare C limited prototype; D only with concrete product requirements (not speculative AI).
- R5 passing subset is not R6 migration authorization or upstream PR gate. R6 requires selected candidate review, rebase against then-current upstream, full changed-surface tests, compatibility/deprecation plan, and user decision.

## Revised scope — principles-led, not PR-led

Follow [R4 engineering principles](R4-engineering-principles.md) where they supersede the initial shortlist. A0 can be independently assessed regardless of #1522/#654 WIP; A1 is only an external control. Add P1 (existing service signatures vs minimal explicit parameterized seam) and P2 (add/update/delete lifecycle and change-impact test). Require GUI/programmatic parity, explicit target independent of unrelated selection/viewport, operation-specific validation, reference cleanup, undo/dirty/host contract, and scenario context isolation where feasible. Separate unmounted UI from actual headless runtime. Compare real code/change footprint and hidden coupling; no automatic full rewrite, generic command bus or AI implementation. Batch representative tests, retain all unresolved gates, no production or upstream action.

## Parameter-first planning workflow

See [R4 parameter-first planning](R4-parameter-first-planning.md). Compare DTO-first existing editor, explicit domain seam, and browser-independent core feasibility. P1a explicit train target for section creation, P1b explicit OD query scope, P1c candidate DTO/manual edit roundtrip, P2 isolated lifecycle and no-document feasibility. Maintain distinct planning request, operation parameters and actual scenario DTO. No optimizer/AI or full rewrite implied; no new CI started.
