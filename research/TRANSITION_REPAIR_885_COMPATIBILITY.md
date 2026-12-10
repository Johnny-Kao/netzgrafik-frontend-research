# #885 — conservative candidate compatibility checkpoint (2026-12-10 JST)

## Scope and exact bases
Main production base 34ce5f7d8ae02e5f0714b7180fb9379622d572e9. Prior conservative research f4001fef473520a468a7758fc4fbdc2f753adea3. Feature #654 head 279a681f73bd6cebb57f9c867f087d1cf3fbc608. No upstream branch changes. Separate baseline and candidate worktrees with exact dependency locks per branch. Main candidate retains the original local eligibility and full-trainrun attempt counts; final refinement calculates both endpoint eligibility values before mutation and returns before constructing the temporary endpoint array when no repair is required. Main production +30/-44, net -14, two files.

The direct main production patch does NOT apply cleanly to #654. Manual research-only adaptation (transition885-feature654-adaptation.patch) centralizes the local and full-trainrun entry points in NodeService but preserves #896's distinct global exactly-two-port rule, node deduplication, and explicit pairing. Adapted production +20/-22, two files. No change to #654's delete flags, event timing, or cycle policy. This is compatibility evidence for an adaptation, not a conflict-free merge or universal policy unification. The patch includes the feature-specific test instrumentation.

## Native results
- Main: baseline and final focused 55/55 on each of two independent runs. Final full 695/695 PASS. Existing 138 comparison records (27 individual deletes, 96 repeated deletes with timing and non-stop metadata, 3 combine workflows, 12 stress counts) exactly equal. Additional 14 event trace records exactly equal, covering 13 delete cases and a split/combine sequence. Total 152/152.
- #654: baseline and adapted focused 30/30 on each of two independent runs. Final full 680/680 PASS. 27 native delete transition snapshots and 14 event trace records exactly equal baseline, 41/41. Event traces record order, observable collection sizes and operation object/type, not complete payload equality. The actual native feature suite was executed, but no dedicated end-to-end browser interaction comparison.
- Both final worktrees: targeted lint, format, strict null PASS. Exact comparative logs and samples in transition885-compatibility-evidence.txt.

## Local repair microbenchmark
Chrome Headless 156 on same Mac, sequential runs, exact native models. 8 and 32 section chains; intact and one missing transition (remove then repair in timed loop). 2,000 warmup iterations; seven samples of 20,000 iterations per run; two independent runs per version; pooled medians over 14 samples. No timing threshold in tests. Main original candidate showed about 9–11% slowdown on intact routes in initial single-run measurements. Avoiding allocation on the zero-attempt path removed that cost. Final medians:
- main 8 intact: 16.20 -> 13.00 ms (-19.75%)
- main 8 one-missing: 34.80 -> 31.05 ms (-10.78%)
- main 32 intact: 65.25 -> 53.45 ms (-18.08%)
- main 32 one-missing: 143.15 -> 127.65 ms (-10.83%)
- feature 8 intact: 12.00 -> 11.90 ms (-0.83%)
- feature 8 one-missing: 21.60 -> 20.90 ms (-3.24%)
- feature 32 intact: 44.90 -> 44.95 ms (+0.11%)
- feature 32 one-missing: 88.80 -> 87.55 ms (-1.41%).

Microbenchmark only; no claim of general UI speedup, universal equivalence or full-system CPU/memory improvement. Minor #654 variations may be measurement noise. No GitHub Actions used during research. Reproduction: use matching package locks and CHROME_BIN; npm test -- --include=src/app/services/data/trainrunsection.service.spec.ts --include=src/app/services/data/trainrun.service.spec.ts --watch=false. For feature use exact pinned checkout, apply adaptation patch, npm clean-install; for feature baseline use only its test diff. Research final candidate is suitable for staging review, subject to explicit promotion gate, targeted upstream scope/deduplication check and consolidated exact-head CI. Do not publish without authorization.
