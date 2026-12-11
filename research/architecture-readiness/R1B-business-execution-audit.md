# R1B — Business operation map, cross-view analysis, backend and workflow evidence

2026-12-12. Research order agreed: understand current system and real business semantics first; compare candidate target structures second; design an incremental migration only after target and baseline are justified. No target structure is selected in R1. No production changes or upstream activity.

Frontend pinned snapshot: [60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/commit/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d); version 2.13.8. Backend pinned main: [a103a56ebb6943e037fae2dc7f01941c9d4d129b](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/commit/a103a56ebb6943e037fae2dc7f01941c9d4d129b). Both Git trees were fetched recursively, not truncated; source inspection covered selected files, not all tree contents. R1A remains the evidence baseline. This document supplements rather than supersedes R0/R1A.

## 1. All 67 R0 operation groups mapped

All 67 original IDs have an initial source-based entry-to-service chain. D = direct chain confirmed by inspected source, P = partial chain or grouped operation with unresolved branch/entry/semantics. D does NOT mean all call sites, branch conditions or runtime counts are proven. The source-key index below links to pinned files. The final column states acceptance or follow-up, not necessarily a bug.

State: M = model/domain change, V = view/interaction, S = selection, Q = query/scope/analysis, P = persistence/integration. Multi-category operations must preserve both meanings; these labels are descriptive of business intent, not a proposed implementation. All 67 real user frequencies remain UNKNOWN at per-operation granularity; R0 F1–F5 values are hypotheses only.

