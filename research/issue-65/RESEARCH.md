# Issue #65 research checkpoint

Upstream: OpenRailAssociation/netzgrafik-editor-frontend @ 5c8b51e0c37debad45781f9d85e5e51a446887f8 (2.13.8).
Research baseline: bc122caf8c04ec0d108222d70e759be495eee7b3.
Issue: https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/issues/65
Official fixture: https://github.com/user-attachments/files/24733498/networkGraphic.7.json (author comment 3771802123).

## Independent source review (not yet native-test validated)

- SG1 loadTrainrunItem L458–595 creates a start PathNode whenever physical node ID matches the start, even on an interior visit. The same problem affects turnaround classification at the terminal end in both orientations. L611–625 assumes immediate Node/Section alternation. SG2 getPaths/addNodesSegmentRelation has the same positional input contract. Candidate experiment: require traversal group boundary, section-specific endpoint, and existing physical endpoint identity. Node.isEndNode (node.model.ts L413–425) returns true for a missing port, so it cannot substitute for the traversal-boundary check. TrainrunIterator.next has loop-detection early termination: avoid assuming group boundary alone implies a real extremity. Investigate partial cancellations and multiple same-station extremity ports separately before staging.
- SG3 render L97–185 emits each matching physical node and section at every corridor occurrence. addNodesSectionRelation L542–605 links by array proximity rather than source visit/corridor identity. With valid A-B input and A-B-C-A-D corridor, two A projections precede one section, so the section's departure link resolves to the wrong A. Do not remove the valid second projection. The initial experiment isolates this contract, without modifying SG3. SG3 branch-only and branch-with-section behavior, rotation, and terminal semantics require explicit controls before changing link construction.
- SG4 expansion is intentionally keyed by physical node ID in current implementation; no change until intended semantics and causal role are established.
- SG6 uses projected index when pairing turnaround nodes and physical identities for infrastructure. It also consumes projected node/section links (e.g. L501–505, L938–951); test actual track occupation and distinguish independent SG6 defects from propagated SG1/SG3 symptoms.
- SG5, SG7, SG8 are downstream filtering/slider/rendering; no production change proposed at this stage.

## Experiment

The supplied brief mentioned a candidate patch and a local mock test result (5/12, 8/12, 9/12, 12/12); the actual patch/ZIP were not attached or verified. Do not treat claimed results as evidence. The SG1 experiment is reconstructed directly from current source. Native Angular tests run two variants with a pinned upstream baseline and the experimental SG1 candidate. SG3 synthetic test uses actual PathNode/PathSection/Sg2/Sg3 classes with an explicitly constructed valid projection input, independently of SG1 data generation. Download and validate the original fixture in CI, log SHA-256, use the real DataService and native traversal, and fail the workflow if the attachment is unavailable. The fixture is not committed under a fabricated value. Expected baseline failures are deliberately visible; no expectation is changed to accommodate a patch.

Further gates before readiness: complete SG3 isolation, four-variant validation; exact browser reproduction, complete topology/track and differential matrix; native full suite, lint, type check, build. No PR or release authorized. This is a research branch, not staging.

## GC round 1 — actual native results

Run https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50262708382. Both jobs downloaded identical official JSON (SHA-256 65b225ef6e43a65489ba10b1fb123d2fe5c99c7a0b0f840883d923c5c5973397), loaded with native DataService, and ran Chrome Headless.
- Baseline: existing 26/26 pass; new 1/3 pass. Actual trainrun 98: LTH-A-ZF-B-ZG-ZF. Forward middle ZF departure 86 vs expected 35, backward 12 path items vs 11, broken alternation. SG3 isolated section departure corridor index 6 vs expected 0.
- SG1-only: existing 26/26 pass; new 2/3 pass. Official fixture and ordinary fixture pass; independent SG3 contract still fails.
- SG3 experiment: construct normal-section links at the original relation-building stage using original source object and corridor occurrence maps, only address ambiguous multiple projections. Preserve existing branch relation logic and unique ordinary projection behavior. No cross-service dependency/public model change. Nodes in multiple valid corridor occurrences are retained. A node's single-link model cannot represent every ambiguous same-side projection; candidate retains existing choice where it is valid and requires further branch/turnaround review. 
- Round 2 uses 4 variants plus multiple segment projection and reversed-orientation tests. Neither the candidate nor the original issue is yet considered fully verified.

Historical contracts to preserve: #100 and #836 confirm circular trainruns supported; #951 protects loop termination; #325 supports disconnected trainrun parts; #761/#786/#787 protect one-way staging semantics. Do not equate a physical station with a visit or a corridor occurrence.

## GC round 2 — four-variant isolation

Run https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50263338686. All 4 jobs passed the 26 existing graphical timetable tests. New native tests: baseline 2/5, SG1-only 3/5, SG3-only 4/5, combined 5/5. SG3-only still fails the actual official SG1 fixture; SG1-only still fails two independent SG3 projection tests. The combined candidate passes both root-cause tests. Reversed corridor direction is a control. These counts supersede neither the original supplied mock matrix nor the full regression gate.

Round 3 adds full SG1–SG6 native pipeline on official JSON (shared station expansion and projected endpoint anchor), ordinary output differential hashes covering path sequence, timing, orientation, branch and track data, native DTO cases, partial cancellation, and full native suite/build/lint checks. No actual interactive browser UI reproduction has yet been recorded.

