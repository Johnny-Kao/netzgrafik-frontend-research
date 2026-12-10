# Remaining group-query callers
Final GC 48483627611 passed 21/21, 53/53 state/order, 15/15 SVG snapshots, 674/674 native. This diagnostic audits actual operation call frequency, not an additional production change. Source base 34ce5f7; exact indexed #1615 vs final candidate from 3131524. Chrome Headless 156 on Mac, 408 sections / 46 trains, maintainer fixture. Instrumentation spy counts getAllTrainrunSectionsForTrainrun; elapsed medians include spy overhead, no independent statistically controlled latency claim. Both targeted tests PASS after setting the clicked train ID for actual timetable rendering.
| Operation | Final calls | Indexed median ms | Final median ms |
|---|---:|---:|---:|
| Load incl. subscribed SVG |92|49|50|
| Full SVG unselected |0|4.2|3.9|
| Full SVG selected |415|4.5|5.0|
| Full SVG selected, symmetric filter |415|8.8|5.0|
| All train paths |46|0.1|0.3|
| All train directions |92|0.1|0.3|
| Connected trains |1|0|0|
| Time edit (same values) |1|0|0|
| Local layout incl. rendering |91–107|13.9|14.4|
| Global layout |0|4.0|3.9|
| Selected pearl render |1|0|0|
| Timetable update default (incl. subscribed SVG/pearl) |178|4.9|5.3|
| Timetable update symmetric |178|5.4|5.1|
Indexed single-class selected SVG: 26,533 group calls; final 415 because symmetry batching bypasses the group lookup. Indexed single-class timetable 3,301 calls vs final 178. Final direct full-store symmetry scans outside batches are not counted here. Local timings are diagnostic, not precise regression percentages.
Static source review: frequency/direction edits, propagation, copy/delete, inversion, missing transitions and direction normalization obtain group once per invocation (merge obtains twice; per-train loops at load, bulk duplicate). Selected-neighbour helper invoked from TrainrunSectionViewObject.generateKey (once per displayed section), plus displayTrainrunSection and displayTransitions. displayTrainrunSection already computes selected train and connected IDs before creating view objects; 408 repeated calls in per-section key generation are redundant for a full graph refresh, subject to confirming no mutation of selection/connections during that pass. Can pass existing selected/connected values to key generation instead of introducing persistent cache; preserve public/default call paths and exact render key behavior. Local layout group lookup once directly, remaining count mostly redraw; global layout direct all sections. Timetable loadTrainrunItems groups by train once then path traversal may call first/last section helpers for each disconnected part. All-train search paths group once each. Analytics cumulative path traversal uses existing node/section iterators, not the group helper. Template direction/symmetry calls can repeat across Angular change detection; full Angular app cadence and valid large graphs not measured. No new production optimization or staging authorized by this audit.
