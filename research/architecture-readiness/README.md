# Netzgrafik Editor — Architecture Readiness for Automated and AI-assisted Planning

Date: 2026-12-12. Status: exploratory research; no implementation or upstream proposal.
Scope: current frontend business capabilities, execution architecture, rendering and future automation interfaces. The backend and external integration contracts require a separate audit.

## 1. Research objective

Preserve every legitimate planning capability and full manual editability while making the system easier to maintain, faster for existing workloads, and accessible to future automation or AI-assisted planning. AI is an optional future consumer, not a replacement for the planner and not a current implementation requirement.

The central hypothesis is that eliminating unnecessary work through clear responsibility and update boundaries may be more valuable than continuously optimizing individual functions or adding caches. Any architectural change must deliver standalone value without AI. Do not introduce an AI integration, MCP server, new framework, service split or generalized abstraction merely for future-proofing.

Separate business capabilities (what the system must do) from interaction mechanisms (how a planner or external consumer requests it). Preserve visual editing, review, correction, accessibility, export and established workflows. Do not assume GUI usage will disappear.

## 2. Official product direction

Sources: [Product vision](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/README.md), [Roadmap](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/ROADMAP.md), [Milestones](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/milestones).

The editor supports creating, modifying and analyzing regular-interval timetables, flexible levels of detail, graphical timetables, Perlenkette, network analysis and infrastructure estimation. The documented vision supports human planners in their creative process.

| Roadmap version | Documented goal | Status in roadmap |
|---|---|---|
| 2.12 | Port-ordering heuristic; collapsible nodes; robust auto-layout | Work in progress / auto-layout referenced PR |
| 2.13 | Dynamic zoom; alternated trainruns; cosmetic nodes | Planned, dates not confirmed |
| 2.14 | Node system improvement; variant comparison | Planned, dates not confirmed |
| Unscheduled | Business-rule conformity; merging variants | Unclear schedule / partially implemented |

Long-term goals: integration with timetabling, simulation and forecasting tools; compare forecast demand against planned supply; derive timetables automatically from demand; circulation and rolling-stock requirements; actual-versus-target mesoscopic infrastructure.