| ID | Operation | Observed entry and service path | State | Trace | Business invariants / missing detail |
|---|---|---|---|---|---|
| A01 | Pan | EV.onViewboxChanged → UI.setViewboxProperties → CULL → five data streams (six direct displays) | V | D | Viewport only; no business edit; retain full-export mode |
| A02 | Zoom in/out | MENU.onZoomIn/Out → UI → EC zoom subscription → SVG mouse controller → EV zoom/viewbox callbacks → CULL | V | D | Separate wheel gesture, callback and LOD crossings; SG zoom uses time slider |
| A03 | Reset/recenter | MENU.onZoom100 → UI.zoomReset; UI.viewportCenteringOnNodesBoundingBox → EC.moveNetzgrafikEditorViewFocalPoint → controller | V | D | Reset/recenter and SG reset distinct |
| A04 | LOD change | EV.zoomFactorChanged → UI.zoomFactorSubject → LOD subscription; EV.getLevelOfDetail used by layers | V | D | Threshold transitions not every tick; export overrides |
| B01 | Hover/mousemove | NV/SV/CV/NO event handlers → D3 hover class; EV.onEarlyReturnFromMousemove → preview update | V | P | Mode-dependent hover, no unintended mutation |
| B02 | Node selection | NV.onNodeMousedown → EC bindings → NS.selectNode/unselectNode → nodesUpdated | S | D | Analytics mode uses shortest-distance query instead; multi mode differs |
| B03 | Trainrun selection | SV.handleDefaultTrainrunSectionMouseUp → TR.setTrainrunAsSelected → TS.unselectAllTrainrunSections → trainrunsUpdated | S | D | Connected highlights, PK and SG selection |
| B04 | Section selection | EC.bindSetTrainrunSectionAsSelected → TR.setTrainrunAsSelected → TS.setTrainrunSectionAsSelected | S | D | Three direct section emissions in inspected binding path |
| B05 | Note selection | NO.onNoteMousedown → EC.bindSelectNote/UnselectNote → NT selection → notesUpdated | S | D | Preserve mixed selection |
| B06 | Box/multi/all select | EV.updateMultiSelect → NS/NT/TS selection and updates; KEY.onSelectAll uses visible notes/nodes | S | D | Selection scope, rectangle geometry, mode |
| B07 | Modifiers/drag preview | KEY.forwardCtrlKeyInformation → preview canCombineTwoTrainruns; EV.onCtrlKeyChanged/onEarlyReturnFromMousemove | V | P | Preview vs committed change |
| B08 | Detail panels | NV.onNodeDetailsClicked/DblClick → EC.bindShowNodeInformation; SV text/arrows → EC show trainrun/section/one-way dialog | S | D | Selection side effects and PK lifecycle |
| C01 | Add/delete node | EC.bindAddNode → NS.addNodeWithPosition; KEY.onKeyPressedDelete → NS.deleteNode; KeyS → deleteNodeUndockTransitions | M | D | Resource, ports, connections, labels, keep-vs-delete sections |
| C02 | Single node drag | NV.onNodeDragStart/Dragged/End → doDrag → EC.bindMoveSelectedNodes → NS.moveSelectedNodes | M/V | D | Pause/resume undo, final raster snap, route updates |
| C03 | Multi-node move | MENU.onMultiNodeMoving → EV selection → NV.doDrag → NS.moveSelectedNodes + NT.moveSelectedNotes | M/V | D | Mixed selection, relative positions, final snap |
| C04 | Node attributes | DETAIL → NS.changeNodeBetriebspunktName/changeNodeFullName/changeConnectionTime/changeLabels; ResourceService.changeCapacity; NS.changeHaltezeit | M | D | Display dimensions vs operational capacity/dwell/transfer rules |
| C05 | CSV import | TOOLS.onLoadBaseData → BaseDataService.setBaseData → DATA baseData subscription → NS.setNodePropertiesFromBaseData | M | P | Base-data import confirmed; exact new-node CSV workflow and mapping need fixture validation |
| C06 | Port ordering | NS.initPortOrdering/reorderPortsOnNodesForTrainrun; LAYOUT.optimizeLayout; TR category/frequency/title update paths | M/V | P | Port order, geometry and ordering algorithm; exact UI setting path pending |
| D01 | Add/delete trainrun | EC.add section binding → TS.createTrainrunSection (new or selected trainrun); TRTAB.onDeleteTrainrun/KEY → TS.deleteAllTrainrunSectionsOfTrainrun | M | D | Implicit creation, orphan cleanup, operation semantics |
| D02 | Add/delete section | NV docking → EC.bindAddTrainrunSectionWithSourceTarget → TS.createTrainrunSection; SV deletion → EC → TS.deleteTrainrunSection | M | D | Port/transition/connection consistency |
| D03 | Extend/shorten/reroute | NV.handleMouseUpEvent → EC.bindReconnectTrainrunSection → TS.reconnectTrainrunSection | M | D | Preserve endpoint identity, direction and timing |
| D04 | Split/combine | EC.bindSplitTrainrunIntoTwoParts / bindCombineTwoTrainruns → TR.splitTrainrunIntoTwoParts/combineTwoTrainruns; SV pin mouseup combines | M | D | Circular, disconnected and one-way pairing |
| D05 | Dock/undock | NV endpoint mouseup → TS.reconnectTrainrunSection; EC.bindUndockTransition → NS.undockTransition | M | P | Transition drag path and cancellation need branch-by-branch trace |
| D06 | Intermediate stop | NV drag stop or KEY.insertStopNodes → TS.replaceIntermediateStopWithNode; TIME number-of-stops buttons → TS.updateTrainrunSectionNumberOfStops | M | D | Stop replacement, count, split/dock and time conservation |
| D07 | Trainrun properties | TRTAB.onTrainrunTitle/Category/TimeCategory/FrequencyChanged → TR.updateTrainrunTitle/Category/TimeCategory/Frequency; ROUND → updateDirection | M | D | Frequency offset, propagation, port ordering; trainrun labels path pending |
| E01 | Arrival/departure | TSTAB sets section and offset; PKS buttons → TIME onNode*TimeChanged → TS.setTimeStructureToSingleTrainrunSection or setTimeStructureToTrainrunSections | M | D | Locks, symmetry, both directions, offsets, precision |
| E02 | Travel time | PKS onTravelTime/onBottomTravelTime → TIME → TS single or chain time structure | M | D | Forward/backward, non-stop chain, validation |
| E03 | Dwell time | DETAIL.onHaltezeitChanged/no-halt controls → NS.changeHaltezeit; time propagation uses category dwell | M | P | Trace exact propagation and distinction from section time editing |
| E04 | Symmetry | PKS onLeftNodeSymmetryToggle/onRightNodeSymmetryToggle → TIME → TS time/symmetry operations | M | P | Node vs section symmetry; exact all branches pending |
| E05 | Time locks | PKS lock buttons → TIME.onButtonTravelTimeLock/onButtonNodeLeftLock/onButtonNodeRightLock → TS lock/update paths | M | P | All lock combinations, non-stop chains and UI state |
| E06 | Stop/non-stop | NV/EC.bindToggleNonStop → NS.toggleNonStop → TR.trainrunsUpdated; PKN same domain methods | M | D | Transition and consecutive times, PK and SG refresh |
| F01 | Transfer connections | SV pin mouseup → EC.bindAddConnectionToNode → NS.addConnectionToNode; EC.bindRemoveConnectionFromNode → NS removal | M | D | Transfer feasibility, endpoints, direction, no self/duplicate invalid connections |
| F02 | Connection pin drag | CV.onConnectionPinDragged updates SVG cx/cy; drag end restores coordinates if still hovered, otherwise removes connection; selects underlying trainrun | V/M | D | During drag visual only; drop can remove connection |
| G01 | Category/frequency filter | FV.onCategoryChanged/onFrequencyChanged → FILTER enable/disable → filterChanged → UI layer fan-out + analytic consumers | Q/V | D | Scope changes affect visible trains, copy/delete and analysis |
| G02 | Time category/direction | FV.onTimeCategoryChanged/onDirectionChanged → FILTER → same fan-out | Q/V | D | Direction and temporal scope |
| G03 | Symmetry filter | FV.onSymmetryChanged → FILTER → filterChanged | Q/V | D | Symmetry determination vs display flag |
| G04 | Label filters | FL → FILTER.setFilterNodeLabels/setFilterNoteLabels/setFilterTrainrunLabels; filterChanged | Q/V | D | Label group AND/OR, reset, object scope |
| G05 | Empty/non-stop nodes | FV.filterAllEmptyNodesChanged/filterAllNonStopNodesChanged → FILTER → fan-out | Q/V | D | Hidden endpoints and cumulative time labels |
| G06 | Arrows | FV.filterDirectionArrowsChanged/filterAsymmetryArrowsChanged → FILTER → common fan-out | V | D | Preserve SVG and filter operation output |
| G07 | Time display | FV.filterArrivalDepartureTimeChanged/filterTravelTimeChanged/filterBackwardTravelTimeChanged/filterShowNonStopTimeChanged → FILTER | V | D | Travel time toggle calls forward/backward setters separately |
| G08 | Names | FV.displayNodesFullNameChanged/filterTrainrunNameChanged → FILTER | V | D | Node size and edge label geometry may change |
| G09 | Notes/connections display | FV.filterNotesChanged/filterConnectionsChanged → FILTER | Q/V | D | Verify visible-note copy/delete scope |
| G10 | Time precision | FV.onTimeDisplayPrecisionChanged → FILTER.setTimeDisplayPrecision; TIME uses precision for time edits | M/V | D | Not purely cosmetic; preserve rounding behavior |
| G11 | Temporary filter override | MENU.onFilter → FILTER.resetTemporaryDisableFilteringOfItemsInView/toggleTemporaryDisableFilteringOfItemsInView | Q/V | D | Temporary scope and restoration |
| G12 | Saved filters | FV.onSaveAsNewFilterSetting/onEditFilterSettingSave/onFilterSettingChanged/reset controls → FILTER | M/Q | D | Saved settings vs active copy; reset invokes multiple setters |
| H01 | Add/edit/delete note | EC.bindAddNote/bindEditNote → NT.addNote + dialog; KEY delete → NT.deleteNote; APP external sync methods | M | P | Local form save wiring pending; external create/update/delete proven, anti-echo |
| H02 | Note drag | NO.onNoteDragStart/Dragged/End → doDrag → EC.bindMoveNote or moveSelectedNotes/Nodes → NT/NS | M/V | D | Undo grouping, snap and mixed selection |
| I01 | Auto layout | KEY KeyL → LAYOUT.optimizeLayout → NS.changeNodePositionWithoutUpdate/initPortOrdering → CULL | M/V | D | Scope, anchor, preserve topology, geometry/metadata events |
| I02 | Scale network | EV.onScaleNetzgrafik → POS.scaleNetzgrafikArea → model positions/port order/route → CULL | M/V | D | Scale center, undo, viewbox dependency |
| I03 | Keyboard align | KEY ArrowLeft/Up/Down/Right → POS.alignSelectedElementsTo*Border | M/V | D | Correction: these are border alignment commands, not generic nudge |
| J01 | Undo/history | KEY Ctrl+Z and Ctrl+Y → onRevertLastChange → UNDO.undo → DATA.loadNetzgrafikDto | M/P | D | Both keys undo; independent redo stack not established |
| J02 | Copy/paste/duplicate | KEY → COPY.copyCurrentVisibleNetzgrafik/insertCopiedNetzgrafik → DATA.insertCopyNetzgrafikDto; duplicate branches → TR/NS/NT | M/Q | D | Copy uses localStorage and selection/filter, remap IDs |
| J03 | Bulk delete | KEY.onKeyPressedDelete → deleteTrainrunsAndEmptyNodesIfFilteringActive/removeAllSelectedNodes/NT etc. → service update fan-out | M/Q | D | Visible vs selected vs hidden, readonly, dependent cleanup |
| J04 | Merge Netzgrafik | DATA.mergeNetzgrafikDto and IMPORT import/insert workflows → NS/TR/TS merge | M | P | Exact merge entry mode and error rollback pending |
| K01 | OD/shortest path | MENU.onOriginDestination or analytics mode → ODV/OD.originDestinationData; NV/SV → EC → AN.calculateShortestDistanceNodes* | Q | D | OD output selected/visible nodes, path through other nodes, 24h vs 16h shortest-path horizon |
| K02 | Streckengrafik | MENU.onStreckengrafik → UI mode/selected trainrun → SG1→SG2/SG3→SG4→SG5→SG6→SG7→SG8 | Q/V | D | Cross-view selection, mode guard, route/time/corridor semantics |
| K03 | Corridor selection | MENU.onStreckengrafik → UI multi-selected corridor flag; SG1.createCorridorFromSelectedTrainrun or createCorridorFromSelectedNodes | Q | D | Explicit corridor, node ordering, gaps/branches |
| K04 | Perlenkette | SV.clickSelectedTrainrunSection → UI.showPerlenkette → PK selected trainrun projection → PKV/PKS/PKN | Q/V/M | D | Read projection and edit commands are separate; multiple subscriptions |
| K05 | Track occupancy | SG4 toggle → SG5 filter → SG6.computeTrackAlignments; KOV → KO data preparation | Q | D | Node capacity, selected corridor, headway, turnaround and direction |
| K06 | Infrastructure estimate | SG6.render → computeTrackAlignments/extractStreckenGleis/mapTrackToTop → downstream SG7/SG8 | Q | D | Estimated tracks, not microscopic safety feasibility; compare independent node estimator |
| L01 | Create/load project/variant | PRJ.createProject → generated backend; VAR.create variant → navigate editor; VC.load → model → DATA.loadNetzgrafikDto | P/M | D | Initial snapshot, migration, auth, standalone |
| L02 | Copy/switch/delete variant | VAR/VC → generated variant/version API → navigation/load; backend VariantService createFromVersion/archive/delete | P | P | Full UI/version history routes and copy workflow need replay |
| L03 | JSON import/export | TOOLS.onLoad → FileReader → IMPORT.importNetzgrafikJson → DATA; TOOLS.onSave → DATA.getNetzgrafikDto → Blob | P/M | D | Schema migration, standalone fragment, invalid input, import modes |
| L04 | SVG/PNG export | TOOLS.onExportContainerAsSVG/PNG → LOD.disableLevelOfDetailRendering → CULL(false) → export → re-enable | V/P | D | Whole graph, visible-filter semantics, restore state, CSS/SVG compatibility |
| L05 | Save/autosave/retry | AS change observable → VC autosave → createSnapshot/uploadSnapshot → backend VersionService; pending/retry handling | P | D | Version base, no change vs persisted change, conflict/restore |
| L06 | Share/permissions/read-only | PRJ/VAR project update → backend project membership; VC.getVariantIsWritable and UI mode gates; backend AuthorizationInfo | P | P | Authorized roles, archive lifecycle and backend enforcement; full coverage tests pending |
| L07 | Editor mode | MENU topology/note/multi/SG/OD/analytics handlers → UI.setEditorMode → EC/EV.setEditorMode; mode-dependent consumers | V/Q | D | Clear selections, read-only, side-view lifecycle |