## GC round 3 — expanded native + differential results

Run https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50264397326. Existing tests: all variants 26/26. New native tests: baseline 8/15, SG1-only 12/15, SG3-only 11/15, combined 15/15. Combined official fixture passed complete native SG1–SG6 assertions, including both legitimate ZF projections, physical-station expansion sharing, track capacity consistency, and projected section endpoint anchors. Seven native DTO scenarios and partial cancellation passed. Five ordinary selected trainruns produced identical serialized differential snapshot SHA-256 across all four variants (IDs 0–4); snapshots include times, orientation, branch type, node/section relationship and track data, excluding volatile internal generated IDs.

Quality: full native suite 686/686 (excluded previously isolated unrelated OD research spec); partial strict-null type check PASS; production build PASS. Lint failed solely because two unused variables and related unnecessary subscriptions were copied into the research test setup. Round 4 removes them and reruns checks, with standalone Chrome DOM/UI evidence (official fixture, actual trainrun selection, graphical timetable, and clicking second ZF label) for baseline and combined. No production code changed since round 2.

## GC round 4 — quality gates and actual browser

Run https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50274209943, head 0c1c288c2366d728154db0a487b197d5923ba527.

- Combined native: 26/26 existing + 15/15 new. Full suite (with unrelated OD research spec excluded) 686/686. Lint PASS, partial strict-null type check PASS, production build PASS.
- Browser baseline and combined both completed official fixture fragment import, selection of trainrun 98, graphical timetable display, and second ZF expansion with zero reported JavaScript exceptions. Both show LTH/A/ZF/B/ZG/ZF and exactly two distinct ZF track/grid rectangles (x=559.1875 and 1322.1875; each width 59, 2 lines); measured DOM results identical. The two underlying traversal and projection integrity defects are demonstrated by failing baseline native assertions and passing combined assertions. **The original visually duplicated side-by-side indicator is not independently reproduced by this interaction on the current upstream base; do not represent the browser comparison as proof that the visible symptom is fixed.** Screenshots are retained in workflow artifacts; pixel-level comparison was not performed.
- Baseline artifact: https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50274209943/artifacts/17216787359
- Combined artifact: https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50274209943/artifacts/17216192872

The research candidate remains confined to SG1 and SG3; no upstream PR has been opened. Next gate: determine whether the reported UI symptom can be reproduced using its original application version or a more precise interaction; reassess minimal SG3 scope and remaining malformed topology/track cases before staging.

## GC round 8 — original visual symptom reproduced and fixed on current upstream

Run: https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50276869041 (tested head 039ca7682bc25c886b24a4ec13bd2f4e7b2a738d).

The missing trigger was corridor orientation, not the section clicked to select the trainrun. `GeneralViewFunctions.getStartForwardAndBackwardNode` chooses the left/top terminal by geographical drawing coordinates. The unmodified reporter attachment selects LTH → ZF. The reverse direction is exercised by rotating **only** the node drawing coordinates 180° within their original bounding box; no trainrun, route, port, transition, direction or timetable values are changed. Both baseline and combined use the identical checksum-verified attachment and coordinate-only rotation, enter the real standalone application through fragment import, select trainrun 98 via a DOM mouse event, open graphical timetable, and exercise both ZF labels and expand/collapse-all.

| Actual Chrome assertion | Current baseline | Current combined |
|---|---|---|
| Original orientation | LTH–A–ZF–B–ZG–ZF | LTH–A–ZF–B–ZG–ZF |
| Reversed orientation | ZF–ZG–B–ZF–ZF–A–LTH | ZF–ZG–B–ZF–A–LTH |
| Reversed ZF track expansion | 3 rectangles; x=90.1875, 801.1875, 881.1875, width=79 each | 2 rectangles; x=90.1875, 853.1875, width=59 each |
| Reversed ZF track grid lines per rectangle | 3 | 2 |
| Reversed expand-all node rectangles | 7 | 6 |
| GUI state assertions | 7/14 | 14/14 |
| JavaScript exceptions | 0 | 0 |

The baseline reproduces the user's reported side-by-side duplicate at the second physical occurrence (x 801.1875 and 881.1875, 79px width, 1px gap). The combined patch removes the spurious third occurrence without suppressing either legitimate ZF occurrence. Both legitimate ZF occurrences still expand/collapse together as before. This independently confirms that the reported visible defect is fixed on 2.13.8 for the official attachment and the tested geometrically reversed layout; not merely an inferred SG1/SG3 fix. Baseline browser job success is observational and intentionally does not imply the baseline assertions passed; seven reverse states were recorded as violations.

Baseline screenshots and actual SVG data: https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50276869041/artifacts/17217748123
Combined screenshots and actual SVG data: https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/50276869041/artifacts/17217389464
Example screenshot filename in each archive: `rotated-second-zf.png`.

The historical 2.10.10 source job remains supplemental; current-baseline reproduction against current-combined suffices for this verified scenario. At this checkpoint the historical job was still executing. No pixel-level image comparison or manual image review is claimed. Production code is unchanged since earlier four-variant native results and complete quality gate. No upstream PR or staging submission has been made. Further staging review can address the independent SG3 projection scope and contracts outside the demonstrated data and regression suite.
