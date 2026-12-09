import {LogService} from "../../logger/log.service";
import {Node} from "../../models/node.model";
import {TrainrunSection} from "../../models/trainrunsection.model";
import {
  BackwardNonStopTrainrunIterator,
  BackwardTrainrunIterator,
  NonStopTrainrunIterator,
  TrainrunIterator,
} from "./trainrun.iterator";

describe("TrainrunIterator visited pairs", () => {
  function fixture(length: number, loop: boolean, stopAt = -1) {
    let nodeIdReads = 0;
    const count = loop ? length : length + 1;
    const sections = Array.from({length}, (_, i) => ({getId: () => i + 1}) as TrainrunSection);
    const nodes: Node[] = Array.from(
      {length: count},
      (_, i) =>
        ({
          getId: () => {
            nodeIdReads++;
            return i + 1;
          },
          getOppositeNode: (s: TrainrunSection) => {
            const j = s.getId() - 1;
            return nodes[i === j ? (j + 1) % count : j];
          },
          getNextTrainrunSection: (s: TrainrunSection) => {
            const j = s.getId() - 1;
            return (
              sections[i === j ? i - 1 : i] ??
              (loop ? sections[(i - 1 + length) % length] : undefined)
            );
          },
          getPreviousTrainrunSection: (s: TrainrunSection) => {
            const j = s.getId() - 1;
            return (
              sections[i === j ? i - 1 : i] ??
              (loop ? sections[(i - 1 + length) % length] : undefined)
            );
          },
          isNonStop: () => i !== stopAt,
        }) as unknown as Node,
    );
    const log = jasmine.createSpyObj<LogService>("LogService", ["error"]);
    return {nodes, sections, log, getNodeIdReads: () => nodeIdReads};
  }

  it("traverses a long chain in both directions without false loop detection", () => {
    const {nodes, sections, log, getNodeIdReads} = fixture(250, false);
    const forward = new TrainrunIterator(log, nodes[0], sections[0]);
    const backward = new BackwardTrainrunIterator(log, nodes[250], sections[249]);
    expect(Array.from(forward).map((p) => p.trainrunSection.getId())).toEqual(
      sections.map((s) => s.getId()),
    );
    expect(Array.from(backward).map((p) => p.trainrunSection.getId())).toEqual(
      sections.map((s) => s.getId()).reverse(),
    );
    expect(log.error).not.toHaveBeenCalled();
    expect(getNodeIdReads()).toBeLessThan(250 * 8);
  });

  it("stops on a repeated node-section pair in a loop", () => {
    const {nodes, sections, log} = fixture(5, true);
    // Bound consumption so a regression cannot hang the test runner.
    const iterator = new TrainrunIterator(log, nodes[0], sections[0]);
    for (let i = 0; i < 10 && iterator.hasNext(); i++) {
      iterator.next();
    }
    expect(iterator.hasNext()).toBeFalse();
    expect(log.error).toHaveBeenCalledTimes(1);
  });

  it("preserves non-stop stopping behavior in both directions", () => {
    const {nodes, sections, log} = fixture(5, false, 3);
    const forward = new NonStopTrainrunIterator(log, nodes[0], sections[0]);
    const backward = new BackwardNonStopTrainrunIterator(log, nodes[5], sections[4]);
    expect(Array.from(forward).map((p) => p.node.getId())).toEqual([2, 3, 4]);
    expect(Array.from(backward).map((p) => p.node.getId())).toEqual([5, 4]);
    expect(log.error).not.toHaveBeenCalled();
  });
});
