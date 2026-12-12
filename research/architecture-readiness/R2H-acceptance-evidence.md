# R2H — Acceptance evidence reconciliation

Status: native Frontend and Backend suites PASS; assertion-level reconciliation remains open. R2G scoped PASS (3/3). Original 67 + expanded 22 = 89 scenario families in [R1C](R1C-acceptance-matrix.md). [Evidence ledger](r2-acceptance/coverage-inventory.json) preserves all IDs, action definitions, acceptance oracles, native test candidates and research-probe evidence. Initial research-only mapping: 16 partial, 73 not mapped; 0 fully closed against the complete R1C definition. This is not an estimate of actual native test coverage; all native candidates await case-level assertion review.

## Execution

[GC #48866188889](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48866188889) (workflow initially triggered by cae7aeae659d8bc6aeb16fcda0ea4d9bee99842a, ledger commit 4da57ecbffa2f16be0c73e5f4a39e3cc6e5c4288 retriggers it; concurrency can cancel earlier #48866082427). Frontend pinned 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d with identical R2F test-only lifecycle correction, individual Karma outcomes recorded. Backend pinned a103a56ebb6943e037fae2dc7f01941c9d4d129b, Java 21 and native Maven verify, Surefire/Failsafe XML captured. Backend native tests use H2 and MockMvc, not production PostgreSQL or real frontend/browser-to-server E2E. No external live target or production data.

## Gate procedure

1. Verify both job outcomes and individual test evidence. Retain failed/skip results; do not infer cases passed solely from a filename or suite name.
2. For each scenario, map specific passed native tests to their asserted behavior using pinned source and actual runtime outcome. Distinguish full oracle coverage, partial evidence, and open cases. Native case names alone are not proof.
3. Prioritize new local acceptance probes for cross-view/edit/undo, saved filter scope, export and import/merge, and version/standalone lifecycle. Preserve observed behavior and label proposed business changes separately. Run full scenario sequences, not just single method timings.
4. Report what remains unverified (full SG projection, all UI/branch combinations, integration across frontend/backend, production DB semantics, planner workflow and frequencies). No architecture sign-off by test count. Do not silently relax R1C criteria to close the gate.

No production code changes, no upstream PR, no TO-BE choice. R2 can provide a documented technical baseline even with external user-frequency gap, but business sign-off must explicitly retain that gap. R3 is dependency and semantic requirement analysis; R4 architecture comparison; R5 validation; R6 migration planning.

## Native execution results and first review

GC #48866188889 completed successfully: frontend 670/670 (0 failed/skipped), backend 47/47 (6 unit, 41 integration; 0 failed/skipped). [All 717 individual case outcomes](evidence/R2H-native-cases.json). Frontend carries the same test-only lifecycle correction as R2F. Backend native H2/MockMvc verification is not PostgreSQL or frontend-to-backend E2E.

[First assertion-reviewed ledger](evidence/R2H-coverage-review-01.json): 89 total, 32 partially evidenced, 57 not yet mapped, 0 fully closed. 17 native scenario families reviewed against actual source assertions and passed case outcomes; 16 research probe families previously partial, with one overlap. The 57 are an audit backlog, not proven missing tests. Do not conflate these status counts with automated coverage percentage.

Next review: remaining native domain/integration test assertions, especially timetable edits, topology, labels, notes and resource semantics; then implement missing cross-view and end-to-end acceptance probes. No further CI launched merely to repeat the same suite. R2H remains open and R2 sign-off is not granted. No production code changed.

## Second review and targeted compound probes

[Second ledger](evidence/R2H-coverage-review-02.json), commit 62b4f2f3c49b1da4a78038dccc35558b2613de11: 64/89 partial, 25 not yet mapped, 0 fully closed. 56 families have native assertion-reviewed evidence; 41 reviewed in this pass (including two already reviewed). Domain topology, timetable locks/symmetry, note lifecycle/anti-echo, transfer, resource and SG fixture assertions now explicitly linked to passing outcomes. Duplicate titles counted, not treated as unique source IDs. Remaining audit backlog does not prove absence of tests.

[Compound probe](r2-acceptance/architecture-compound.spec.ts) on unchanged pinned production source; workflow b48862e4d4d7354b034d261a7bb15b240f95e1b2; [GC #48868329800](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48868329800). Three scoped cases: saved category filter and temporary override/reload (G01/G11/G12); ten LOD boundary values and forced FULL override (A04, service level only, not SVG/PNG export); real note and stop-count edit followed by two UndoService calls, selection and scope retained (J01/H01/D06, not keyboard replay). Full DTO equality is recorded separately in the Undo case; scoped invariants asserted. Results pending. No family closed merely by writing tests.

## Third review and consolidated batch

GC #48868329800: 3/3 PASS. [Compound evidence](evidence/R2H-compound-baseline.json). Filter override restored all five trains and the saved four-train scope, including after reload. All ten LOD thresholds and forced FULL override passed. Two domain-service undo calls restored full serialized DTO, note count, selected trainrun and scope. [Third ledger](evidence/R2H-coverage-review-03.json): 66 partial, 23 unmapped, 0 fully closed; 56 native assertion-reviewed families and 22 research-evidenced families.

To reduce CI overhead, [batch probe](r2-batch/architecture-batch.spec.ts) collects 18 independent tests targeting 17 previously unmapped families in one workflow: B06, C06, E03, G03, G05, X01, X02, X03, X06, X08, X10, X11, X12, X13, X14, X22 and L04 (SVG and PNG separately). [GC #48870926813](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48870926813), workflow commit 2785e9ae67b779dec29cde407b5fe72ccfa6868f. All use pinned production source; no native full suite rerun. Status pending. Preview uses local backend/version boundary stubs; print handler stubs actual print; search uses component methods; time slider tests only time slider service; invalid import tests rejection before mutation, not general transaction rollback; export captures local generated blobs, not full visual comparison. Therefore even passing probes do not imply complete R1C family sign-off.

The remaining six currently unmapped families outside this batch are B01 hover, B07 preview/drag termination, B08 dialog lifecycle, F02 connection pin drag, K03 corridor selection and X16 version conflict recovery. After the batch, reconcile actual outcomes (do not count failed tests as evidence), then group these six with remaining cross-view/branch-level oracle gaps. Real frontend/backend PostgreSQL end-to-end and planner validation remain separate gates. Do not use native or probe pass counts to claim 89/89.

### Consolidated batch result

GC #48870926813 completed 18/18 PASS (10.756 seconds of Jasmine execution). [Raw evidence](evidence/R2H-batch-baseline.json), [fourth ledger](evidence/R2H-coverage-review-04.json): 83 partially evidenced, 6 unmapped, 0 fully closed. All 17 newly targeted families acquired scoped evidence. No native full suite rerun; no production changes.

Specific limitations: non-stop filter fixture has zero non-stop-only nodes, OD pair does not prove penalty-driven path switching, print and preview use local boundary stubs, invalid import tests pre-mutation rejection only, exported SVG/PNG files verified structurally rather than against complete independent visual oracle. Dwell immediate notifications: node 1/section 0/operation 0; explicit propagation: section 1/operation 1. Full DTO restored by prior compound undo test.

Remaining unmapped B01/B07/B08/F02/K03/X16. Batch remaining interaction/corridor/version probes rather than one CI per scenario. Distinguish scoped technical AS-IS characterization from full 89-family acceptance. R2/R1 formal business sign-off remains open, no target architecture chosen.

### Remaining-family batch

[GC #48873323203](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48873323203), workflow commit 90172ce78523dab81ce0db62594d579fafd59aa6, [probe](r2-remaining/architecture-remaining.spec.ts), nine tests in one run. Targets all six unmapped families plus nontrivial non-stop filter control. B01 bound hover events in mounted main SVG; B07 direct preview cleanup and actual background-release deletion handler are distinct; B08 real controller dialog request observables, not mounted Angular dialogs; F02 inside/outside real drag callbacks with explicit source target, not full pointer trajectory; K03 SG1 node-vs-trainrun corridor scope with two connected nodes (branch/gap paths remain open); X16 real frontend version service with simulated local 409/refresh/retry boundary, not actual concurrent server or confirmation UI; G05 constructs a three-station trainrun and toggles non-stop at its middle station. No native suite rerun or production changes. Results pending; ledger remains 83 partial, 6 unmapped until verified.

Completion distinction: obtaining scoped evidence for all 89 families is technical characterization, not exhaustive R1C acceptance or business sign-off. Remaining branch-specific, visual, full-stack and planner gaps must stay visible; R3 may use this technical baseline without asserting complete business acceptance.

### Remaining batch attempt 1 — compile failure

GC #48873323203 failed at Angular compilation (TS2345), so 0/9 cases executed. X16 local variant fixture omitted required VariantDto fields (versions, isArchived, isDeletable); nested VersionDto also requires releaseVersion, snapshotVersion, comment, createdAt and createdBy. Research-only correction e3e4a768f928bb2678904060f3c69a3bf4eb5f9f constructs fully typed fixtures and updates version history on simulated refresh/save. No assertion weakened and no production code changed. Rerun all nine probes; evidence ledger remains 83 partial and six unmapped until actual outcomes verified.

### Remaining batch attempt 2 — shared fixture runtime failure

GC #48874170579, job 150298330489, compiled and executed 9/9, all formally failed due to uncaught TypeError: incomplete mounted controller VersionControlService stub lacks getAndClearVarianteChangedSignal. All nine R2H_REMAIN records appeared; no separate expectation failure found in reviewed log. Those records are diagnostic, not passing evidence. Source audit confirms the controller calls this method and preview checks getVariantIsWritable. Correction 97de029f4935a10c5c54819267c8fd96694dee73 replaces the incomplete stub with real standalone VersionControlService (no selected variant; null backend boundaries, autosave subscription gated by variant writability), with explicit teardown. X16 retains separate real service with simulated conflict boundary. All nine assertions unchanged; no upstream modifications. Rerun pending; ledger still 83 partial / 6 unmapped.

### Remaining batch attempt 3 — PASS

GC #48880275859, job 150319682857, completed 9/9 PASS (4.311 seconds Jasmine execution). [Raw evidence](evidence/R2H-remaining-baseline.json). Both earlier fixture failures resolved by typed DTOs and real standalone version service. All nine records matched. [Fifth ledger](evidence/R2H-coverage-review-05.json) now maps 89/89 scenario families to scoped evidence (56 native assertion-reviewed, 45 research-probe-evidenced, overlap 12). Zero unmapped; zero formally closed against complete R1C criteria. No production changes.

R2 technical characterization gate: scoped evidence inventory complete and R2A–H research runs passed in their defined scope. Suitable as input to R3 dependency analysis, without claiming full business acceptance. Remaining visual, pointer/branch, PostgreSQL and concurrent full-stack acceptance, real planner workflows and operation frequencies remain explicitly open. No target architecture selected. Formal full business sign-off not granted.
