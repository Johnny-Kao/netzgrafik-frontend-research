# R4 revision — engineering principles and parameterized planning interface

Date: 2026-12-12. User direction: correctness, stability, functionality, efficiency, long-term maintainability (addition, modification, deletion), avoid excessive object coupling, enable future AI integration through parameterized operations. This supersedes the previous performance-first shortlist and the assumption that unfinished upstream work constrains our target design. No production architecture chosen, no implementation or upstream action.

## Decision hierarchy

Hard gates (not exchangeable for speed): correct domain results and invariants; stable execution and lifecycle; preservation of all legitimate existing business capabilities and manual workflows. Existing bugs are not an intended contract, but behavior changes must be separated and justified. Compare surviving candidates on efficiency (latency, CPU, heap, redundant computation), maintainability and explicit programmatic usability. No arbitrary weighted score, no invented user frequency or performance threshold.

#654, #1614, #1522 and other unmerged PRs are independent research/WIP and integration context, not target-design dependencies or vetoes. Evaluate our design independently on pinned baseline; compare accepted/current upstream work as useful control, re-evaluate conflicts only at integration. Do not submit duplicative PRs without separate review.

## Coupling: preserve real business dependencies, remove accidental dependencies

- One authoritative owner for each semantic state; distinguish persisted timetable/topology, persisted layout and settings, active scope/selection, presentation and derived outputs. No hidden duplicate truth or global cache merely to avoid scans.
- Prefer explicit local contracts, stable identities and ownership; direct model references are acceptable within an aggregate if they preserve invariants and lifecycle. Do not mechanically replace every reference with ID lookup or add event buses/DI interfaces without benefit.
- Separate GUI input resolution (which entity is selected, which button/mouse gesture) from domain operations; selection and filter can be legitimate business inputs, but should be supplied explicitly when invoking a reusable operation. Avoid dependence on browser globals for core calculations where feasible.
- Mutations should preserve links, cleanup and affected-state rules on add/update/delete; dependent consumers must not need synchronized manual changes across unrelated modules. Keep fallback full recomputation for unknown dependencies. Never treat a local graph edit as proof of local OD result impact.
- Existing successful frequency modification already has coherent observed timing notifications; reuse it where possible. A new interface is not a justification for new transaction framework, parallel model, serialization format or broad rewrite. Failure/rollback semantics must be characterized; no false guarantee.

## Parameterized operation boundary (conceptual, not a mandated new framework)

Input: explicit operation-specific typed parameters (e.g. trainrunId, frequencyId, offset). Scenario context belongs to the owning instance or explicit handle; avoid global selection as implicit target. Where business scope matters use an explicit validated selection/filter scope or documented resolved IDs. Validate operation-specific parameters and domain invariants using the same existing logic; do not duplicate rules in UI/AI adapter. Return/observe structured success, no-op or failure as appropriate, actual affected entities/fields where justified, and diagnostics sufficient for deterministic testing and consumers. Preserve existing public Operation, DTO/version/undo semantics including host note anti-echo. Internal change descriptions are not the public Operation stream.

Examples for feasibility probes (not final API):
- changeFrequency({trainrunId, frequencyId, offset})
- setConnectionTime({nodeId, minutes})
- add/delete a graphical connection by station and section IDs, distinguished from passenger transfer time.
- queryOriginDestination({originIds, destinationIds, effectiveTrainScope, connectionPenalty}) only after defining existing OD semantics; don't silently change square-matrix output, time horizon or selection behavior.
- add/update/delete note using explicit identity/fields; avoid external echo.
Parameters do not mean arbitrary key/value mutation, or a generic setter bypassing validation. Do not require a separate HTTP/MCP/LLM layer, authentication changes, actual AI calls, or complete headless deployment in R5. Future AI is an intended consumer of a stable business interface, not a standalone source of value or alternate implementation.

## R5 revised candidate portfolio

B0 reference. A0 independent lightweight rendering boundary, A1 exact #1522 as comparison if cleanly applicable; no dependency on pending PR. B1 narrow semantic invalidation preserving full fallback. P1 parameterized domain-operation/query seam: evaluate existing service signatures first, then smallest adapter or extraction needed to invoke a representative update and query without implicit GUI selection. P2 add/update/delete extension/change-impact exercise; compare maintenance and correctness against original using actual scenarios. Evaluate a small typed Change Set only if P1/B1 demonstrate an unmet dependency need; whole core extraction remains a conditional option, not automatic. P1 may use the existing public methods with no new interface if already adequate. No need to run every variant at once; prioritize independent value, keep shared benchmarks and batch tests.

## Additional acceptance tests

- Add/update/delete lifecycle: valid identities and references, removal of dependent links, cleanup, undo, no stale subscriptions/derived state; representative Node/Trainrun/Connection/Note operations, with actual domain-specific expectations rather than generic CRUD.
- Change-impact audit: for representative new option/operation, modified existing rule, removed entity/feature, identify exact owners, consumers and test changes, production file/LOC and dependency edges touched, duplicated rules, hidden state. Compare actual small controlled implementation or source-trace evidence; a smaller file count alone is not proof of maintainability.
- Programmatic vs GUI parity: same explicit input/initial DTO yields equivalent relevant domain state, query results, validation/no-op/failure, history, and public operations (except intentional host anti-echo). Select unrelated objects and change viewport before programmatic invocation; target must remain explicit. Verify no DOM event requirement for tested operation; distinguish no mounted UI from true no-browser runtime. Two isolated instances/scenarios with differing data/traffic side where feasible; otherwise document blocker and retain conservative boundary.
- Preserve manual editing, full export/print and native regression gates. Explicit error/cancellation and cleanup branches; no assertion weakening. Full R1C acceptance, rollback, scenario isolation and real backend constraints remain open until demonstrated.

Outcome: R4 is a principles-led comparison, not a decision to build AI-first or rewrite. R5 tests must establish independent value and explain which dependencies should remain, be narrowed or be removed. Do not select C/D just because they sound cleaner; do not reject them solely due to WIP conflicts. No external PR before separate approval.