Coverage: 67/67 grouped IDs mapped, 55 direct paths, 12 partial paths. Complete runtime and all-dialog/branch coverage has not been claimed. The operation inventory is deliberately stable across research; split into finer scenarios in the acceptance matrix rather than inflate the count with aliases. New capabilities below must also be added.

### R0 / R1A corrections

- I03 arrows align selected items to a border, not generic keyboard nudge (KEY 416–433).
- J01 Ctrl+Z and Ctrl+Y both invoke undo (KEY 128–135, 435–441); no redo contract established.
- F02 connection drag is a UI preview; on drop outside the hovered node it can remove a transfer, not simply reposition a persisted pin (CV 365–395).
- G10 time display precision is consumed by timetable-edit logic (TIME 710, 772). A visual-looking setting may affect business rounding.
- C04 also includes capacity, connection time and per-category dwell/no-halt. These are distinct constraints, not display fields.
- TS uses an array plus a secondary Map keyed by trainrun ID, not just an array. TS 46–50, 139–170 shows index maintenance and rebuild on remove/reassignment. Include this in the ownership map and do not introduce another index blindly.
- OD all-pairs timeLimit is 24*60 (OD 59–70), whereas shortest-path highlighting uses 16*60 (AN 46–66). Do not unify these without understanding requirements.
- L03 toolbar onSave is JSON file export, not backend save.
- C05 inspected base-data CSV path does not by itself prove the create-node CSV workflow; still partial.

