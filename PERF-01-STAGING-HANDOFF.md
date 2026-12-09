# PERF-01 Research → Staging handoff

Authorized 2026-12-09 JST: contributor explicitly confirmed promotion of PERF-01 only to Johnny-Kao/netzgrafik-editor-frontend, staging/perf-01-port-lookup; no upstream issue or PR.

Base: OpenRailAssociation/netzgrafik-editor-frontend main ede0ececd861da88d112b12d5269397310a21324. Selected delta: 019e690b24666d8aa56ff672eac48ac13846cecd, src/app/models/node.model.ts and src/app/models/node.model.spec.ts only. Reconstruct production and regression commits from exact base, not research history. No PERF-02, PERF-03, research workflows or datasets in submission branch.

Root cause: repeated identical port lookup inside each transition predicate; hoist lookup before scan. Preserve transition order, directional precedence, undefined result for missing port/transition, model representation. No caching, no new persistent state. Alternative persistent port index would add invalidation/state complexity; no need for this limited change. PERF-02 is separate and not promoted.

Research GC 48270140526: baseline 669/669, PERF-01 671/671, PERF-02 672/672, combined 674/674, benchmarks 5/5 each, checksum match. PERF-01 native real-data lookups 17.4→8.0 ms, synthetic station-230 175.2→3.9 ms; real-data iterator 12.5→15.9 ms, inconsistent with local replay. Synthetic iterator timing on unchanged iterator also varied; do not attribute to PERF-01 without paired repeated measurement. Prior combined-upstream research independently supports compatibility, not submission evidence. UI benchmark incomplete; do not claim end-to-end latency or CPU/memory savings.

T3: pin exact fork HEAD and compare file hashes/delta to selected research. Native RED using regression spec on baseline, GREEN/full native test on candidate, upstream formatter/lint/null/builds/commitlint/Docker build without push. Replay identical benchmark and pinned fixture on baseline and candidate, alternating ordering in repeated trials on same runner; compare checksums, report per-run medians and variation. CPU/RSS are process-wide proxies, not browser heap/GC; distinguish missing instrumentation. Preserve failing runs; no promotion to upstream without separate approval.
