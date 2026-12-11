# R2G — Connected network and shared-station density

Status: scoped PASS 3/3; R2 remains open. [GC #48862737944](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48862737944), workflow commit a0ff6b917e14e123cada041c22f99563407731ca. Upstream pinned 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d. [Probe](r2-density/architecture-density.spec.ts). No production changes, no #1521 patch in this run (AS-IS baseline).

## Design

Same underlying public demo, three replicas, 612 sections, 69 trainruns, unique IDs. Three fixtures:

- disconnected: 153 nodes and 3 connected components of 51 nodes.
- shared_hub: merge only corresponding Zürich node 135 across copies; 151 nodes, one connected component, 69 hub ports (23 x 3).
- dense_shared_stations: merge every corresponding station across copies; 51 nodes, one connected component, triple port counts. Trainruns and their section/transition identities remain distinct.

Resources of removed station copies are removed, surviving station retains original capacity. Port positionIndex reindexed by alignment, endpoints remapped, native DTO load recomputes geometry. This is synthetic density with parallel services, not real Swiss network. Position offsets in shared-hub fixture yield intentionally artificial geometry; compare graph structure and work counts, not realistic layout. Input and loaded graph reference/ID and connectivity assertions required.

## Planned tests

- Mounted real main SVG: wheel and direction-arrow handler, 12 low-overhead samples each, DTO unchanged across alternating series. This is not a same-visible-size isolation study; dense station changes viewport contents.
- OD: two outputs; across replicas Schaffhausen pair in disconnected/hub, two distinct stations in dense case. Disconnected rows expected unreachable; shared hub expected reachable with transfers. Dense case uses a different endpoint pair, so cost comparison reflects topology AND query scope. BuildEdges count and timing separately, six repeats.
- Active OD shared filter handler: unchanged complete ordered result on arrow toggle/restore; explicit changed selected-output scope positive control with service notifications (not full actual checkbox and selection click replay).
- Actual feasible connection creation through NodeService at hub; check connection count. Note OD passenger transfer edge construction uses station connection time and timetable, not explicit displayed Connection objects: these are separate business concepts.
- Actual SG1–SG6 projection: negative cosmetic control and positive selected-train frequency update, compare selected business fields as in R2E, observe OD recalculation directly. No assumption that OD result always changes in a redundant-service network.
- DTO roundtrip after transfer and frequency edits, reference validity and selected persisted fields (not byte-for-byte equality of all DTO state).

If assertions fail, distinguish fixture/oracle issue from implementation defect, preserve failing evidence and do not weaken invariants merely for PASS. R2H will expand executable acceptance scenarios; no claim that all 89 are covered by this study. R2 sign-off remains open pending business completeness and real planner validation.

## Results

GC completed 3/3 PASS. [Parsed evidence](evidence/R2G-density-baseline.json). All loaded fixtures met graph reference and component assertions.

| Fixture | Nodes | Max ports | SVG descendants | OD edges | OD P50 ms | Wheel P50 ms | Arrow P50 ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| shared_hub | 151 | 69 | 862 | 206633 | 85.7 | 13.5 | 14.2 |
| dense_shared_stations | 51 | 69 | 440 | 395771 | 152.4 | 8.6 | 7.4 |
| disconnected | 153 | 23 | 457 | 142517 | 46.2 | 5.4 | 7.3 |

Graph edge count is sensitive to station service density despite constant section and trainrun counts. Dense fixture has different OD endpoints; geometry and visible size differ between fixtures, so latency is not a controlled attribution to density alone. Six OD and twelve UI samples each; P95 here is max, not production tail latency. No real operating timetable claim.

All three fixtures: four OD recomputations on cosmetic toggle/restore with equal complete ordered rows; changed output scope delivered after explicit native service notifications; eight SG outputs on cosmetic toggle/restore equal on selected projection fields; frequency change produced two SG outputs, changed SG projection and DTO, and directly recomputed OD rows differed. Explicit feasible Connection added at hub, distinct from passenger routing transfer rules. Shared-hub cross-replica pair reachable with one transfer, disconnected pair unreachable. Compound edit roundtrip preserved selected persisted semantic projection and valid references, not complete DTO equality.

R2G passes scoped tests; no general proof of all operation families, real connected-network scale, or full SG semantic equivalence. R2H should trace actual native and research tests against all 89 scenario specifications, distinguish partial from complete evidence, implement targeted missing cases, and run backend integration separately. Do not convert test-file presence or total native count into 89/89 acceptance.