### Additional scenarios not adequately covered by the 67 grouped IDs

Search stations/trainruns and navigate to result; global label/group management and logical filters; note rich-text/color/size/front-back order; base data import/export and validation; resource capacity/track occupancy and connection/headway constraints; traffic-side and rendering-style settings, theme and language; travel-time estimator selection; explicit time propagation along trainrun; intermediate-stop count; selected-node corridor and graphic time/path sliders; OD penalty and CSV export; trainrun CSV export; print; version preview, restore, release, conflict handling, archive/unarchive and project access lifecycle; embedding host events and incremental note sync; standalone fragment import. These are not new feature requests. Audit each UI/template and domain behavior before freezing the exhaustive list. Planned #654 collapsed-node behavior and #1449 optimizer are separate future cases, not current deployed behavior.

### Source index (pinned)

- EV: [view/editor-main-view/data-views/editor.view.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/editor.view.ts)
- EC: [view/editor-main-view/editor-main-view.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/editor-main-view.component.ts)
- NV: [view/editor-main-view/data-views/nodes.view.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/nodes.view.ts)
- SV: [view/editor-main-view/data-views/trainrunsections.view.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/trainrunsections.view.ts)
- CV: [view/editor-main-view/data-views/connections.view.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/connections.view.ts)
- NO: [view/editor-main-view/data-views/notes.view.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/notes.view.ts)
- KEY: [view/editor-main-view/data-views/editor.keyEvents.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/editor.keyEvents.ts)
- MENU: [view/editor-menu/editor-menu.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-menu/editor-menu.component.ts)
- TOOLS: [view/editor-tools-view-component/editor-tools-view.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-tools-view-component/editor-tools-view.component.ts)
- DETAIL: [view/editor-side-view/editor-node-detail-view/editor-node-detail-view.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-side-view/editor-node-detail-view/editor-node-detail-view.component.ts)
- TRTAB: [view/dialogs/trainrun-and-section-dialog/trainrun-tab/trainrun-tab.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/dialogs/trainrun-and-section-dialog/trainrun-tab/trainrun-tab.component.ts)
- TSTAB: [view/dialogs/trainrun-and-section-dialog/trainrunsection-tab/trainrun-section-tab.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/dialogs/trainrun-and-section-dialog/trainrunsection-tab/trainrun-section-tab.component.ts)
- ROUND: [view/dialogs/trainrun-and-section-dialog/trainrun-roundtrip-tab/trainrun-roundtrip-tab.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/dialogs/trainrun-and-section-dialog/trainrun-roundtrip-tab/trainrun-roundtrip-tab.component.ts)
- FV: [view/editor-filter-view/editor-filter-view.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-filter-view/editor-filter-view.component.ts)
- FL: [view/editor-filter-view/filterable-label-filter/filterable-label-filter.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-filter-view/filterable-label-filter/filterable-label-filter.component.ts)
- NOTEFORM: [view/dialogs/note-dialog/note-form/note-form.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/dialogs/note-dialog/note-form/note-form.component.ts)
- NOTEEDIT: [view/dialogs/note-dialog/note-edit-element.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/dialogs/note-dialog/note-edit-element.component.ts)
- NS: [services/data/node.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/node.service.ts)
- TS: [services/data/trainrunsection.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrunsection.service.ts)
- TR: [services/data/trainrun.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun.service.ts)
- NT: [services/data/note.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/note.service.ts)
- TIME: [services/data/trainrun-section-times.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/trainrun-section-times.service.ts)
- DATA: [services/data/data.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/data.service.ts)
- FILTER: [services/ui/filter.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/filter.service.ts)
- UI: [services/ui/ui.interaction.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/ui.interaction.service.ts)
- CULL: [services/ui/viewport.cull.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/viewport.cull.service.ts)
- LOD: [services/ui/level.of.detail.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/ui/level.of.detail.service.ts)
- UNDO: [services/data/undo.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/undo.service.ts)
- COPY: [services/data/copy.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/copy.service.ts)
- IMPORT: [services/data/netzgrafik-import.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/netzgrafik-import.service.ts)
- LAYOUT: [services/util/auto-layout.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/util/auto-layout.service.ts)
- POS: [services/util/position.transformation.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/util/position.transformation.service.ts)
- AS: [services/data/auto-save.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/auto-save.service.ts)
- VC: [services/data/version-control.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/data/version-control.service.ts)
- APP: [app.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/app.component.ts)
- API: [app.interface.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/app.interface.ts)
- PK: [perlenkette/service/load-perlenkette.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/perlenkette/service/load-perlenkette.service.ts)
- PKS: [perlenkette/perlenkette-section/perlenkette-section.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/perlenkette/perlenkette-section/perlenkette-section.component.ts)
- PKN: [perlenkette/perlenkette-node/perlenkette-node.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/perlenkette/perlenkette-node/perlenkette-node.component.ts)
- PKV: [perlenkette/perlenkette.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/perlenkette/perlenkette.component.ts)
- SG1: [streckengrafik/services/sg-1-load-trainrun-item.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-1-load-trainrun-item.service.ts)
- SG2: [streckengrafik/services/sg-2-trainrun-path.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-2-trainrun-path.service.ts)
- SG3: [streckengrafik/services/sg-3-trainruns.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-3-trainruns.service.ts)
- SG4: [streckengrafik/services/sg-4-toggle-track-occupier.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-4-toggle-track-occupier.service.ts)
- SG5: [streckengrafik/services/sg-5-filter.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-5-filter.service.ts)
- SG6: [streckengrafik/services/sg-6-track.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-6-track.service.ts)
- SG8: [streckengrafik/services/sg-8-render.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-8-render.service.ts)
- OD: [services/analytics/origin-destination/components/origin-destination.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/analytics/origin-destination/components/origin-destination.service.ts)
- ODV: [services/analytics/origin-destination/components/origin-destination.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/analytics/origin-destination/components/origin-destination.component.ts)
- AN: [services/analytics/analytics.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/analytics/analytics.service.ts)
- KO: [view/knoten-auslastung-view/knoten.auslastung.data.preparation.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/knoten-auslastung-view/knoten.auslastung.data.preparation.ts)
- KOV: [view/knoten-auslastung-view/knoten-auslastung-view.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/knoten-auslastung-view/knoten-auslastung-view.component.ts)
- PRJ: [view/project/projects-view/projects-view.service.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/project/projects-view/projects-view.service.ts)
- VAR: [view/variant/variants-view/variants-view.component.ts](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/variant/variants-view/variants-view.component.ts)

