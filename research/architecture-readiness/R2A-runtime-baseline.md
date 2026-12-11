# R2A — Measured service-level baseline

Status: PASS for native suite and service probe only; R2 remains open. Baseline 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d, research workflow commit 2fadfd8191c38d7e55c4b225bd58a3131be65723. [GC #48841107284](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48841107284) completed successfully; job 150181011506. [Raw parsed evidence](evidence/R2A-baseline.json). [Probe](r2/architecture-baseline.spec.ts). Upstream source was checked out separately: the research branch diverges in 38 files under src/package/config from pinned source. No production files edited.

- Native suite: 670/670 PASS, Chrome Headless Linux x86_64.
- Runtime probe: 1/1 PASS; 7 measured operations using actual services, native fixture (5 nodes, 8 sections), real Undo/AutoSave subscribers, no mounted main editor. Autosave reset enabled, no backend upload connection; 380 ms settle per operation. Actual notification order in JSON.
- Browser: Chrome 158; runner Ubuntu. Timings include instrumentation, only sync action, not browser paint or debounce delay.

| Scenario | Layer emissions | PK render calls | PK rebuilds | DTO reads | Undo push calls | DTO unchanged | Sync ms |
|---|---:|---:|---:|---:|---:|---|---:|
| viewport_unselected | 6 | 5 | 0 | 2 | 1 | true | 0.10 |
| select_trainrun_and_section | 6 | 7 | 6 | 2 | 1 | true | 0.90 |
| viewport_selected | 6 | 5 | 5 | 2 | 1 | true | 0.30 |
| viewport_selected_undo_ignore | 6 | 5 | 5 | 1 | 1 | true | 0.30 |
| two_viewport_refreshes_same_task | 12 | 10 | 10 | 2 | 1 | true | 0.30 |
| direction_arrow_filter_toggle | 6 | 5 | 5 | 2 | 1 | true | 0.60 |
| section_stop_count_edit | 1 | 1 | 1 | 2 | 1 | false | 0.20 |

Layer emissions sum node, transition, connection, note and section streams; does not count trainrun/filter emissions. Not measured main editor display calls. DTO reads count actual getNetzgrafikDto calls after resetting spy counters, before final oracle comparison. Both Undo and AutoSave perform serialization in their normal inspected paths; no global JSON.stringify instrument was used. No actual save count claimed.

30 selected viewport service-only iterations: p50 0.10 ms, p95 0.20 ms; used JS heap snapshot 28443820 bytes. These tiny-fixture measurements are timer-resolution limited and do not support claims about user-perceived latency or memory delta.

## Findings

1. Confirmed static R1 counts: viewport emits 2 node, 1 connection, 1 transition, 1 note, 1 section notifications. Five PK.render invocations; no PK projection if no selected trainrun, five if selected. DTO unchanged. Two same-task refreshes double layer and PK work while change detection is debounced once.
2. Selecting a trainrun and section causes 7 PK render calls, 6 actual projection rebuilds; intermediate state can be observed. No DTO change in this fixture.
3. Explicit Undo ignore flag reduces DTO reads from 2 to 1 without reducing any layer notification or PK rebuild. Real mouse paths have their own suppression semantics; direct cull call without ignore is not equivalent to all real pan gestures.
4. Direction arrow filter toggle emits FilterSettingOperation, five PK projections, six layer emissions, unchanged serialized DTO in this fixture. This does not imply that all filters are cosmetic or unsaved in every case.
5. Actual stop-count edit emits one section operation, one section notification and one PK build, changed DTO. Distinct business edits and view actions have demonstrably different required outcomes but current streams do not encode the distinction directly.

## Open scope

Mounted SVG/main controller probe (separate workflow) is needed to verify actual layer display/post-display and DOM mutation counts. Large fixture scale, latency distribution and render/paint measurements, OD/SG/node occupancy, backend concurrency and full 89 scenario execution remain open. Real per-operation user frequency is unknown. No architecture change selected or measured. R2A is a characterization baseline, not R2 sign-off.
