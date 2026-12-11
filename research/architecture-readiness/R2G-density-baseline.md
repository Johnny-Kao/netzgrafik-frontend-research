# R2G — Connected network and shared-station density

Status: initiated; results pending. [GC #48862737944](https://github.com/Johnny-Kao/netzgrafik-frontend-research/actions/runs/48862737944), workflow commit a0ff6b917e14e123cada041c22f99563407731ca. Upstream pinned 60d1b71a9cdd9f84dc0b4e58f5da68744a49e59d. [Probe](r2-density/architecture-density.spec.ts). No production changes, no #1521 patch in this run (AS-IS baseline).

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
