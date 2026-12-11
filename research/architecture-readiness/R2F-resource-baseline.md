# R2F — Low-overhead latency, sampled CPU and retained-heap characterization

Status: scoped R2F PASS after controlled reproduction and identical test-only lifecycle correction; R2 remains open. [GC #48859488508](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48859488508), workflow commit 44a387bfaa599eb50cc9e6314620a00465f67e0e. Both jobs pinned to upstream 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d; exact #1521 patch applied only in separate comparison checkout. No upstream production edits.

## Method

- Full native tests on baseline and patched version before research instrumentation.
- [Resource spec](r2-resource/architecture-resource.spec.ts): 1x and disconnected 10x demo fixtures; same local viewport and selected trainrun as R2D/E. No per-method spies, high-frequency wrappers or MutationObserver during timing.
- Five action groups (viewport, wheel, pan, selection, arrows), 40 samples each after six warmups. Action synchronous duration and requestAnimationFrame-to-next-requestAnimationFrame interval recorded separately. Interval is a scheduling/interaction proxy, not actual presentation timestamp or input-to-paint. Synthetic gestures, not real user frequency. Two separate CI runners; compare cautiously and repeat if variance matters.
- Five batches of 40 repeated wheel/pan actions; heap snapshots after three explicit GC calls and settlement. Report whether GC is exposed; performance.memory is browser JS heap estimate, not total RAM or retained-object attribution. Unchanged DTO and SVG descendant counts checked/reported, but no heap-snapshot dominator analysis or leak conclusion.
- [Local Chrome profiling driver](r2-resource/profile-local-chrome.mjs): attaches only to CI browser localhost debug port, uses V8 Profiler sampling at 1ms during a separate scripted gesture phase. Raw .cpuprofile and summary JSON saved as GC artifacts. Idle/wait samples included; do not use raw wall profile as CPU utilization. Validate capture completeness and actual call frames before interpreting. Source maps are not enabled in this initial experiment.
- Preserve failures and limitations. If profile handshake or Chrome GC unavailable, do not present those measurements as valid.

Remaining R2 work: dense/connected fixture with real transfer opportunities, deeper analysis and batch-edit positive controls, 89 acceptance families including actual backend, planner validation/frequency. Target architecture not selected. R3 will organize required dependencies and measured redundancy; R4 compares architectures, R5 validates and R6 plans incremental transition.

## Attempt 1 failure and corrective experiment

Original GC #48859488508: patched job 150246199390 native 670/670 and resource 2/2 PASS, evidence [JSON](evidence/R2F-attempt1-pr1521.json). Baseline job 150246200366 aborts at 229/670, two tests not run due to failed beforeAll, then disconnect. The log explicitly reports undefined loadNetzgrafikDto at trainrunsection.helper.spec.ts:457. Outer beforeEach (line 39) creates DataService; nested beforeAll (line 456) uses it before the outer beforeEach runs if no earlier test initialized the shared variable. This is a source-supported order dependency, not a demonstrated production failure or effect of #1521. Prior unmodified native suite PASS confirms the failure is not invariant.

Workflow commit 427b7762abfb0f81b6d8d99dc82be5203554ee5a: reproduce original dependency in an isolated focused suite (temporary fdescribe, restore afterward); apply identical one-line beforeAll→beforeEach test-only lifecycle correction to both baseline and #1521 checkouts, then run all 670 tests and resource measurements again. Preserve original failure; do not describe corrected run as untouched upstream. No upstream changes or PR. Controlled rerun results pending.

## Attempt 2 complete

[GC #48861258712](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48861258712): original failure reproduced by focused nested suite before correction; both 670/670 native and 2/2 resource tests pass after identical test-only beforeAll→beforeEach change. [Raw evidence](evidence/R2F-resource-baseline.json). Raw CPU profiles uploaded by workflow. 800 latency samples across variants and scales; separate CPU and heap workload. No upstream modification.

| Dataset | Action | Baseline sync P50/P95 ms | #1521 sync P50/P95 ms | rAF intervals >25ms baseline/patched (40 each) |
|---|---|---:|---:|---:|
| demo_10x | viewport | 6.8 / 10.1 | 5.3 / 6.0 | 0 / 0 |
| demo_10x | wheel | 13.8 / 15.1 | 10.0 / 12.2 | 0 / 0 |
| demo_10x | pan | 21.0 / 22.7 | 15.7 / 20.8 | 0 / 1 |
| demo_10x | selection | 11.9 / 14.9 | 11.8 / 15.6 | 1 / 0 |
| demo_10x | arrows | 7.9 / 9.9 | 5.9 / 8.8 | 0 / 0 |
| demo_1x | viewport | 0.8 / 0.9 | 1.2 / 1.6 | 0 / 0 |
| demo_1x | wheel | 2.1 / 2.7 | 3.0 / 4.4 | 0 / 0 |
| demo_1x | pan | 2.9 / 3.1 | 3.3 / 4.8 | 0 / 0 |
| demo_1x | selection | 2.9 / 3.1 | 2.9 / 3.7 | 0 / 0 |
| demo_1x | arrows | 1.7 / 2.0 | 2.1 / 2.5 | 0 / 0 |

10x medians show reductions of 22% viewport, 28% wheel, 25% pan, 1% selection, 25% arrows. Small fixture results mixed. Separate CI runner variability and randomized dataset order are confounders; not a paired same-process speedup claim. R2E high-frequency method-wrapper latency is superseded by this low-overhead comparison.

10x CPU sample self attribution, baseline: getTransitionFromId 234.34ms, placeTextOnTrainrunSection 204.97ms, TransitionViewObject 117.21ms, doCullCheckPositionsInViewport 110.78ms; #1521: placeTextOnTrainrunSection 217.40ms, getViewboxProperties 108.21ms, TransitionViewObject 77.26ms. getTransitionFromId no longer in reported top 30 after patch; consistent with zero nested scans measured in R2E. Sampling includes idle and browser/GC work; do not equate raw profile totals with CPU utilization or directly compare absolute sampled times across runners. Raw profile and summary are artifacts.

All rAF P50/P95 mostly ~16.7ms. The measured rAF callback delta is not a trustworthy input-to-paint or dropped-frame metric: some synchronous action times exceed that interval. No claim of stable 60fps. Real browser tracing/presentation timestamps needed if frame latency is a decision gate.

Forced-GC 10x JS heap: baseline 58,452,018→58,698,214 bytes (+246,196), patched 59,929,094→60,057,558 (+128,464) over 200 actions. Both SVG descendants 114 and DTO unchanged. 1x heap initial values confounded by randomized test order and previous fixture cleanup; do not compare retained heap across scales/variants as isolated memory delta. No leak/no-leak conclusion. Full heap snapshot dominator analysis not completed.

R2F scoped PASS; no choice of TO-BE architecture. R2G requires genuinely connected and higher-degree fixtures, transfer and timetable-edit controls. R2H requires remaining acceptance scenarios and backend evidence. Real planner frequency and validation remain external gaps.