## 2. Cross-view architecture: the editor has multiple business projections

### 2.1 Perlenkette

PK 30–71 subscribes to trainrun, sections, transitions, nodes and connections. Each calls render(); when a trainrun is selected, render reconstructs a PerlenketteTrainrun. PK 90–165 obtains all sections for that trainrun, identifies end nodes, orders start by geometry and traverses parts via TrainrunIterator; connection projection is filtered. It is not merely SVG styling.

PKS 123–130 supplies ordered nodes/section to TrainrunSectionTimesService; 554–739 delegates arrival/departure, directional travel time, locks, symmetry, stop count and explicit propagation. PKS 665–673 and TIME 625–641 show paths with explicit PK render after propagation. PKN 289–293 toggles non-stop using NodeService and trainrunsUpdated. PKV itself accesses DOM to size the panel (203–205), while projection service has no direct DOM call demonstrated in inspected render path.

~~~mermaid
flowchart TD
    M[Trainrun / section / node / transition / connection notifications] --> P[LoadPerlenketteService render]
    P --> Q[Selected trainrun]
    Q --> I[Traverse sections and build chain / connections]
    I --> VM[Perlenkette projection]
    VM --> C[Perlenkette components]
    C --> T[TrainrunSectionTimesService]
    C --> N[NodeService]
    T --> S[TrainrunSectionService]
    N --> M
    S --> M
