# R2F — Low-overhead latency, sampled CPU and retained-heap characterization

Status: initiated, no result yet. [GC #48859488508](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48859488508), workflow commit 44a387bfaa599eb50cc9e6314620a00465f67e0e. Both jobs pinned to upstream 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d; exact #1521 patch applied only in separate comparison checkout. No upstream production edits.

## Method

- Full native tests on baseline and patched version before research instrumentation.
- [Resource spec](r2-resource/architecture-resource.spec.ts): 1x and disconnected 10x demo fixtures; same local viewport and selected trainrun as R2D/E. No per-method spies, high-frequency wrappers or MutationObserver during timing.
- Five action groups (viewport, wheel, pan, selection, arrows), 40 samples each after six warmups. Action synchronous duration and requestAnimationFrame-to-next-requestAnimationFrame interval recorded separately. Interval is a scheduling/interaction proxy, not actual presentation timestamp or input-to-paint. Synthetic gestures, not real user frequency. Two separate CI runners; compare cautiously and repeat if variance matters.
- Five batches of 40 repeated wheel/pan actions; heap snapshots after three explicit GC calls and settlement. Report whether GC is exposed; performance.memory is browser JS heap estimate, not total RAM or retained-object attribution. Unchanged DTO and SVG descendant counts checked/reported, but no heap-snapshot dominator analysis or leak conclusion.
- [Local Chrome profiling driver](r2-resource/profile-local-chrome.mjs): attaches only to CI browser localhost debug port, uses V8 Profiler sampling at 1ms during a separate scripted gesture phase. Raw .cpuprofile and summary JSON saved as GC artifacts. Idle/wait samples included; do not use raw wall profile as CPU utilization. Validate capture completeness and actual call frames before interpreting. Source maps are not enabled in this initial experiment.
- Preserve failures and limitations. If profile handshake or Chrome GC unavailable, do not present those measurements as valid.

Remaining R2 work: dense/connected fixture with real transfer opportunities, deeper analysis and batch-edit positive controls, 89 acceptance families including actual backend, planner validation/frequency. Target architecture not selected. R3 will organize required dependencies and measured redundancy; R4 compares architectures, R5 validates and R6 plans incremental transition.
