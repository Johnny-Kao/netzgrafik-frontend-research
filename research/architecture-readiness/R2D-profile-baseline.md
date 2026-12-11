# R2D — Real action paths, method attribution and derived-output equivalence

Status: scoped 2/2 research tests PASS. R2 remains OPEN. Pinned upstream 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d, research workflow commit 24bff105f57505f984b738fee1a9f0e2461f06e9. [GC #48850132763](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48850132763), job 150213023818. [Probe](r2-profile/architecture-profile.spec.ts), [raw evidence](evidence/R2D-profile-baseline.json): 27 scenario/dataset profiles, 182 timed actions excluding warmups, 4 output-equivalence records. No upstream or production changes.

## 1. Correct R2C interpretation using actual UI lifecycle

[FilterMainSideView template](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/filter-main-side-view/filter-main-side-view.component.html#L21-L48) conditionally mounts only one main view: Netzgrafik, Streckengrafik or OD. [Mode predicates](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/filter-main-side-view/filter-main-side-view.component.ts#L208-L216) are mutually exclusive. The Perlenkette side panel is separately mounted. [Editor menu](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-menu/editor-menu.component.ts#L198-L274) switches views and selects the corridor/output scope. The [OD SVG controller observer](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/services/analytics/origin-destination/components/origin-destination.component.ts#L375-L396) updates only the OD SVG viewBox and zoom indicator, not the main viewport cull service. SG's [time slider](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/components/slider/time-slider/time-slider.component.ts#L133-L164) handles wheel and movement through TimeSliderService. Thus R2C OD/SG direct-cull results are conditional notification stress tests, NOT costs of normal OD/SG pan/zoom. Do not add cross-view timings or infer everyday frequency.

The shared [filter panel](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/filter-main-side-view/filter-main-side-view.component.html#L8-L31) exists independently of main-view selection. Its [direction-arrow checkbox](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-filter-view/editor-filter-view.component.html#L171-L173) invokes [filterDirectionArrowsChanged](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-filter-view/editor-filter-view.component.ts#L220-L226), which delegates to FilterService. R2D invokes this real handler with a minimal receiver containing the filter state and real service. It is not a full Angular checkbox/browser click test. Reachability is supported by the template and handler, not a deployed UI session. R2D also dispatches actual synthetic mouse/wheel events to the mounted main SVG, through its D3 listeners.

## 2. Method and limits

51 nodes / 204 sections / 23 trains and disconnected 10x copies (510 / 2040 / 230); same selected 13-section trainrun, same 2-port station. Main SVG is mounted; detached before analysis contexts. OD has two selected output nodes and actual matrix data/subscriptions; renderView stubbed. SG1–SG6 actual service pipeline, no SG SVG. Profile wrappers record calls, inclusive wall time, and exclusive wall time (subtract nested *instrumented* calls only). This is **method-level wall-time attribution, not Chrome sampled CPU profile or true CPU self time**. Methods not instrumented remain in their ancestor's exclusive time. Instrumentation/timer overhead, browser GC and randomized test order affect results; compare counts first, approximate costs second. Do not compare instrumented R2D latency directly to uninstrumented R2C. Six samples for interactions/cross-view scenarios, ten for OD/shortest-path direct computation; nearest-rank P95 is max at these counts. Not frame latency or real-world throughput.

## 3. Real main-view actions

| Scenario | 1x P50 / P95 ms | 10x P50 / P95 ms |
|---|---:|---:|
| viewport_selected | 2.50 / 2.80 | 13.40 / 23.40 |
| actual_wheel_alternate | 4.10 / 5.20 | 21.80 / 28.90 |
| actual_pan_gesture | 6.00 / 6.80 | 32.30 / 36.10 |
| selection_alternate | 3.90 / 5.20 | 18.00 / 21.70 |
| direction_arrow_toggle | 3.20 / 3.90 | 11.30 / 12.40 |

Actual wheel action: 2 cull, 12 post-display, 10 PK builds. Five-move pan gesture: 3 cull, 18 post-display, 15 PK builds. Both at both scales. This is one scripted gesture (not an assumed standard number of events). Main-view persisted DTO unchanged across each even-numbered measurement series. Viewport direct refresh has zero SVG mutation records in this fixture. Pan has 42 attribute records, no child-list records. These are synchronous observer records only.

### Direct viewport refresh attribution

| Method | Calls/action (1x) | Calls/action (10x) | Exclusive ms/action (1x) | Exclusive ms/action (10x) |
|---|---:|---:|---:|---:|
| view.displayTransitions | 1.00 | 1.00 | 0.43 | 6.37 |
| section.routeEdgeAndPlaceText | 204.00 | 2040.00 | 0.40 | 2.70 |
| view.cullCheck | 487.00 | 4870.00 | 0.40 | 2.10 |
| node.updateDisplayConstraints | 102.00 | 1020.00 | 0.12 | 0.70 |
| view.displaySections | 1.00 | 1.00 | 0.28 | 0.83 |
| view.postDisplay | 6.00 | 6.00 | 0.07 | 0.05 |
| pk.build | 5.00 | 5.00 | 0.15 | 0.18 |

### Actual wheel attribution

| Method | Calls/action (1x) | Calls/action (10x) | Exclusive ms/action (1x) | Exclusive ms/action (10x) |
|---|---:|---:|---:|---:|
| view.displayTransitions | 2.00 | 2.00 | 0.65 | 8.95 |
| section.routeEdgeAndPlaceText | 408.00 | 4080.00 | 0.67 | 5.13 |
| view.cullCheck | 974.00 | 9740.00 | 0.45 | 3.48 |
| node.updateDisplayConstraints | 204.00 | 2040.00 | 0.15 | 1.10 |
| view.displaySections | 2.00 | 2.00 | 0.63 | 2.02 |
| view.postDisplay | 12.00 | 12.00 | 0.67 | 0.75 |
| pk.build | 10.00 | 10.00 | 0.10 | 0.20 |

### Actual pan attribution

| Method | Calls/action (1x) | Calls/action (10x) | Exclusive ms/action (1x) | Exclusive ms/action (10x) |
|---|---:|---:|---:|---:|
| view.displayTransitions | 3.00 | 3.00 | 0.80 | 12.60 |
| section.routeEdgeAndPlaceText | 612.00 | 6120.00 | 1.02 | 6.62 |
| view.cullCheck | 1461.00 | 14610.00 | 0.85 | 4.67 |
| node.updateDisplayConstraints | 306.00 | 3060.00 | 0.23 | 1.57 |
| view.displaySections | 3.00 | 3.00 | 0.60 | 2.88 |
| view.postDisplay | 18.00 | 18.00 | 0.92 | 0.85 |
| pk.build | 15.00 | 15.00 | 0.38 | 0.15 |

At 10x, a single wheel action invokes routeEdgeAndPlaceText 4080 times and updateNodeDisplayConstraints 2040 times. One scripted pan gesture invokes routing 6120 times and node display constraints 3060 times. Source explains why: [displayTrainrunSection](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/trainrunsections.view.ts#L1832-L1852) routes every section BEFORE culling; [displayNodes](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/nodes.view.ts#L120-L137) updates every node's size constraints BEFORE culling. [routeEdgeAndPlaceText](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/models/trainrunsection.model.ts#L759-L771) derives path and text positions from endpoint geometry. [updateNodeDisplayConstraints](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/view/editor-main-view/data-views/nodes.view.ts#L1177-L1190) calculates text-driven node dimensions. Existing PR #1522 addresses some of these paths; do not infer the entire PR is redundant or already validated. Transitions view is a large observed uninstrumented-subtree cost (about 8.95 ms exclusive per wheel at 10x); inspect owner lookup and #1521 before attributing it to a particular function.

## 4. Analysis functions and output comparison

| Scenario | 1x P50 / P95 ms | 10x P50 / P95 ms |
|---|---:|---:|
| single_node_occupancy | 0.10 / 0.10 | 0.00 / 0.10 |
| single_origin_shortest_paths | 11.80 / 17.60 | 109.60 / 147.50 |
| od_all_visible | 155.90 / 174.20 | not measured |
| od_two_outputs | 15.60 / 21.10 | 169.00 / 224.70 |

| Scenario | 1x P50 / P95 ms | 10x P50 / P95 ms |
|---|---:|---:|
| od_active_viewport | 17.80 / 23.60 | 164.20 / 196.20 |
| od_active_arrow_toggle | 33.90 / 35.20 | 359.40 / 380.60 |
| sg_active_viewport | 40.20 / 48.80 | 81.30 / 98.30 |
| sg_active_arrow_toggle | 73.20 / 81.90 | 150.80 / 159.80 |
| sg_inactive_viewport | 0.10 / 0.10 | 0.20 / 0.30 |

### SG direction-arrow handler attribution

| Method | Calls/action (1x) | Calls/action (10x) | Exclusive ms/action (1x) | Exclusive ms/action (10x) |
|---|---:|---:|---:|---:|
| sg1.loadItems | 2.00 | 2.00 | 0.50 | 1.32 |
| sg1.loadItem | 48.00 | 462.00 | 7.35 | 74.85 |
| sg3.render | 4.00 | 4.00 | 0.97 | 6.73 |
| sg6.sectionTracks | 4.00 | 4.00 | 62.90 | 65.73 |
| sg6.trackAlignment | 4.00 | 4.00 | 1.72 | 1.43 |
| sg6.mapTrack | 4.00 | 4.00 | 0.33 | 0.32 |
| data.dto | 4.33 | 4.33 | 0.22 | 1.20 |

SG1 loads all eligible trainruns and projects them along the selected template, including partial cancellations ([source](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-1-load-trainrun-item.service.ts#L645-L680)). SG3 subscribes independently to selected path and projected trainruns ([source](https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/blob/60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d/src/app/streckengrafik/services/sg-3-trainruns.service.ts#L33-L53)); the two updates trigger two downstream computations per SG1 render. At 10x direction toggle, SG1 loadItem takes approximately 74.85ms/action, SG6 section-track extraction 65.73ms/action, vs 1.43ms/action for node-track alignment. This identifies more precise investigation targets than generic "infrastructure slow". No per-function sampled CPU profile or sub-breakdown within sectionTracks. OD compute dominates arrow action (approx 352ms inclusive mean over two computations at 10x), but internal graph build, topo sort, search and output assembly still not separately instrumented.

### Output equivalence observations (not implemented optimization)

| Dataset | OD outputs observed after direct-cull + toggle + restore | SG projected output equality (cull / toggle / restore) |
|---|---:|---|
| demo_1x | 5/5 equal to baseline (2 ordered pairs) | 2/2, 4/4, 4/4 |
| demo_10x | 5/5 equal to baseline (2 ordered pairs) | 2/2, 4/4, 4/4 |

OD compares complete ordered result rows serialized to JSON. SG compares selected projection fields: trainrun identity/frequency/time, ordered trainrun items, node and section IDs, times, direction, stops, turnaround/extra/headway, track assignments, section segments and immediate node-track children; excludes generated IDs, cyclic parent references, path/layout and deeper track tree. Nonempty outputs checked by log inspection. These are **observed equality of specific outputs for two fixtures**, not an equivalence proof across all business cases, not suppression tests, and not assertions that every repeated update is redundant. Future proof must compare full required business/visible state, including positive controls (time edit or scope change must produce changed output), and preserve host FilterSettingOperation semantics.

## 5. Evidence-based priorities and next steps

- Confirmed: main editor global routing and node-constraint work is tied to display calls; actual wheel and pan fan-out. Candidate invalidation boundaries must preserve geometry changes (node label width, ordering, traffic side, hidden endpoints, LOD, import/export).
- Confirmed: direction-arrow handler can trigger duplicate OD/SG work in active analysis subscription contexts without changing the measured business output. A targeted experiment could decouple cosmetic update from analysis and ensure actual scope/time changes still update results. Not a chosen design.
- Confirmed: SG loadItem grows with total trainruns, and section-track extraction is material even for fixed corridor. Need explicit corridor query and per-stage attribution before deciding.
- Unresolved: transition owner lookup contribution (#1521), OD graph construction vs path computation, SG extraction internals, dense connected cases, full UI lifecycle/click replay, positive controls, 89 acceptance families, independent backend integration, sampled CPU, stable heap and frame latency, real user frequency. R2 remains OPEN.

R2D closes initial real input-path and selected method attribution/equality characterization. It does not establish optimal architecture, approve any production fix, or justify migration. Research order remains AS-IS → evidence and business invariants → compare TO-BE alternatives → migration path.
