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
