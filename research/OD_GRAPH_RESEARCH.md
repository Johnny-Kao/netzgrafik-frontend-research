# OD graph correctness research — 2026-12-04

Upstream baseline: OpenRailAssociation/netzgrafik-editor-frontend @ 83579f1.
Independent repository; research only. No upstream publication or production changes.

## Scope

Prioritize shared graph/iterator correctness and ordinary timetable workflows, not UI cosmetics or micro-optimizations. The original CI, release and Dependabot configurations were archived under research/upstream-ci; the new native test workflow is manual only, read-only, and bounded to 15 minutes.

## Candidate ledger

| ID | Root-cause hypothesis | User-facing consequence | Decision |
| --- | --- | --- | --- |
| NGE-02 | getRootIterators returns a single iterator per trainrun; buildSectionEdges only consumes that iterator despite support for disconnected parts. | A valid disconnected portion of a trainrun disappears from OD Matrix and shortest-distance analysis. | P0; S potential, native verification |
| NGE-01 | Section ID is replaced by a representative ID when non-stop sections are collapsed, but analytics first-hop filtering compares the original selected section ID. | Selecting an express departure can report a reachable destination as unreachable. | P0; S potential, native verification |
| NGE-03 | sectionExpansion shares representative IDs across directions and reconstruction reverses flattened results. | Reverse paths can reconstruct in forward order; renderer derives direction from adjacent sections. | P1; likely related to NGE-01, do not treat as independent PR without design review |
| NGE-04 | Loop handling may skip/repeat a section. | Unproven normal-workflow impact. | Park; existing loop issue history |
| NGE-05 | Backward travel time warning threshold uses 1 rather than the configured precision-based minimum. | Potential inconsistent warning for fractional-minute travel times. | Park; not high leverage, investigate contract only if needed |

## Local source-contract run

Node v26.12.1, local tsc compiler; executed upstream graph and iterator code plus extracted root-selection/filter methods. Narrow model doubles; not a native integration test. Initial compiler harness setup attempts failed; corrected harness executed nine checks, six PASS and three expected baseline contract failures.

- PASS: stopping-service first-hop control
- PASS: unrestricted express reachability
- FAIL: forward express selected section, expected reachable, actual unreachable
- PASS: reverse express selected section
- PASS: forward expansion order [11,12]
- FAIL: reverse expansion order expected [12,11], actual [11,12]
- PASS: first disconnected part reachable
- FAIL: second disconnected part expected reachable, actual unreachable
- PASS: no fictitious connection between disconnected parts

## Upstream overlap

Historical PR #903 shares the analytics/OD graph implementation. Closed #922 concerns missing directional paths; closed #285 concerns consecutive-time propagation on disconnected trainruns, not the same graph root-selection mechanism. Closed #951 / unmerged #1184 concern iterator loops. Current open #1579/#1569 (time editing) and #1522/#1521 (rendering) are outside this batch. Exact duplicate status remains provisional pending detailed history review before any staging.

## Native verification

A focused Jasmine test file uses the upstream native fixture and actual model/service classes, including deleting a middle section using the normal service operation, and controls for stopping, unrestricted express, both directions, and no fictitious bridge. The first-hop tests isolate the trainrun by stubbing only the visibility query. Do not infer full suite correctness or staging readiness from the local harness. No fix is applied.
