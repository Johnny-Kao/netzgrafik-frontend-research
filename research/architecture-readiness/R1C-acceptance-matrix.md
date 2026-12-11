# R1C — Acceptance matrix and current-behavior characterization

2026-12-12. Frontend [60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/) and backend [a103a56ebb6943e037fae2dc7f01941c9d4d129b](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/) remain pinned. R1 is AS-IS understanding, not target design or migration. This is a source-grounded scenario specification, NOT executed application tests. No production code, CI, or upstream actions. All real user operation frequencies remain unknown.

## 1. Close the 12 R1B source-path gaps

The twelve partial groups now have concrete primary source evidence. This does not establish every branch, mode, error path or runtime call count. Keep the R1B snapshot unchanged.

| ID | Pinned evidence | Clarification |
|---|---|---|
| B01 | [d3.utils.ts 44-120](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/d3.utils.ts#L44-L120) | Hover classes and cleanup; mode-specific event paths remain replay cases. |
| B07 | [trainrunsection.previewline.view.ts 189-288](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/trainrunsection.previewline.view.ts#L189-L288) | Separate preview modes and cleanup; stopPreviewLine resets temporary filtering and transient classes. Background drop is not necessarily cancellation. |
| C05 | [node.service.ts 986-1055](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/node.service.ts#L986-L1055) | create=1 plus absent station and position creates node; updates dwell, connection time, labels and non-stop transitions for matching data. |
| C06 | [ui.interaction.service.ts 322-331](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/ui.interaction.service.ts#L322-L331) | Edit-tools radio delegates ordering choice; initPortOrdering then node/transition/connection/section updates and metadata event. |
| D05 | [nodes.view.ts 963-1017](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/nodes.view.ts#L963-L1017) | Same-node drop stops preview; valid alternate node reconnects two sections; background drop undocks via EditorView 765-779. Invalid branch coverage still pending. |
| E03 | [node.service.ts 972-975](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/node.service.ts#L972-L975) | changeHaltezeit sets node dwell then nodesUpdated; no explicit full time propagation here. Separate propagation is tested separately. |
| E04 | [trainrun-section-times.service.ts 559-595](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun-section-times.service.ts#L559-L595) | Set left/right directed symmetry, choose propagation direction and validate both affected sections. |
| E05 | [trainrun-section-times.service.ts 523-557](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun-section-times.service.ts#L523-L557) | Directed endpoint locks set arrival/departure; travel lock sets both forward/backward locks; emits section update. |
| H01 | [editor-main-view.component.ts 150-172](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/editor-main-view.component.ts#L150-L172) | Local edit callback calls NoteService.editNote; delete callback calls deleteNote; opening moves note to front. Note form invokes callback. |
| J04 | [editor-edit-tools-view.component.ts 176-189](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-edit-tools-view-component/editor-edit-tools-view.component.ts#L176-L189) | Separate insertCopyNetzgrafikDto and mergeNetzgrafikDto pathways; loadNetzgrafik at 224-246 parses/checks top-level data. Failure behavior remains characterization. |
| L02 | [variant-history.component.ts 125-137](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/variant/variant-view/variant-history/variant-history.component.ts#L125-L137) | Save as new variant delegates createVariantFromVersion, then navigates. VariantView deletion uses confirmation and VersionControlService. |
| L06 | [project-form.component.ts 13-52](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/project/project-dialog/project-form/project-form.component.ts#L13-L52) | Read/write membership inputs and validation, frontend writable gate and backend role contract as R1B. Local role matrix required; no security assessment. |

Additional evidence: [EditorView background drop]( https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/editor.view.ts#L765-L779), [TransitionsView](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/transitions.view.ts#L282-L355), [NoteForm](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/dialogs/note-dialog/note-form/note-form.component.ts), [PreviewService](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/preview.service.ts), [VariantView](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/variant/variant-view/variant-view.component.ts), [backend authorization contract](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/src/main/java/ch/sbb/pfi/netzgrafikeditor/api/common/AuthenticationService.java#L222-L254). The direct static paths are now mapped for all original groups at representative-operation granularity; do not mark all branches verified. The existing tests and newly proposed scenarios must be executed in subsequent research.

## 2. Fixtures and observation contract

- G: small deterministic graph with A-B-C-D, at least two trainruns including round-trip and one-way, non-stop intermediate point, asymmetric travel time, time locks, transfer at B, disconnected part and alternate route, labels, resource capacity, overlapping notes, saved filters. Use upstream test fixtures where they contain the required properties; otherwise add minimal research-only fixture.
- CSV: station rows with valid coordinates, existing name, create flag on/off, missing optional fields, legacy headers. Build fixture from documented column semantics.
- I: current and legacy valid DTO plus malformed/unsupported examples, separate merge/copy cases.
- V: isolated local project/variant/version fixtures with ordinary read-only/editor roles, snapshots/releases, archive lifecycle, failure stub. No live target access. Server authorization tests limited to documented expected role behavior, not exploit testing.
- Record initial and final DTO and business graph invariants; semantic state (selection/filter scope); operation events in order; derived view outputs; undo/save/history; expected validation/errors. Normalize only known nondeterministic fields and record normalization. Never normalize away actual changes in times, topology, labels, IDs or persisted semantics. Compare rendered semantics (visibility, geometry, labels, classes, export) rather than require identical DOM node identity for a redesigned renderer.
- Every scenario has fixture/action and observable oracle. A scenario becomes executable only after fixture adapter and assertions are implemented. Existing source tests are candidates, not certified coverage. U means new or expanded end-to-end/interaction coverage needed. Expected current behavior must first be captured; discrepancies from intended business requirements are separate findings requiring owner confirmation, not automatically frozen bugs.

## 3. Original 67 grouped operations

| ID | Fixture and action | Acceptance observation | Existing test candidates + gap | R2 measure |
|---|---|---|---|---|
| A01 | G; pan over dense and empty regions | DTO unchanged; visible elements/culling match viewport | U | M01 |
| A02 | G; zoom across and within LOD threshold | Correct focal point and detail; DTO unchanged | U | M01 |
| A03 | G; zoom reset and recenter | Correct center and reset; no persisted edit | U | M01 |
| A04 | G; cross each LOD threshold, then export | Correct detail at each level; export full required extent | U | M01 |
| B01 | G; hover and leave node, section, connection, note in each applicable mode | Highlights clear; no unintended domain change | U | M02 |
| B02 | G; select/deselect node, then shortest-path mode | Correct selected node and mode-specific query; other model values unchanged | N+U | M02 |
| B03 | G; select T1 then T2 then clear | Linked trainrun highlights, Perlenkette and other active views agree | T+U | M02 |
| B04 | G; click section then different section of same trainrun | Selected section and parent trainrun consistent; no unintended time edit | S+U | M02 |
| B05 | G; select/deselect notes, then mixed selection | Selection state correct and unaffected note content unchanged | O+U | M02 |
| B06 | G; box-select, Ctrl+A with active filter, clear | Expected visible subset; no hidden item selected unintentionally | U | M02 |
| B07 | G; begin section/connection/transition preview; toggle Ctrl; terminate without a valid commit | Correct preview mode and cleanup; characterize each termination branch (background drop may delete/undock) | U | M02 |
| B08 | G; open/close node, trainrun, section and note details | Correct target, panel lifecycle and selection; note layering change separately recorded | U | M02 |
| C01 | G; create node; delete node with and without preserving attached route | Expected graph, references, labels, resources; no orphan references | N+U | M05 |
| C02 | G; drag single node through 20 pointer updates, release | Final raster snap, affected routes, undo grouping and connection consistency | N+U | M04 |
| C03 | G; select two nodes and note, drag together | Relative layout and selection preserved; unrelated nodes unchanged | N+U | M04 |
| C04 | G; edit names, capacity, connection time, dwell and labels independently | Correct persisted values, validation and dependent display; no unrelated field changes | N+R+U | M05 |
| C05 | CSV; import create=1 new station with coordinates, existing station and create=0 row; reimport | No duplicate station; correct labels, dwell, transfer and non-stop fields; legacy headers supported | B+U | M06 |
| C06 | G; switch each ordering algorithm, including legacy value on load | Correct port alignment/order, routes and metadata; topology unchanged | P+U | M06 |
| D01 | G; create first section without selected trainrun; delete full trainrun | New trainrun/section and consistent references; deletion removes unused objects | T+S+U | M05 |
| D02 | G; add and remove a section at each endpoint | Correct section identity/ports/transitions; preserve unaffected chains | S+N+U | M05 |
| D03 | G; reconnect section to a valid alternative endpoint; try cyclic/invalid alternative | Graph remains consistent; record expected rejection and time propagation | RC+N+U | M05 |
| D04 | G; split at transition and combine compatible trainruns, including disconnected part | Section membership/index, IDs, times, locks and operation output match baseline | T+N+U | M05 |
| D05 | G; dock/undock transition, drop on same node, valid new node, background | Correct no-op/reconnect/undock branch, preserve time locks and clean preview | N+RC+U | M05 |
| D06 | G; increase/decrease stop count and replace intermediate stop with a node | Expected stop count, graph, time distribution and resource integrity | N+S+U | M05 |
| D07 | G; change name/category/time category/frequency/direction/labels separately | Fields and dependent times/order/label references correct; no-op update characterized | T+U | M05 |
| E01 | G; edit each of four arrival/departure fields across hour boundary and offsets | Correct direction, modulo-hour and lock/symmetry behavior; cross-view agreement | TT+S+U | M05 |
| E02 | G; edit forward and backward travel time on direct and non-stop chain, including >60 min | Correct cumulative times, rounding, locks and connection validation | TT+S+U | M05 |
| E03 | G; change category dwell and no-halt fields; separately invoke explicit propagation | Dwell values persist; distinguish immediate notifications from explicit propagation results | N+TT+U | M05 |
| E04 | G; toggle left/right symmetry, asymmetric side and re-enable | Direction-sensitive propagation, valid times and correct non-stop chain behavior | TT+U | M05 |
| E05 | G; toggle left/right/travel locks in all 8 combinations, both direction orders | Correct directed endpoint and both travel locks; expected edits/warnings for conflicts | TT+N+U | M05 |
| E06 | G; toggle stop/non-stop at intermediate node in NGE and Perlenkette | Transition state and timing consistent across both interfaces | N+TT+U | M05 |
| F01 | G; add/remove valid transfer, include one-way pairs | Correct connection set, warnings and route scope; unaffected transitions unchanged | N+U | M05 |
| F02 | G; drag connection pin inside node then outside | Inside restores coordinates/selection; outside removal matches current behavior; preview does not persist | CV+U | M04 |
| G01 | G; toggle each category/frequency with two matching and nonmatching trains | Visible set and analysis/copy scope correct | F+U | M03 |
| G02 | G; toggle time category and direction separately | Correct visible sets including one-way trains | F+U | M03 |
| G03 | G; toggle symmetry on mixed trainruns | Correct selection of symmetric/asymmetric trains | F+U | M03 |
| G04 | G; label filters for nodes/trains/notes, AND/OR and reset | Correct group semantics and downstream scope | F+U | M03 |
| G05 | G; hide empty/non-stop nodes, then restore | Correct endpoints/route labels; graph remains intact | F+U | M03 |
| G06 | G; direction/asymmetry arrow toggles at multiple LODs | Correct style; preserve timetable and required operation output | F+U | M03 |
| G07 | G; toggle arrival/departure, forward/backward and non-stop time labels | Correct label visibility; record paired setter events | F+U | M03 |
| G08 | G; switch full/short node and trainrun names | Text and dependent geometry correct; domain names unchanged | F+U | M03 |
| G09 | G; hide/show notes and transfers, copy visible subset | Correct display and visible-copy behavior | F+C+U | M03 |
| G10 | G; change precision then edit fractional time | Correct labels and actual rounding in time edit; no silent precision policy change | TT+F+U | M03 |
| G11 | G; temporary disable filter then restore | Original saved filter remains; temporary visible/analysis scope correct | F+U | M03 |
| G12 | G; save new setting, edit, switch, reset | Saved/active setting separation, DTO roundtrip and scope correct | F+U | M03 |
| H01 | G; create note, edit title/text/size, delete; repeat external note methods | Local callbacks and operation output; external anti-echo; correct label cleanup and sanitized display | O+A+U | M08 |
| H02 | G; drag note alone and with nodes | Final positions, snap, undo and selection correct | O+U | M04 |
| I01 | G; auto-layout both orientations and selected subset | Valid topology, port ordering, deterministic baseline geometry where specified | L+U | M06 |
| I02 | G; scale around chosen center | Expected positions/routes, metadata and undo; unrelated topology unchanged | PT+U | M06 |
| I03 | G; align selected elements to each border using keyboard and toolbar | Same alignment semantics, not directional nudging | PT+U | M06 |
| J01 | G; perform two edits; Ctrl+Z then Ctrl+Y; inspect history | Both current keys undo; DTO restored, selected trainrun/filter restored as applicable | UN+U | M09 |
| J02 | G; copy visible subset, paste, duplicate trainrun/node/note | New IDs, valid mappings, no changes to original; clipboard semantics | C+T+N+O+U | M06 |
| J03 | G; delete selected vs visible vs non-visible under filters | Exact target set and dependent cleanup; confirmations/mode restrictions retained | N+S+O+U | M05 |
| J04 | G+I; import same graph using merge and insert-copy separately | Merge identity mapping vs copied IDs; malformed/cancelled import behavior characterized | C+IM+U | M06 |
| K01 | G; select OD output nodes, change penalty, query reachable/unreachable pair and section-constrained path | Correct output subset, graph traversal, costs/transfers, distinct time horizons | OD+U | M10 |
| K02 | G; open graphic timetable from selected trainrun then switch filter/time | Correct corridor/trainrun projection and times; inactive-mode guard | SG+U | M10 |
| K03 | G; select node corridor with branch/gap then switch to trainrun corridor | Correct order, path and projection; no unintended model edit | SG+U | M10 |
| K04 | G; open Perlenkette; edit time, stop and transfer-related state, switch trainrun | Correct chain, filtered transfers, updated timing and linked selection; no stale panel | PK+TT+U | M10 |
| K05 | G; show station occupancy and toggle graphic track occupancy | Correct track/capacity display and computed assignment for fixture | SG+U | M10 |
| K06 | G; compare infrastructure estimate before/after known timetable change | Expected node/section track counts from fixture; distinguish estimate from certification | SG+U | M10 |
| L01 | V; create project and variant, load; also standalone default | Correct initial model, IDs and version metadata; no backend required in standalone | BE+U | M08 |
| L02 | V; save historical version as new variant; switch; archive/delete authorized disposable variant | Independent model/version lineage, route navigation and confirmation semantics | BE+VH+U | M09 |
| L03 | G+I; import current/legacy JSON and roundtrip export; invalid JSON | Model equivalence under documented migration; invalid behavior characterized | IM+U | M06 |
| L04 | G; export SVG/PNG from zoomed/culled state and active filter | Correct export extent, visible semantics, CSS/text, restored LOD/viewport | U | M09 |
| L05 | V; perform no-op view changes, actual edit, save and simulate transient failure using test stub | Correct save/queue/retry, no unintended duplicate history; model and version lineage verified | BE+U | M09 |
| L06 | V; exercise normal read-only/editor roles in isolated test fixture; archive/unarchive | Expected visible controls and documented permitted actions; persistence contract preserved | BE+U | M09 |
| L07 | G; switch editing/topology/note/multi/OD/SG modes | Expected mode, selections and panels; no unintended domain change | U | M02 |

## 4. Expanded scenarios

22 additional cross-cutting scenarios (some refine original groups rather than represent unique features). IDs stable; all are proposed characterization cases, not claims of production coverage.

| ID | Capability | Fixture and action | Acceptance observation | Existing test candidates + gap |
|---|---|---|---|---|
| X01 | Station/trainrun search and focus | G; search existing and missing names under filters; select result | Correct searchable scope and navigation | U |
| X02 | Labels and groups lifecycle | G; create, rename, associate, remove and change grouping | No dangling labels; correct filter semantics | U |
| X03 | Note rich text and layer order | G; edit rich text/color/size, open overlapping notes | Sanitized rendering and correct z-order/DTO | O+U |
| X04 | Base data export/import | CSV; export and import legacy/current headers | Supported columns and station properties preserved | B+U |
| X05 | Resource/track capacity | G; adjust capacity independently from geometry | Persisted capacity and occupancy output correct | R+SG+U |
| X06 | Traffic side and rendering style | G; toggle traffic side, orthogonal style, reload | Metadata, routes and operation output correct | U |
| X07 | Theme/language | G; switch theme/language and return | Correct locale/appearance; no timetable mutation | U |
| X08 | Travel time creation estimator | G; create section using available estimator modes | Expected initial time and constraints | U |
| X09 | Explicit propagation | G; propagate times from both ends of asymmetric/non-stop chain | Directional propagation and locks correct | TT+S+U |
| X10 | Graphic time/path sliders | G; change time/path window and zoom | Correct viewport/projection, no unintended model edits | SG+U |
| X11 | OD export and penalty | G; set penalty, export matrix CSV | Rows/costs/transfers equal displayed query semantics | OD+U |
| X12 | Trainrun CSV export | G; export with selected scope and active filter | Correct trainruns, stops and times | U |
| X13 | Print | G; print current diagram with filter panel open | Print layout and UI restoration as baseline | U |
| X14 | Preview history | V; preview old version then exit | Autosave paused during preview; restore latest model/history context | VH+U |
| X15 | Release and restore | V; publish personal snapshot then restore earlier version | Expected new version and preserved history | BE+VH+U |
| X16 | Version conflict/recovery | V; use isolated concurrent-editor fixture; exercise documented conflict resolution | Existing conflict semantics, model integrity and user confirmation | BE+U |
| X17 | Drop snapshots | V; cancel then confirm discard personal changes | Correct scope and restoration per current contract | BE+VH+U |
| X18 | Project lifecycle | V; create/update/archive/unarchive/delete disposable project | Correct lifecycle, confirmation and version associations | BE+U |
| X19 | Embedding API lifecycle | G; initialized/uninitialized host, DTO roundtrip, incremental note sync | Public interface, anti-echo, operation payload and host state preserved | A+O+U |
| X20 | Standalone URL fragment import | I; valid compressed fragment, invalid fragment | Load correct model or documented error; address fragment behavior | IM+U |
| X21 | Two scenario isolation | G; load two different scenario fixtures sequentially; optional independent service instances | Measure static routing/ID interactions; characterize supported concurrency, not impose new contract | U |
| X22 | Compound edit failure | G+I; run authorized local fixture with invalid input/cancel in multi-step edit | Characterize intermediate DTO/events/rollback; separate existing behavior from proposed requirement | U |

## 5. Existing test inventory and reuse

Pinned frontend tree includes service/model tests, view tests and integration-testing directory. The following source files are candidates. The presence of a test file or case title is not proof of full behavior coverage; inspect assertions, then run existing suite before claiming PASS.

- N: [src/integration-testing/node.service.test.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/integration-testing/node.service.test.spec.ts)
- T: [src/app/services/data/trainrun.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun.service.spec.ts)
- S: [src/app/services/data/trainrunsection.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrunsection.service.spec.ts)
- TT: [src/app/services/data/trainrun-section-times.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun-section-times.service.spec.ts)
- O: [src/integration-testing/note.service.test.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/integration-testing/note.service.test.spec.ts)
- R: [src/integration-testing/resource.service.test.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/integration-testing/resource.service.test.spec.ts)
- B: [src/integration-testing/basedata.service.test.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/integration-testing/basedata.service.test.spec.ts)
- P: [src/app/services/util/port-ordering.algo.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/util/port-ordering.algo.spec.ts)
- RC: [src/integration-testing/reconnect.trainrunsections.test.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/integration-testing/reconnect.trainrunsections.test.spec.ts)
- CV: [src/app/view/editor-main-view/data-views/connections.view.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/connections.view.spec.ts)
- F: [src/app/services/ui/filter.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/filter.service.spec.ts)
- C: [src/app/services/data/copy.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/copy.service.spec.ts)
- A: [src/app/app.component.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/app.component.spec.ts)
- L: [src/app/services/util/auto-layout.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/util/auto-layout.service.spec.ts)
- PT: [src/app/services/util/position.transformation.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/util/position.transformation.service.spec.ts)
- UN: [src/app/services/data/undo.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/undo.service.spec.ts)
- IM: [src/app/services/data/netzgrafik-import.service.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/netzgrafik-import.service.spec.ts)
- OD: [src/app/view/util/origin-destination-graph.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/util/origin-destination-graph.spec.ts)
- SG: [src/app/streckengrafik/services/streckengrafik.services.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/streckengrafik.services.spec.ts)
- PK: [src/app/perlenkette/model/perlenkette-tests.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/perlenkette/model/perlenkette-tests.spec.ts)
- VH: [src/app/view/variant/variant-view/variant-history/variant-history.component.spec.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/variant/variant-view/variant-history/variant-history.component.spec.ts)
- BE: backend [integration test directory](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/src/test/java/ch/sbb/pfi/netzgrafikeditor/integrationtest), includes CreateProjectIT, CreateVariantIT, CreateVariantFromVersionIT, CreateVersionIT, RestoreVersionIT, DropSnapshotsIT, RaiseSnapshotsToNewestReleaseVersionIT, FetchProjectIT, FetchVariantIT, FetchVersionIT, UpdateProjectIT, DeleteProjectIT and DeleteVariantIT; filenames confirmed by tree, not all assertions inspected.
- U: new/expanded characterization test required, often cross-view UI or end-to-end integration.

Concrete examples read: Node integration has undock/redock with time locks, one-way connections and selected moves; Trainrun tests include frequency and combine with disconnected segments; TrainrunSectionTimes tests have parameterized edits, >60-minute travel time, symmetry and non-stop cases; Note integration explicitly tests external sync anti-echo; AppComponent tests host exposure and initialization; import tests reject invalid JSON/fragment; copy tests visible and selected subsets; SG integration includes track alignment. PK model spec has only two named cases, and VariantHistory spec only a creation smoke test; full cross-view and history behavior cannot be assumed covered.

## 6. Replay and acceptance gates

For each of W1 network construction, W2 timetable editing, W3 analysis, W4 variant management, run a repeatable multi-operation session with initial/final state and per-action checkpoints. W5 automation is hypothetical and separate. Include real modes, filter combinations, valid and invalid transitions, cancellation, large fixtures and persisted reload. Do not assume operation frequencies from synthetic repetitions.

R2 instrumentation must collect: per-action event count and ordering, per-layer calls, PK and SG/OD activity, DTO construction and serialization, CPU, p50/p95 latency, frames and heap; no production telemetry. Same fixture, action script, versions and environment for comparisons. Report actual event counts separately from static predictions. Baseline before any structural change. Existing M01-M10 IDs in R1A retained; map additional scenarios during harness implementation.

Gate status:
- Original ID coverage: 67/67, 12 primary source paths supplemented. Static path only.
- Additional scenarios: 22. Total 89 specifications. These are scenario families; parameterized branches produce more individual tests.
- Matrix integrity: unique IDs, exact original 67-ID coverage, nonempty scenario fields checked when authored; re-read verification required.
- Existing tests: source inventory and selected case titles reviewed; no test run.
- Missing: complete runtime traces, fixture implementation and assertions, validation against actual planners and observed frequency, independent benchmark and backend integration results.
- R1 source audit is sufficiently documented to begin controlled R2 baseline work, but formal business-completeness and R1 sign-off remain open. Do not choose a target architecture, propose production changes, or initiate migration before evidence/requirements review.

Research order remains AS-IS understanding → measured workload and acceptance baseline → compare candidate TO-BE structures → choose smallest justified structure → incremental migration. No AI integration or architectural technology choice at this gate.
