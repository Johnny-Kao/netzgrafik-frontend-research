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
