import {Node} from "./node.model";
import {Port} from "./port.model";
import {TrainrunSection} from "./trainrunsection.model";
import {Transition} from "./transition.model";

describe("Node transition lookup", () => {
  const section = (id: number) => ({getId: () => id}) as TrainrunSection;
  const port = (id: number, trainrunSection: TrainrunSection) =>
    ({getId: () => id, getTrainrunSection: () => trainrunSection}) as Port;
  const transition = (a: number, b: number) =>
    ({getPortId1: () => a, getPortId2: () => b}) as Transition;

  it("preserves direction precedence and finds the port once per lookup", () => {
    const node = new Node();
    const current = section(1);
    const forward = section(2);
    const backward = section(3);
    const first = transition(3, 1);
    const second = transition(1, 2);
    spyOn(node, "getTransitions").and.returnValue([first, second]);
    const lookup = spyOn(node, "getPortOfTrainrunSection").and.returnValue(port(1, current));
    spyOn(node, "getPort").and.callFake((id) => (id === 2 ? port(2, forward) : port(3, backward)));

    expect(node.getTransition(1)).toBe(first);
    expect(lookup).toHaveBeenCalledTimes(1);
    lookup.calls.reset();
    expect(node.getNextTrainrunSection(current)).toBe(forward);
    expect(lookup).toHaveBeenCalledTimes(1);
    lookup.calls.reset();
    expect(node.getPreviousTrainrunSection(current)).toBe(backward);
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it("returns undefined when the section has no port or transition", () => {
    const node = new Node();
    const current = section(1);
    spyOn(node, "getTransitions").and.returnValue([transition(2, 3)]);
    const lookup = spyOn(node, "getPortOfTrainrunSection").and.returnValue(undefined);
    expect(node.getTransition(1)).toBeUndefined();
    expect(node.getNextTrainrunSection(current)).toBeUndefined();
    expect(node.getPreviousTrainrunSection(current)).toBeUndefined();
    lookup.and.returnValue(port(1, current));
    expect(node.getTransition(1)).toBeUndefined();
    expect(node.getNextTrainrunSection(current)).toBeUndefined();
    expect(node.getPreviousTrainrunSection(current)).toBeUndefined();
  });
});
