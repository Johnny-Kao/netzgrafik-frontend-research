# R1 — Static architecture audit and automation readiness

Date: 2026-12-12. Status: R1A static findings recorded; R1 completion gate remains open. No production edits, tests, GC, or upstream actions.

## 1. Reproducible baseline

Upstream revision: [60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/commit/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d), obtained from the repository's recent-commit listing. All core source findings below were fetched at this revision; package version 2.13.8. The current default-branch DataService blob matches the pinned revision; the main HEAD ref itself was not independently resolved. This is a pinned study snapshot, not a claim that every branch or repository has been audited.

Scope: frontend source, selected models/services, editor bindings, embedding API, undo/autosave and analytic consumers. Backend implementation, all UI dialogs, infrastructure/Perlenkette internals, all call sites, permission enforcement and planner validation are not yet fully audited. R0 inventory remains a provisional 67-group inventory.

## 2. Executive findings

1. The existing codebase has reusable domain services and an embedding API. Do not assume a new command engine must be built from scratch.
2. The normal load path has a demonstrable DOM dependency through global color/style generation. Business services can be manually constructed without mounting editor components (existing tests do so), but this is not evidence of execution in a browser-free process.
3. Model notifications simultaneously drive rendering, analytics and change detection. They do not encode a reliable distinction between a business mutation, a transient selection, and viewport refresh.
4. Existing per-method batching flags, undo suppression, change debouncing, persistence queue/retry, DTO snapshots and Operation output must be understood and preserved before introducing any new transaction or invalidation mechanism.
5. Filter semantics are not purely presentation: visible trainruns affect analytics and visible-element copy/delete operations. An automation interface needs an explicit scope rather than silently ignoring filters.
6. The first architectural experiment should reuse existing interfaces and separate responsibilities only where measured or demonstrated friction exists. No AI integration is required.

## 3. Existing API surface — already partly automation-ready

