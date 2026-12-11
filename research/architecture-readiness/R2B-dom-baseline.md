# R2B — Mounted editor and SVG baseline

Status: PASS (1/1 research spec, 7 scenarios). Pinned upstream 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d; workflow ab125ec83025cda20a58fd0fb97f44e44ffe8a82. [GC #48841582939](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48841582939) completed successfully. [Raw parsed evidence](evidence/R2B-dom-baseline.json), [probe](r2-dom/architecture-dom.spec.ts), [R2A service baseline](R2A-runtime-baseline.md).

A real EditorMainViewComponent and EditorView were instantiated with real services and an SVG attached to document.body in Chrome Headless, without the entire Angular app or backend. Same native 5-node/8-section fixture. Calls counted using Jasmine call-through spies; synchronous SVG-subtree mutation records taken using MutationObserver.takeRecords immediately after each action. DTO reads counted before final oracle comparison. Measurements include instrumentation overhead; they are single observations on a small fixture, not p95 user latency.

| Scenario | Post-display | PK rebuild | DTO read | Attribute records | Child-list records | Direct added/removed nodes | SVG descendant count | Sync ms | DTO unchanged |
|---|---:|---:|---:|---:|---:|---:|---|---:|---|
| viewport_unselected | 6 | 0 | 2 | 0 | 0 | 0/0 | 154→154 | 2.0 | true |
| selection | 6 | 6 | 2 | 1012 | 175 | 160/15 | 154→150 | 10.2 | true |
| viewport_selected | 6 | 5 | 2 | 0 | 4 | 2/2 | 150→150 | 2.3 | true |
| actual_zoom_in | 12 | 10 | 1 | 1 | 8 | 4/4 | 150→150 | 4.0 | true |
| actual_recenter | 6 | 5 | 2 | 501 | 78 | 76/2 | 150→203 | 4.1 | true |
| direction_arrow_toggle | 6 | 5 | 2 | 1297 | 205 | 195/10 | 203→203 | 4.8 | true |
| section_stop_count_edit | 1 | 1 | 2 | 173 | 30 | 27/3 | 203→204 | 2.9 | false |

MutationObserver records reflect calls/mutations, including repeated writes and movements, not number of unique objects, net additions, paint, layout or visual pixels changed. Added/removed count direct nodes per record; descendant totals can differ because detached/added subtrees contain descendants. Timing only covers synchronous action, excluding debounce and paint. Do not compare these values as production benchmark or add them to R2A timings.

## Observed behavior

- Unselected direct viewport refresh: 6 actual layer display calls and 6 post-display calls; no SVG mutation records. Five PK render invocations in R2A, no projection rebuild without selected trainrun.
- Selected direct viewport refresh: 6 display/post-display calls, 5 PK builds, 4 child-list records; no persisted DTO change.
- Real SVGMouseController.zoomIn: 2 cull invocations and 12 display/post-display calls, 10 PK rebuilds, one DTO read (existing undo skip in action path). Only 1 attribute record and 8 child-list records. This validates double-callback amplification on a real action, not just two artificial calls.
- Real recenter: six display/post-display and 5 PK builds, with genuine culling-driven SVG additions/removals. Do not eliminate necessary rendering on viewport change.
- Selection and direction-arrow toggle: large mutation-record counts despite unchanged DTO. This warrants examining style-specific invalidation and keyed rendering, but does not establish that all mutations are redundant or that PR #1522 is unnecessary.
- Actual stop-count edit: one layer display and post-display, one PK build, changed DTO. Existing domain update granularity is already selective in this case.

## R2 status and gates

Native 670/670, service probe 1/1, mounted SVG probe 1/1 PASS, both research GC completed. Seven scenarios in each probe overlap; count as two distinct measurement contexts rather than 14 unique business operations. This is sufficient to establish the initial event amplification as a measured finding, not to pick an architecture.

Still required: scale tests (representative and large datasets, same deterministic workload, repeat samples), real mouse pan/drag and LOD thresholds, SVG export and mode transitions, active OD/SG/occupancy computation, backend and full acceptance scenarios, CPU/heap delta/frame profiling, planner-confirmed workload weights. R2 remains OPEN. No production logic, upstream branch or PR altered. No proposed target selected.

Suggested next R2C: measure cross-view computation and large-fixture scaling separately. Prioritize scenarios where source evidence or actual action measurements indicate event amplification. Compare existing upstream PRs only after a trustworthy matching baseline, and distinguish required behavior from avoidable work.