~~~

Static consequence: one R1A viewport refresh emits nodes twice, sections, transitions and connections once each. With PK service subscribed and a trainrun selected, this accounts for five direct calls to PK.render, each eligible to reconstruct chain data, despite viewport-only intent. This is not an observed runtime count and excludes nested events. Test with selected/unselected trainruns, open/closed panel and all modes. Preserve filtered transfers, disconnected parts, one-way, time locks, direction, geometry-derived ordering and future #654 multi-section view object semantics. Do not assume the panel being hidden disables its root-service subscriptions.

### 2.2 Streckengrafik and infrastructure

SG1 46–86 observes selected-trainrun-by-click, trainruns, sections, filter, mode. Its render method checks StreckengrafikEditing and nonempty data (102–140), then prepares corridor from selected trainrun or selected nodes, emits cached template and derived trainrun items. SG2 builds selected path, SG3 projects trainruns onto path, SG4 controls track-occupier toggle, SG5 filters, SG6 estimates tracks, SG7 handles path slider, SG8 emits render-facing data.

~~~mermaid
flowchart TD
    A[Model data / filter / selected corridor / mode] --> B[SG1 corridor and trainrun items]
    B --> C[SG2 selected path]
    B --> D[SG3 projected trainruns]
    C --> D
    D --> E[SG4 track occupier]
    E --> F[SG5 filter]
    F --> G[SG6 infrastructure estimation]
    G --> H[SG7 path slider]
    H --> I[SG8 display data]
~~~

SG6 35–80 receives selected corridor model, reads frequency metadata via full DataService.getNetzgrafikDto(), computes node track alignments and section required track blocks, maps tracks and forwards the resulting model. Its implementation includes minimum headway, frequency offsets, direction/turnaround and track assignment/occupancy. Node occupancy also has independent KO/KOV path; KOV subscribes to node, trainrun, section, resource updates and KO considers capacity. This is business computation embedded in view-oriented pipelines, not just drawing.

Do not conflate infrastructure estimate with operational certification: NGE is macroscopic; actual microscopic infrastructure feasibility is a separate contract. #1379 draft proposes an InfrastructureEstimatorService and consolidation of section/node track estimation; #1449 draft optimizes timetable changes under infrastructure objectives. Compare their actual input/output assumptions and test coverage before designing another service. Both are upstream research candidates, not current main implementations.