Evidence: [app.interface.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/app.interface.ts), [app.component.ts 73-179](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/app.component.ts#L73-L179), [package.json](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/package.json), [src/types.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/types.ts).

| Interface | Existing behavior | Boundary / limitation |
|---|---|---|
| AppElementInterface.netzgrafikDto | Read entire DTO; setter calls DataService.loadNetzgrafikDto and closes trainrun dialog | Whole-model reload, UI lifecycle involved |
| language | Input/output-facing property for language configuration | Presentation |
| activeFilterSettingId | Set active saved filter; throws if ID not found | Changes active filter; scope matters |
| createNote/updateNote/deleteNote | Host custom-element methods call NoteService sync methods; initialized guard | Incremental external mutation, not headless API |
| operation output | Merges operation streams from nine services | Outbound event, not necessarily complete command/event log |
| package export | DTO types, technical/business structures, app interface, operation types | No general service command contract shown by this package export |

External Note sync deliberately does not emit outbound Operation events, but does update notes notifications (see [note.service.ts 37-70](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/note.service.ts#L37-L70)). This is an existing anti-echo integration pattern. Preserve it; do not confuse it with absence of all notifications or autosave/undo effects.

Operation variants: trainrun create/update/delete, node, label, note, metadata, filter settings. Trainrun update tags include nodes, times, numberOfStops, name, categoryId, frequencyId, timeCategoryId, labelIds, direction. [operation.model.ts 15-177](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/models/operation.model.ts#L15-L177). No transaction ID or explicit generic apply/rollback contract shown in the inspected union; do not infer one cannot exist elsewhere.

~~~mermaid
flowchart TD
    H[Human UI] --> S[Existing service methods]
    X[Embedded application] --> A[AppElementInterface]
    A --> D[Whole DTO load and read]
    A --> N[Incremental note synchronization]
    D --> S
    N --> S
    S --> M[Mutable model stores]
    S --> O[Operation output]
    S --> R[RxJS model notifications]
    O --> X
    R --> V[UI and other consumers]
~~~

## 4. Data ownership and dependency map

| State / data | Owner / access path | Concern |
|---|---|---|
| Nodes, ports, transitions, connections | NodeService array; nested objects in Node | Transition/connection streams are derived flattened lists; graph references |
| Trainruns | TrainrunService array | Selection and business properties coexist; filter-visible accessor |
| Sections, times, endpoints | TrainrunSectionService array; TrainrunSection references Node/Trainrun | Routing, label geometry and times partly share model; cross-service propagation |
| Notes | NoteService store | Existing external incremental sync; label/position/selection state |
| Metadata | DataService DTO metadata, coloring and ordering services | getNetzgrafikDto reconstructs metadata and assigns it back |
| Resources/base data, labels/groups | Corresponding services | Link consistency and cleanup on graph load; detailed invariants pending |
| Filters | FilterService saved settings + active copied setting | Both presentation and business scope |
| Viewport, mode, interaction | UiInteractionService / EditorView | Should not require business mutations for viewport changes |
| History | UndoService DTO snapshots | Undo loads graph again; UI state restoration |
| Persistence | AutoSaveService / VersionControlService | Snapshot serialization, upload sequencing, retry |

Sources: [node.service.ts 44-75](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/node.service.ts#L44-L75), [trainrun.service.ts 52-59](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun.service.ts#L52-L59), [trainrunsection.service.ts 42-70](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrunsection.service.ts#L42-L70), [data.service.ts 45-220](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/data.service.ts#L45-L220), [node.model.ts 870-886](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/models/node.model.ts#L870-L886), [trainrunsection.model.ts 781-788](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/models/trainrunsection.model.ts#L781-L788).

Business graph ownership is distributed across mutable service stores; DataService composes a DTO rather than serving as a single immutable authoritative store. Node, Trainrun and TrainrunSection use class-level ID counters. SimpleTrainrunSectionRouter has static trafficSideType, set by DataService at load/update. These are hypotheses for multi-scenario isolation risk; verify sequential and interleaved scenarios before deciding whether to change them. Separate processes may isolate static state but are not proposed as the default architecture.

~~~mermaid
flowchart TD
    DS[DataService DTO orchestration] --> N[NodeService]
    DS --> T[TrainrunService]
    DS --> S[TrainrunSectionService]
    DS --> O[Notes / resources / labels]
    DS --> F[FilterService]
    N --> S
    S --> N
    T --> S
    S --> T
    T --> N
    N --> T
    N --> NM[Node / Port / Transition / Connection]
    T --> TM[Trainrun]
    S --> SM[Section]
    SM --> NM
    SM --> TM
    DS --> C[Coloring and global CSS]
    C --> DOM[Browser DOM]
~~~

Cross-service arrows indicate observed references/calls, not a claim about Angular constructor dependency cycles. DataService, NodeService and TrainrunSectionService wire several cross-references via setters.

## 5. Headless feasibility: evidence classification

A = existing code demonstrably separable at source level; B = service-level reusable candidate but dependencies require audit; C = direct DOM/browser requirement in inspected path. No runtime pass is claimed.

| Capability | Class | Evidence / test required |
|---|---|---|
| Arrival/departure arithmetic | A | static computeArrivalAndDeparture, boundMinutesToOneHour; test exact rounding, symmetry |
| Model lookup / traversal | B | services and TrainrunIterator; verify references, initialization and missing IDs |
| Node / trainrun / section mutation | B | existing service methods; verify validation, propagation, update and operation semantics |
| Time locks / non-stop chain | B | TrainrunSectionTimesService imports FilterService and LoadPerlenketteService; audit semantics and whether UI-independent context can be reused |
| OD graph algorithms | B | AnalyticsService uses buildEdges, computeNeighbors, topoSort, computeShortestPaths; current query uses visible trainruns |
| Routing / layout | B | static router, node dimensions, traffic side, geometric ordering; determine which state is model vs. view-derived |
| Full DTO load | C | initializeDataServices calls generateGlobalStyles |
| Color/style application | C | CSSStyleSheet and document.adoptedStyleSheets |
| SVG / editor interaction | C | browser UI/rendering; retain human manual editing |
| Persistence / undo | B | reusable orchestration but depends on complete DTO path and environment; verify no DOM use in reset/load |
| External incremental note edits | B | public contract already exists via custom element; service-level sync methods reusable candidate |
| Infrastructure estimation / Perlenkette / timetable optimization | Unclassified | dedicated source and execution audit still needed |

Key blocking chain for a truly browser-free full model load:

~~~mermaid
flowchart TD
    A[DataService.loadNetzgrafikDto] --> B[DataMigration and service stores]
    B --> C[initializeDataServices]
    C --> D[Resolve references / order ports / route / validate / propagate]
    C --> E[generateGlobalStyles]
    E --> F[CSSStyleSheet and document.adoptedStyleSheets]
    F --> G[Browser required]
~~~

Evidence: [data.service.ts 84-187](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/data.service.ts#L84-L187), [netzgrafikColoring.service.ts 280-305](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/netzgrafikColoring.service.ts#L280-L305). Color generation also ensures default color references; do not simply skip this method without separating required data normalization from DOM projection.

Existing [trainrunsection.service.spec.ts 18-74](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrunsection.service.spec.ts#L18-L74) manually constructs domain services and DataService without mounting an editor component. This is a strong starting point for a research-only Node runtime harness, but it constructs real coloring service and loads DTO; browser-based tests do not establish browser-free execution. No headless harness has been run.

GeneralViewFunctions is imported by trainrun/section services and contains both pure geometric helpers and a DOM-dependent dialog-position method. [generalViewFunctions.ts 7-100](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/util/generalViewFunctions.ts#L7-L100). Import coupling is not equivalent to a runtime DOM call. Determine exact used methods before extracting anything.

## 6. Event and execution audit

There are at least three conceptually distinct channels: (1) layer/data subjects, (2) outbound Operation events, (3) DTO change/snapshot detection. They have different guarantees.

### 6.1 Pan / zoom: precise static direct-path count

[viewport.cull.service.ts 36-46](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/viewport.cull.service.ts#L36-L46) calls nodesUpdated, connectionsUpdated, transitionsUpdated, notesUpdated, trainrunSectionsUpdated. [node.service.ts 1100-1121](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/node.service.ts#L1100-L1121) shows connectionsUpdated also calls nodesUpdated. [editor-main-view.component.ts 535-562](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/editor-main-view.component.ts#L535-L562) subscribes to these subjects and invokes a layer display and post-display per emission.

For one direct invocation with all five editor subscriptions active, excluding any extra nested subscribers, initial subscriptions or exceptions:

| Layer | Direct emissions/display calls |
|---|---:|
| Nodes | 2 |
| Connections | 1 |
| Transitions | 1 |
| Notes | 1 |
| Sections | 1 |
| Total | 6 |
| Post display | 6 |

If both zoom callbacks execute once, this path accounts for 12 calls, not necessarily 12 browser paints or 12 distinct full renders. Static inference, not measured trace. The order and additional consumers must be checked. Corrects the simplified five-layer count in R0.

~~~mermaid
flowchart TD
    A[Viewport refresh] --> N1[nodesUpdated]
    A --> C[connectionsUpdated]
    C --> N2[nodesUpdated again]
    A --> T[transitionsUpdated]
    A --> O[notesUpdated]
    A --> S[trainrunSectionsUpdated]
    N1 --> R[Six direct layer calls]
    N2 --> R
    C --> R
    T --> R
    O --> R
    S --> R
    R --> P[Six post-display calls]
    N1 -.-> D[DTO change observable]
    N2 -.-> D
    O -.-> D
    S -.-> D
~~~

### 6.2 Selection

TrainrunService.setTrainrunAsSelected unselects trainruns, unselects all sections, selects target, and emits trainrunsUpdated by default. TrainrunSectionService listens to trainrun notifications and emits sections again; NodeService listens and emits transitions and connections, with connections also emitting nodes. Editor's section selection binding then separately calls setTrainrunSectionAsSelected, which emits sections once more.

Evidence: [trainrun.service.ts 187-205](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun.service.ts#L187-L205), [trainrunsection.service.ts 62-70](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrunsection.service.ts#L62-L70), [trainrunsection.service.ts 232-250](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrunsection.service.ts#L232-L250), [node.service.ts 69-72](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/node.service.ts#L69-L72), [editor-main-view.component.ts 232-241](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/editor-main-view.component.ts#L232-L241).

Count for default valid target and section-selection binding, excluding additional downstream work: sections 3, transitions 1, connections 1, nodes 1; total 6 layer calls. Selection must retain linked route highlighting, editor mode, detail panel, Perlenkette, analysis, and cancellation behavior. Node and trainrun selection flags are not emitted in the inspected DTO output fields; complete DTO comparison still requires runtime proof.

### 6.3 Filters

[filter.service.ts 550-556](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/filter.service.ts#L550-L556) emits a void filter notification plus FilterSettingOperation. [ui.interaction.service.ts 151-158](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/ui.interaction.service.ts#L151-L158) directly emits all five layers and handles Perlenkette; connection notification causes a second node notification. [origin-destination.component.ts 119-129](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/analytics/origin-destination/components/origin-destination.component.ts#L119-L129) subscribes to filter, trainruns and sections; reloads matrix data and redraws when active. This means a filter action can enter OD work via both filter and section notifications. Actual work depends on view lifecycle, guards and scheduling; not quantified yet.

[trainrun.service.ts 306-308](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun.service.ts#L306-L308) defines getVisibleTrainruns via FilterService. [analytics.service.ts 46-66](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/analytics/analytics.service.ts#L46-L66) uses visible trainruns. [copy.service.ts 80-108](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/copy.service.ts#L80-L108) selects visible elements for copying; section service also has visible/non-visible delete methods. Therefore a blanket separation of all filters as cosmetic would alter business scope.

### 6.4 Time edits and batch frequency changes

[trainrun.service.ts 215-249](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun.service.ts#L215-L249) updates frequency, loops over affected sections to update times, reorders ports, propagates consecutive times, initializes ordering and emits trainrun update. [trainrunsection.service.ts 364-400](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrunsection.service.ts#L364-L400) validates each changed section, propagates consecutive times and validates connections at both endpoints.

Some repeated validation may be necessary; reordering or deduplication could alter propagation. Measure for N=1,10,100,1000 sections, check exact time/lock/connection semantics, and compare final and externally observable intermediate states. Do not assume one render or one notification per section without tracing the full chain.

### 6.5 Existing batching

Several services accept enforceUpdate=false; e.g. NodeService select/unselect, TrainrunSectionService unselect/list deletion, TrainrunService selection, DataService insertCopyNetzgrafikDto. This is local notification control, not proof of atomic transactions. Audit what each flag suppresses and which operation events, validations, or side effects still occur.

[nodes.view.ts 61-105](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/nodes.view.ts#L61-L105) enables fast rendering and pauses Undo at drag start; updates geometry during drag, resumes undo and performs final snapped move at drag end. Preserve preview/final distinction. Reuse this mechanism if appropriate rather than inventing a duplicate scheduler.

## 7. Undo, persistence and permission boundaries

| Mechanism | Confirmed implementation |
|---|---|
| Change detection | DataService combines 9 observable sources; skip initial, map to void, debounce by caller |
| Undo | 10 ms change debounce, JSON.stringify DTO and equality comparison; max 100 snapshots; pause/resume and one-shot ignore; restore by DTO reload and reapply selected trainrun/filter |
| Autosave | 300 ms debounced change stream, JSON serialization/comparison; 5 s debounced modified trigger |
| Save | VersionControlService queues pending save while uploading/retry/error, sends snapshot JSON tied to latest version ID, refreshes variant, retry on error |
| Permissions | getVariantIsWritable and writable autosave gate exist; UI disables some editing controls. Server-side enforcement and service-level command guards not verified |

Sources: [data.service.ts 313-337](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/data.service.ts#L313-L337), [undo.service.ts 11-140](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/undo.service.ts#L11-L140), [auto-save.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/auto-save.service.ts), [version-control.service.ts 54-60](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/version-control.service.ts#L54-L60), [version-control.service.ts 100-170](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/version-control.service.ts#L100-L170).

Pan/selection emissions can reach change detection even without persisted model differences. Undo/autosave compare serialized DTO; they may avoid committing an unchanged snapshot, but serialization and related computation can still occur if subscribers are enabled and guards do not skip. Debounce, suppression, variant mode and timing determine actual cost. R2 must instrument DTO serialization and compare operations separately from render calls.

R0 inventory correction: keyboard Ctrl+Z and Ctrl+Y both invoke onRevertLastChange at this revision; UndoService exposes undo, no redo method in the inspected class. Do not claim an implemented redo stack. Verify the shortcut handler and other version-history controls before final capability matrix. [editor.keyEvents.ts 90-145](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/editor.keyEvents.ts#L90-L145).

No generic atomic rollback contract established. Snapshot undo and save serialization do not by themselves guarantee transactional atomicity for a compound edit. Conversely, do not infer that current workflows cannot be batched. Review backend snapshot/concurrency API and permissions separately before exposing any external mutating commands.

## 8. R0 inventory extensions and coverage gates

Keep R0 IDs stable, add distinctions rather than count aliases as separate capabilities. Expand the following groups during R1B:

| Existing group | Newly identified detail / validation requirement |
|---|---|
| B selection | Trainrun vs section vs node vs note; connected trainruns; clear on mode change; dialog/Perlenkette lifecycle; external vs local selection |
| C/D topology | Node-resource ownership, port alignment/ordering, nested transition/connection repair, label cleanup, circular/one-way/non-stop and missing-section cases |
| E timetable | Frequency update with offset; both travel directions; propagation and connection validation; lock and symmetry invariants |
| G filters | Visibility vs analytic scope vs bulk-edit scope; saved setting vs active copy; temporary override; label AND/OR; preserve operation output |
| H notes | External create/update/delete anti-echo, front/back layering, geometry, label ownership |
| J history | Undo vs unverified redo; snapshots, drag commit, preview-load behavior, copy/merge scope and IDs |
| K analytics | Visible-trainrun OD semantics; active view subscriptions, perlenkette, infrastructure rules and result consistency |
| L scenarios | Snapshot/release version, archive/unarchive, drop/promote snapshots, autosave retry, backend permissions, embedding API |
| New cross-cutting | Operation output consumer semantics; DTO load/migration; resource consistency; multiple scenario isolation; locale and external integration |

Coverage is not complete: enumerate actual UI/dialog controls and API contracts; map each operation to exact entry and expected invariants, classify aliases and mode restrictions, and confirm with planners/maintainers. No telemetry exists in this study. High-frequency UI events and business-session action rates must remain separate. Avoid weighting automation scenarios as current usage.

## 9. R2 experiment backlog (proposal; not executed)

| ID | Experiment | Required observation |
|---|---|---|
| M01 | Pan/zoom with unchanged and changed LOD | Per layer emissions and calls, post-display, layout read, DTO serialization, OD reload, CPU/heap/frame latency |
| M02 | Node/trainrun/section selection, repeated same selection | Exact emission ordering, selected/unselected states, linked paths, active detail/OD/Perlenkette, snapshot equality |
| M03 | Style-only display filter vs trainrun scope filter | Count notifications and OD rebuilds, compare visibility/geometry/export and copy/delete scope |
| M04 | Node/notes drag and final snap | Per mouse event vs committed edit, undo count, model equality, rendering correctness |
| M05 | Single time edit and frequency update across N sections | Propagation/validation counts, final DTO equivalence, operation order, save/undo behavior |
| M06 | DTO load / import / merge | Required initialization sequence, styling vs model normalization, headless proof and migration fidelity |
| M07 | Two scenarios with different traffic side and IDs | Sequential/interleaved isolation, deterministic ID policy, routing results |
| M08 | Standalone embedding and external note edits | API contract, anti-echo, outbound operation semantics, persistence/undo interactions |
| M09 | Export and readonly | Full-render/culling behavior, SVG correctness, permissions and no accidental mutation |
| M10 | OD, timetable and infrastructure analysis | Scope explicitness, reusable input/output contract, business correctness |

Run comparable workloads against a pinned baseline; record browser/Node and runner versions, dataset size and event sequence. Research-only instrumentation. Report static expected counts separately from runtime counts. Use #1514 as one source of existing benchmark methodology, not the only workload. Establish independent per-commit measurements for #1522 only after baseline is trustworthy.

## 10. Decision and gate status

| R1 requirement | Status |
|---|---|
| Pin source snapshot and identify package version | Done |
| Find existing embedding and operation interfaces | Done for frontend public custom-element contract |
| Audit core store ownership and dependencies | Initial static map done |
| Identify event/snapshot/persistence coupling | Initial direct paths confirmed |
| Find concrete headless blockers | Confirmed static DOM dependency; runtime proof pending |
| Complete operation-by-operation business and call inventory | Open |
| Audit all backend/embedding integration semantics, permissions, concurrency | Open |
| Audit full infrastructure, Perlenkette, analytics and future PR boundaries | Open |
| Validate real workload frequencies and business coverage with planners | Open |

R1 remains OPEN. R1B should finish the missing business and integration coverage, then construct a small reusable service harness and instrumentation design for R2. Do not start architecture refactoring or upstream PR before sufficient evidence. A possible minimal direction is separating domain initialization from browser style application, and distinguishing semantic mutation from viewport notification; neither is approved or implemented.

No source, CI, production behavior or upstream PR was changed. No claim of measured performance or architecture consensus.