[PR #1449](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1449) is a draft experimental timetable optimizer using Large Neighborhood Search and Constraint Programming. It proposes bounded timetable changes, evaluates infrastructure KPIs, presents alternatives and allows planners to accept/reject individual changes. It is not a deployed LLM integration. Its stated UX and human-control objectives support exploring reusable planning interfaces.

No explicit AI-first architecture or agent-interface commitment was identified in the reviewed public roadmap. This is not evidence about internal plans. Roadmap dates are historical planning targets, not confirmed release commitments.

## 3. Current observations and evidence

Observed in the upstream main-branch source reviewed during this discussion:
- [ViewportCullService](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/src/app/services/ui/viewport.cull.service.ts): viewport refresh uses five data-update notifications (nodes, connections, transitions, notes, trainrun sections). Full rendering is also needed for export; culling can be disabled.
- [EditorMainViewComponent](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/src/app/view/editor-main-view/editor-main-view.component.ts): subscribes to each layer's data notifications and calls its display function followed by postDisplayRendering. It binds editor interactions to data and filter services. New graph loads clear existing layer displays.
- [EditorView](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/src/app/view/editor-main-view/data-views/editor.view.ts): zoom factor and viewbox callbacks can request viewport rendering separately. Post-display processing updates drawing-container data and editor-mode presentation, with drag-related guards.
- [FilterService](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/src/app/services/ui/filter.service.ts): filterChanged emits a filter notification and a FilterSettingOperation. Exact downstream fan-out remains to be traced.
- Current source inspection does not prove all business logic depends on a GUI; audit existing services and public APIs before proposing new ones.

~~~mermaid
flowchart TD
    A[Pan or zoom] --> B[ViewportCullService]
    B --> C[Data update notifications]
    C --> D[Nodes]
    C --> E[Transitions]
    C --> F[Connections]
    C --> G[Notes]
    C --> H[Trainrun Sections]
    D --> I[Post display per layer]
    E --> I
    F --> I
    G --> I
    H --> I
~~~

### PR #1522: rendering performance

[PR](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1522) / [diff](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1522/files).
Reviewed snapshot: head 74ca7bc67576b3a4ce33e8129d1de41d62af3b8f, base 1b128d32fca34ce93c66bf864e194722dccf9c81, 5 commits, 18 files, +361/-73 including tests.

1. Batch zoom/viewbox notifications via microtasks.
2. Share per-batch section-key context and node filter results.
3. Batch post-display rendering within a task.
4. Introduce viewport-specific rendering and reuse view objects (WeakMap for nodes, notes and sections; transitions/connections retain previous input arrays). Invalidate cached view objects on normal data updates or LOD change.
5. Remove muted from section/transition keys; update existing SVG classes in place when other keys are unchanged. Mark relevant descendants with muteable.

~~~mermaid
flowchart TD
    A[Update] --> B{Viewport only?}
    B -->|Yes| C[Batch viewport requests]
    C --> D[Reuse layer inputs and eligible view objects]
    B -->|No| E[Normal data rendering]
    D --> F[D3 rendering]
    E --> F
    F --> G[Batch post display]
~~~

Author-reported medians from 12 runs per version, using #1514 benchmark on a dense network:

| Scenario | Before ms | After ms | Reported change |
|---|---:|---:|---:|
| Select | 44 | 33 | -24% |
| Zoom | 101 | 66 | -34% |
| Pan overview | 29 | 16 | -43% |
| Pan dense | 14 | 11 | -16% |
| Pan empty | 5 | 4 | -23% |
| Load | 331 | 305 | -8% |

These are the author's rounded, combined measurements, not independently reproduced or isolated by commit.

Reviewer concerns: [maintainability](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1522#pullrequestreview-6076963251), [missing muteable markers](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1522#discussion_r4710819265), [cost/benefit of final optimization](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1522#discussion_r4719782049). The final optimization requires explicit marker maintenance for relevant SVG elements. A parent-level CSS strategy is only a hypothesis; verify nested semantics and SVG export before considering it. A reviewer also explicitly references the [collapsed-nodes branch](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1522#discussion_r4707460028), where routing responsibilities change.

## 4. Related open PR landscape

Snapshot from the earlier scan: 41 open PRs including drafts; all titles/descriptions and changed-file lists screened, 13 relevant diffs inspected. The classification below is a research relevance judgment, not a formal merge dependency or a verified conflict. Recheck status and head SHAs before experiments.

| Group | PR | Relevance |
|---|---|---|
| Core | [#1522](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1522) | Rendering scheduling, context, cache, muted |
| Direct | [#654](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/654) | Collapsed nodes; routing/text responsibilities move toward view objects; one view object may represent multiple sections |
| Direct | [#1454](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1454) | LOD rendering orchestration and rendering context; shared SVG methods |
| Direct | [#1599](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1599) | Corridor label geometry, estimated text widths instead of synchronous measurement |
| Direct | [#1536](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1536) | Alternative asymmetric label/arrow rendering |
| Direct | [#1614](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1614) | Experimental corridor editor, routing and layer changes |
| Direct | [#1544](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1544) | Experimental topology/LOD visualization |
| Upstream data | [#1521](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1521) | Direct owner-node reference for transitions/connections |
| Upstream data | [#1615](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1615) | Skip unnecessary symmetry scans; no extra cache |
| Upstream data | [#1609](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1609) | Remove repeated port lookup |
| Upstream data | [#1306](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1306) | Map-based trainrun section store |
| Upstream data | [#1616](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1616) | Shared transition repair with existing behavior preserved |
| Upstream data | [#1535](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1535) | Perlenkette adaptation on top of #654 |
| Cross-cutting | [#1514](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1514) | Rendering benchmark |
| Cross-cutting | [#1470](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/pull/1470) | SVG rendering/export constraints |
| Cross-cutting | #1455, #1283, #1237 | Export background and background grid |
| Cross-cutting | #1172, #1164, #1278, #684 | Layout, spacing, port ordering and locking |
| Cross-cutting | #908, #541, #1607 | Import, stop model and OD highlight correctness |
| Strategic adjacent | #1449 | Experimental optimizer; future workload and API requirements |

#1449 was in the 16 non-core rendering PRs in the original classification; it is important under the broader planning-engine objective. Avoid treating all upstream work as redundant. #654, #1454 and #1522 deserve joint examination first, with #1614 and #1599 for geometry evolution. Reconcile PRs after evidence, not before.

~~~mermaid
flowchart TD
    A[Planning commands and interaction] --> B[Data ownership and notifications]
    B --> C[Lookup and filtering]
    C --> D[Routing and geometry]
    D --> E[View objects]
    E --> F[LOD and SVG DOM]
    F --> G[Export]
    P1[654 collapsed nodes] -.-> D
    P2[1521 / 1609 / 1306 / 1615] -.-> C
    P3[1522] -.-> B
    P3 -.-> E
    P4[1454] -.-> F
    P5[1599 / 1614] -.-> D
    P6[1470] -.-> G
    P7[1514 benchmark] -.-> F
~~~

## 5. Business-operation inventory v0.1

Sources: [manual](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/documentation/USERMANUAL.md), [nodes](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/documentation/CREATE_NODES.md), [trainruns](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/documentation/CREATE_TRAINRUN.md), [connections](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/documentation/CREATE_CONNECTIONS.md), [filters](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/documentation/CREATE_FILTERS.md), [graphic timetable](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/documentation/Graphic_Timetable.md), [shortcuts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/documentation/AdvancedEditingShortcuts.md), [key events](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/main/src/app/view/editor-main-view/data-views/editor.keyEvents.ts).

F5 = continuous/event burst; F4 = repeated daily editing; F3 = repeated within a particular task; F2 = phase-level; F1 = exceptional. These are hypotheses about interaction characteristics, NOT telemetry or observed user behavior. Continuous event rate and business-session frequency must be measured separately. LOD transitions depend on zoom thresholds, not every wheel tick.

| ID | Operation | Provisional frequency |
|---|---|---|
| A01 | Pan | F5 |
| A02 | Zoom in/out | F5 |
| A03 | Zoom reset/recenter | F3 |
| A04 | LOD transition | F4 |
| B01 | Hover/mouse move | F5 |
| B02 | Select/deselect node | F4 |
| B03 | Select/deselect trainrun | F4 |
| B04 | Select section | F4 |
| B05 | Select note | F3 |
| B06 | Box/multi/select all | F3–4 |
| B07 | Modifier state/drag preview | F5 |
| B08 | Open/close details | F4 |
| C01 | Add/delete node | F3 |
| C02 | Drag node | F5 |
| C03 | Move multiple nodes | F5 |
| C04 | Node name/properties/label | F3 |
| C05 | CSV node import | F1–2 |
| C06 | Port ordering | F3 |
| D01 | Add/delete trainrun | F3 |
| D02 | Add/delete section | F3 |
| D03 | Extend/shorten/reroute | F3 |
| D04 | Split/combine | F2–3 |
| D05 | Dock/undock | F3 |
| D06 | Add/remove intermediate stop | F3 |
| D07 | Trainrun direction/frequency/category/label | F3 |
| E01 | Departure/arrival edit | F4 |
| E02 | Travel time edit | F4 |
| E03 | Dwell time edit | F3–4 |
| E04 | Symmetry edit | F3 |
| E05 | Time locks | F3 |
| E06 | Stop/non-stop toggle | F3 |
| F01 | Add/delete transfer connection | F3 |
| F02 | Drag connection pin | F5 |
| G01 | Category/frequency filter | F3–4 |
| G02 | Time category/direction filter | F3 |
| G03 | Symmetry filter | F2–3 |
| G04 | Node/trainrun/note labels filter | F3–4 |
| G05 | Empty/non-stop nodes filter | F3 |
| G06 | Direction/asymmetry arrows | F2–3 |
| G07 | Travel/arrival/departure time display | F3–4 |
| G08 | Full node/trainrun name display | F2–3 |
| G09 | Notes/connections display | F2–3 |
| G10 | Time precision | F2 |
| G11 | Temporarily disable filters | F3 |
| G12 | Save/switch/reset filters | F2–3 |
| H01 | Add/edit/delete note | F2–3 |
| H02 | Drag note | F5 |
| I01 | Auto-layout/port optimization | F2 |
| I02 | Scale network | F2–3 |
| I03 | Keyboard movement | F3–4 |
| J01 | Undo/redo | F4 |
| J02 | Copy/paste/duplicate | F3 |
| J03 | Bulk delete visible/selected items | F2 |
| J04 | Merge network graphics | F1 |
| K01 | OD/shortest path | F3 |
| K02 | Streckengrafik | F3–4 |
| K03 | Corridor selection | F3 |
| K04 | Perlenkette | F3–4 |
| K05 | Track occupancy | F3 |
| K06 | Infrastructure estimation | F2–3 |
| L01 | Create/load project or variant | F2 |
| L02 | Copy/switch/delete variant | F2 |
| L03 | JSON import/export | F1–2 |
| L04 | SVG/PNG export | F2 |
| L05 | Save/autosave/retry | F2/background |
| L06 | Sharing/permissions/read-only | F1–2 |
| L07 | Editing/topology/analytics mode | F3–4 |

67 grouped entries (corrected count from the earlier discussion). Not an exhaustive acceptance inventory: expand dialogs, constraints, special cases, intermediate drag states, keyboard aliases, alternate modes, backend/embedding interfaces, errors and planned features. Cross-check one-way/round-trip, asymmetric times, time locks, missing sections, circular trainruns, transfer semantics and permission restrictions. Treat low-frequency correctness-critical cases as mandatory regardless of performance ranking.

## 6. Workloads and measurement

Do not assign workload shares without evidence. Distinguish user actions, emitted notifications, function invocations, DOM mutations and actual paints.

| Profile | Representative tasks |
|---|---|
| W1 Network construction | Nodes, drag, topology, section creation, layout |
| W2 Timetable editing | Time edits, selection, stop/non-stop, transfers, undo |
| W3 Network analysis | Pan, zoom, filters, OD, corridor, infrastructure |
| W4 Scenario management | Load, import/export, copy, merge, variants |
| W5 Automation (hypothetical) | Batch edits, candidate generation, validation, comparison without GUI |

#1514 covers load, select, zoom and three pan scenarios. Add drag, filters, timetable editing, creation/rerouting, undo/redo, analysis and export cases. Use real representative datasets and synthetic scaling datasets; do not imply that synthetic action counts reflect production usage.

Business-to-execution matrix per operation:
- Intent, preconditions, affected model objects, business invariants, permissions, expected semantic changes.
- Expected work vs. actual function/observable/layer fan-out; explicit dependencies and ordering.
- User frequency (unknown until observed or confirmed by maintainers), per-action event amplification, CPU time, p50/p95 latency, frame stability, heap, DOM operations, persistence/undo events.
- Cross-view correctness, export equivalence, exceptions, cancellation and failure behavior.

Total workload cost = sum(action frequency × per-action cost). Measure latency and correctness independently; total CPU savings alone do not justify regressions. Use controlled traces with identical inputs and pinned upstream commits; separate measurement instrumentation overhead from production behavior.

## 7. Candidate architecture (hypothesis, not an approved design)

Prefer AI-ready over AI-first. Reuse existing services and interfaces where possible. Do not require an external API protocol, distributed service or new cache.

~~~mermaid
flowchart TD
    H[Human planner] --> UI[Manual editable UI]
    A[Optional future AI or automation] --> C[Shared command boundary]
    X[External integrations] --> C
    UI --> C
    C --> B[Business rules and domain operations]
    B --> D[Model and transaction boundary]
    B --> E[Analytics and solver]
    D --> F[Change description]
    F --> G[Rendering invalidation]
    G --> UI
    D --> V[Preview / diff / validation]
    E --> V
    V --> H
~~~

This is a conceptual separation, not a prescribed class diagram. Queries and commands may be local TypeScript interfaces; API/MCP choices are deferred. Keep business state distinct from ephemeral view state. Allow interactive human edits and optional batch preview/validation/accept/reject. Use atomic changes and rollback where semantics require them; preserve undo history, permissions, persistence and event ordering. Deterministic operations should be reproducible; stochastic optimization must record parameters/seeds where practical. Avoid duplicating business rules in an AI adapter.

Potential change categories: topology/model, timetable, filter/visibility, geometry/layout, viewport/culling, LOD, selection/style, labels, analysis, export. Determine dependencies rather than assuming categories are independent. A node name change can affect node dimensions and routes; a filter can affect geometry and visible endpoints; LOD can alter view-object identity.

Illustrative desired behavior:
- Pan with unchanged LOD: update viewport/culling without unnecessary business computation.
- Selection: update affected styles and detail/analysis views as needed; verify related trainruns and export behavior.
- Time edit: validate rules and propagate required changes, update dependent labels/analytics.
- Batch modification: avoid redundant intermediate UI updates where no observable business behavior requires them; commit coherent changes, provide preview and rollback. Do not assume current implementation lacks batching or transactions.

## 8. Research stages and gates

R0 (current): document objective, source observations, preliminary inventory, PR landscape and unresolved questions. No implementation.
R1: pin upstream revision; audit full operation surface, data ownership, existing commands/services, backend/embedding API, undo/persistence/permissions, headless dependencies and roadmap assumptions. Confirm inventory with maintainers or representative planners before claiming completeness.
R2: add research-only instrumentation and workload replay. Establish call counts, latency, CPU, heap, DOM, correctness baseline. Measure operation frequency separately from function invocation frequency.
R3: compare actual execution against business-required work. Rank by observed impact and maintainability; identify why work is triggered and where it can be removed. Evaluate whether existing PRs already address findings.
R4: compare minimal event-boundary cleanup vs. targeted domain/view separation vs. more substantial restructuring only if evidence warrants it. Favor smallest change, no added state without demonstrated need.
R5: prove candidate with full business regressions, representative traces, import/export, read-only, undo/redo, failure/cancellation, large batch and headless feasibility. Check interaction with #654, #1454, #1522 and relevant open PRs.
R6: reconcile PRs and decide whether to share findings, seek upstream architectural agreement or propose a narrowly scoped change. No upstream PR before separate approval.

Acceptance principles: no loss of business capability; no forced AI adoption; no UI dependency for core computations where feasible; equivalent persisted outputs and valid operational semantics; measured workload improvement without hidden memory or complexity costs; documented tradeoffs and rollback path. Establish thresholds from baseline and stakeholder requirements, not arbitrary targets.

## 9. Open questions and limitations

- Which planning workflows and operation frequencies are actually representative across professional users, datasets and phases?
- Which existing operations can already run without DOM or Angular UI? Which require injection, application state, or backend access? What public interfaces exist?
- What are the existing batch notification, transaction, undo and persistence semantics? Are event sequences observable by other views or embedding applications?
- What is the intended ownership split after #654 and #1454? How should geometry and derived display state be invalidated?
- What is the isolated benefit of #1522's five commits, particularly cache and muted updates?
- Can selection styling be simplified without breaking SVG export, accessibility or LOD semantics?
- How do current and planned variant comparison, automatic timetable generation, solver and external integrations affect data/command contracts?

No independent benchmark, runtime trace, GC, cross-PR merge test, headless proof, user telemetry or upstream architecture agreement has been completed for this research. Source links to main are mutable; pin exact revisions in R1. Current conclusions are limited to source/documentation review and explicit hypotheses.

Next action: R1 inventory and dependency audit, then R2 baseline. Do not change production logic at this stage.

## R3/R4 research checkpoint (2026-12-12)

R3 technical characterization: 12/12 targeted probes passed; 89×9 initial semantic dependency matrix, ten explicit unresolved cells retained. [R3 analysis](R3-dependency-analysis.md). R4 design comparison completed at initial scope: [R4 options](R4-architecture-options.md), [R5 validation plan](R5-prototype-validation-plan.md). Rechecked twelve relevant upstream PRs, all open and unmerged at this snapshot. Shortlist for R5: exact external #1522 reference and narrow semantic OD filter boundary; no broad redesign. No selected production architecture, implementation or full business acceptance. R5 not started.

### Revised R4 engineering direction

[Engineering principles](R4-engineering-principles.md): correctness, stability, functionality as hard gates; efficiency, maintainability of adding/modifying/deleting, low accidental coupling and parameterized reusable business operations as design criteria. Upstream draft/WIP is integration context, not the design constraint. R5 includes bounded P1/P2 programmatic parity and change-impact probes in addition to A/B comparisons; no AI-specific implementation or selected architecture.