For R2, measure SG1 calls, guards, both SG1 emissions, SG2/3 rebuilds, SG6 invocation, DTO serialization/construction, node occupancy and rendering. Separate corridor changes, time changes, display toggles, pan/zoom, mode inactive/active. No claim that SG always runs for viewport actions: mode guard is explicit.

### 2.3 OD and shortest path

OD 48–90: output nodes = selected nodes when present, otherwise visible nodes; graph may traverse other nodes, uses visible trainruns, configured connection penalty and a 24-hour horizon. It computes all origins, forms matrix rows with reachability, travel time, transfer count and total cost. AN shortest-path visualization uses visible trainruns, 16-hour horizon, zero connection penalty, optionally constrains first section, returns paths. ODV 119–129 listens to filter/trainrun/section changes and reloads matrix data. Compare existing semantics and #1607/#1613, rather than assume one shortest-path contract for all uses.

A caller needs explicit planning scope: graph population, output subset, selected corridor, trainrun visibility, time horizon, objective, transfer rules. Preserving manual editing requires preserving intentional selection/filter effects in the UI. External automation must not silently inherit transient view choices unless that is the specified behavior.

## 3. Backend as-is: persistence and version lifecycle, not timetable solver

Canonical repo: [OpenRailAssociation/netzgrafik-editor-backend](https://github.com/OpenRailAssociation/netzgrafik-editor-backend). Old SBB repo URL redirects. Inspected Project/Variant/Version controllers and services, AuthenticationService and baseline schema at pinned backend SHA.

~~~mermaid
flowchart TD
    H[Planner / embedded host] --> F[Angular frontend]
    F --> E[Domain edits / timetable validation / analytics]
    E --> D[Netzgrafik DTO]
    D --> V[VersionControlService]
    V --> B[Spring controllers / services]
    B --> A[Project / variant / version authorization]
    B --> P[Database transaction]
    P --> J[PostgreSQL version model JSONB]
    J --> V
    V --> F
~~~

| Boundary | Existing design | Implication for future architecture |
|---|---|---|
| Project | ProjectService and ProjectController, membership/access, archive lifecycle | Preserve permission semantics and project ownership |
| Variant | VariantService, create initial snapshot, create from version, archive/delete, user snapshot lifecycle | Variant is persistent scenario boundary, already useful for candidate comparison |
| Version | VersionService creates snapshot from base version, publishes release, restores via new snapshot | Version lineage is not the same as an in-memory domain transaction |
| Storage | PostgreSQL tables projects, projects_users, variants, versions; version model JSONB | Entire planning DTO is the durable payload, not normalized per-node command storage |
| Transaction | Spring @Transactional service methods and database constraints for version creation | Existing atomicity for persistence operations; do not confuse with frontend compound-edit rollback |
| Conflict handling | VersionService validates availability of target snapshot/release numbers; frontend queues and retries saves | Retain conflict and concurrent-user behavior; runtime verification still needed |
| Authorization | AuthenticationService expresses readable/writable/deletable rules based on project membership, admin and archived state; services invoke authorization checks | Do not introduce an alternate mutation path that bypasses the established contract |

Pinned evidence:
- [AuthenticationService](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/src/main/java/ch/sbb/pfi/netzgrafikeditor/api/common/AuthenticationService.java#L222-L254)
- [ProjectService](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/src/main/java/ch/sbb/pfi/netzgrafikeditor/api/project/ProjectService.java)
- [VariantService](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/src/main/java/ch/sbb/pfi/netzgrafikeditor/api/variant/VariantService.java)
- [VersionService](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/src/main/java/ch/sbb/pfi/netzgrafikeditor/api/version/VersionService.java#L45-L190)
- [Baseline schema](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/src/main/resources/db/migration/V1__baseline_schema.sql)
- [VersionController](https://github.com/OpenRailAssociation/netzgrafik-editor-backend/blob/a103a56ebb6943e037fae2dc7f01941c9d4d129b/src/main/java/ch/sbb/pfi/netzgrafikeditor/api/version/VersionController.java)

No security testing or authorization-bypass analysis was performed. This is a responsibility and contract audit, not a security assessment. Full endpoint behavior, deployment configuration, concurrent writes and failure recovery must be validated with local/authorized test fixtures. Do not assert universal authorization enforcement or isolation level from annotations alone. No live-system tests.

Important architectural implication: separating core computations from DOM does not require relocating them to the Java backend. Current frontend execution offers low latency and standalone functionality. Compare local reusable TypeScript domain library, existing custom-element extension, and optional service/worker adapters only after use cases and evidence justify them. Preserve backend storage compatibility.

## 4. Actual users and workflow evidence

Public evidence:
- [OpenRail 2024 Annual Report, p.12](https://openrailassociation.org/documents/OpenRail-Association-Annual-Report-2024.pdf#page=12): reports that SBB planners use NGE daily for long-term macroscopic timetable concepts, rapidly creating variants, analyzing feasibility and supporting decisions. It also describes TypeScript frontend logic chosen for low-latency interactivity, and Spring backend mainly for persistence. Source text retrieved; PDF screenshot tool unavailable for this page.
- [FOSDEM 2025 talk: Human-centric timetable planning](https://archive.fosdem.org/2025/schedule/event/fosdem-2025-5023-netzgrafik-editor-a-human-centric-timetable-planning-approach/): describes user research, planner involvement and usability testing in development. Do not assume the established UI was arbitrary.
- [OpenRail landscape NGE](https://landscape.openrailassociation.org/projects/projects/openrail/nge/): identifies editor, graphic timetable, chain editing, analysis and infrastructure estimation as core capabilities.
- [OSRD integration explanation](https://osrd.fr/en/docs/explanation/netzgrafik-editor/): explains differing macro/micro models and integration objective. Treat exact deployed synchronization capabilities as version-dependent.
- [User manual](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/documentation/USERMANUAL.md): project/variant planning and cross-view navigation/editing.

These establish daily product use and the importance of iterative planning, not the frequency of individual features. The reviewed public sources do not supply per-operation rates, planner-session distributions, event traces or production telemetry. GitHub activity is not user activity. No planner interview was conducted and no telemetry was collected.

### Frequency validation plan (not executed)

1. Ask product owner/representative planners about representative planning stages, dataset scale, mode usage, frequency of major tasks, pain points and indispensable low-frequency workflows. Ask for existing anonymized usability-study findings, not private plans.
2. Define event categories separately: semantic user actions (one drag), technical events (mouse movements), internal calls (subscriptions/validation), frame/persistence effects. Measure separately per mode, dataset and task.
3. Use opt-in approved observation or local synthetic workload replays. Do not add automatic telemetry to production or capture confidential timetable content, user identifiers or keystroke text. Prefer aggregate counts/timing and explicitly approved data.
4. Build representative workloads W1 construction, W2 timetable editing, W3 analysis, W4 variant management; W5 automation remains hypothetical. Include cross-view workflow transitions and exceptions, not just isolated benchmarks.
5. Confirm functional acceptance with planners and maintainers; use code and public documentation for baseline but do not equate that with user validation.

Candidate interview topics (no message sent):
- In a normal planning session, how much work is creating a new topology vs modifying an existing variant, editing times, checking connections and comparing alternatives?
- When do planners switch between Netzgrafik, Perlenkette, Streckengrafik, OD and node occupancy? Which operations must update multiple views immediately?
- Which tasks are repeated or slow, and which rare operations would make a redesign unacceptable if lost?
- What constraints must be preserved when importing, auto-layouting, changing a frequency or creating variants? What would future automation need to expose for review and manual correction?

## 5. Research sequence and gates

~~~mermaid
flowchart TD
    A[Understand AS-IS: users, business, ownership, event semantics] --> B[Complete business acceptance matrix]
    B --> C[Measure real workloads and technical baseline]
    C --> D[Agree requirements and compare TO-BE candidates]
    D --> E[Choose minimal justified target structure]
    E --> F[Design incremental transition and compatibility boundaries]
    F --> G[Validate each step and reconcile upstream PRs]
~~~

Do not start with a chosen architecture such as a generic command bus, centralized store, backend migration or AI adapter. Evaluate existing capabilities and alternatives against agreed business outcomes, operational correctness, maintenance cost and migration cost. Preserve public API, DTO, standalone mode, undo/version history, human editability and cross-view behaviors. Keep a reversible incremental path.

| Gate | Status |
|---|---|
| 67 R0 groups: initial entry/service map | Done (67/67; 55 direct / 12 partial) |
| Detailed branch/runtime traces and new UI operations | Open |
| Perlenkette, Streckengrafik, infrastructure and OD responsibilities | Static paths and dependencies mapped; full business/algorithm validation open |
| Backend roles, model persistence, transaction/version architecture | Static source map done; runtime concurrency/permission/rollback tests open |
| Public evidence of actual product usage | Daily use and user-centered development documented |
| Real per-operation frequencies / representative planner validation | Open; external evidence required |
| Target architecture / migration selection | Not started; intentionally deferred |
| R2 instrumentation / GC | Not executed |

Next: R1C close remaining partial paths and expand missing business cases into executable acceptance scenarios; seek planner confirmation without pretending it is already obtained. R2 can prepare controlled baseline traces without waiting for telemetry, but must not label them real user-frequency measurements. No architecture decision or upstream action before evidence review.
