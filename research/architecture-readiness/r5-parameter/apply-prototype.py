"""Research-only mechanical patch of the pinned baseline; abort on unexpected context."""
from pathlib import Path
def edit(path, replacements):
    p=Path(path)
    s=p.read_text()
    for old,new in replacements:
        if s.count(old)!=1:
            raise RuntimeError(f"Expected one match in {path}: {old[:120]}")
        s=s.replace(old,new,1)
    p.write_text(s)

edit("src/app/services/data/trainrun.service.ts", [
("""    if (trainrun === undefined) {
      trainrun = new Trainrun();
      trainrun.setTrainrunCategory(
        this.dataService.getTrainrunCategory(Trainrun.DEFAULT_TRAINRUN_CATEGORY),
      );
      trainrun.setTrainrunFrequency(
        this.dataService.getTrainrunFrequency(Trainrun.DEFAULT_TRAINRUN_FREQUENCY),
      );
      trainrun.setTrainrunTimeCategory(
        this.dataService.getTrainrunTimeCategory(Trainrun.DEFAULT_TRAINRUN_TIME_CATEGORY),
      );
      trainrun.select();
      this.trainrunsStore.trainruns.push(trainrun);
    }
    return trainrun;
  }""",
"""    if (trainrun === undefined) {
      trainrun = this.createDefaultTrainrun(true);
    }
    return trainrun;
  }

  // Keep default creation rules in one place. Explicit callers need not change selection.
  createDefaultTrainrun(select = false): Trainrun {
    const trainrun = new Trainrun();
    trainrun.setTrainrunCategory(
      this.dataService.getTrainrunCategory(Trainrun.DEFAULT_TRAINRUN_CATEGORY),
    );
    trainrun.setTrainrunFrequency(
      this.dataService.getTrainrunFrequency(Trainrun.DEFAULT_TRAINRUN_FREQUENCY),
    );
    trainrun.setTrainrunTimeCategory(
      this.dataService.getTrainrunTimeCategory(Trainrun.DEFAULT_TRAINRUN_TIME_CATEGORY),
    );
    if (select) trainrun.select();
    this.trainrunsStore.trainruns.push(trainrun);
    return trainrun;
  }""")
])
edit("src/app/services/data/trainrunsection.service.ts", [
("""interface DepartureAndArrivalTimes {""",
"""export type SectionTrainrunTarget = {kind: "existing"; trainrunId: number} | {kind: "new"};

interface DepartureAndArrivalTimes {"""),
("""    retrieveTravelTimeFromEdge: boolean = false,
  ): TrainrunSection {
    const trainrunSection: TrainrunSection = new TrainrunSection();
    const initialTrainrunsLength = this.trainrunService.trainrunsStore.trainruns.length;

    this.updateTrainrunReference(trainrunSection, this.trainrunService.getSelectedOrNewTrainrun());""",
"""    retrieveTravelTimeFromEdge: boolean = false,
    target?: SectionTrainrunTarget,
  ): TrainrunSection {
    // Explicit calls validate identifiers before mutation. Legacy UI path is unchanged.
    const sourceNode = this.nodeService.getNodeFromId(sourceNodeId);
    const targetNode = this.nodeService.getNodeFromId(targetNodeId);
    const existing = target?.kind === "existing"
      ? this.trainrunService.getTrainrunFromId(target.trainrunId) : undefined;
    if (target && (!sourceNode || !targetNode || (target.kind === "existing" && !existing))) {
      throw new Error("Unknown section endpoint or trainrun");
    }
    const trainrunSection: TrainrunSection = new TrainrunSection();
    const initialTrainrunsLength = this.trainrunService.trainrunsStore.trainruns.length;

    const trainrun = target === undefined ? this.trainrunService.getSelectedOrNewTrainrun()
      : target.kind === "new" ? this.trainrunService.createDefaultTrainrun() : existing;
    this.updateTrainrunReference(trainrunSection, trainrun);"""),
("""    const sourceNode = this.nodeService.getNodeFromId(sourceNodeId);
    const targetNode = this.nodeService.getNodeFromId(targetNodeId);

    trainrunSection.setSourceAndTargetNodeReference(sourceNode, targetNode);
    this.addSection(trainrunSection);""",
"""    trainrunSection.setSourceAndTargetNodeReference(sourceNode, targetNode);
    this.addSection(trainrunSection);"""),
("""    this.setTrainrunSectionAsSelected(trainrunSection.getId());
    this.propagateTimesForNewTrainrunSection(trainrunSection);""",
"""    if (target === undefined) this.setTrainrunSectionAsSelected(trainrunSection.getId());
    this.propagateTimesForNewTrainrunSection(trainrunSection);""")
])
edit("src/app/services/analytics/origin-destination/components/origin-destination.service.ts", [
("""// Computed values for an origin/destination pair.""",
"""export type OriginDestinationQuery = {
  nodeIds: readonly number[];
  trainrunIds: readonly number[];
  connectionPenalty: number;
};

// Computed values for an origin/destination pair."""),
("""  originDestinationData(): OriginDestination[] {""",
"""  originDestinationData(query?: OriginDestinationQuery): OriginDestination[] {"""),
("""    const connectionPenalty =
      this.dataService.getAnalyticsSettings().originDestinationSettings.connectionPenalty;
    const nodes = this.nodeService.getNodes();
    const odNodes = this.getODOutputNodes();
    const trainruns = this.trainrunService.getVisibleTrainruns();""",
"""    const connectionPenalty = query?.connectionPenalty ??
      this.dataService.getAnalyticsSettings().originDestinationSettings.connectionPenalty;
    const nodes = this.nodeService.getNodes();
    const odNodes = query
      ? query.nodeIds.map(id => this.nodeService.getNodeFromId(id))
      : this.getODOutputNodes();
    const trainruns = query
      ? query.trainrunIds.map(id => this.trainrunService.getTrainrunFromId(id))
      : this.trainrunService.getVisibleTrainruns();
    if (query && (odNodes.some(n => !n) || trainruns.some(t => !t) ||
        new Set(query.nodeIds).size !== query.nodeIds.length ||
        new Set(query.trainrunIds).size !== query.trainrunIds.length ||
        !Number.isFinite(query.connectionPenalty) || query.connectionPenalty < 0)) {
      throw new Error("Invalid origin/destination query");
    }""")
])
