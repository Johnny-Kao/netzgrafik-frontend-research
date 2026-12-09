import {Node} from "../app/models/node.model";
import {Port} from "../app/models/port.model";
import {Transition} from "../app/models/transition.model";
import {TrainrunSection} from "../app/models/trainrunsection.model";
import {TrainrunIterator} from "../app/services/util/trainrun.iterator";
import {LogService} from "../app/logger/log.service";
import {EditorToolsViewComponent} from "../app/view/editor-tools-view-component/editor-tools-view.component";
import demo from "../app/sample-netzgrafik/netzgrafik_demo_standalone_github.json";

function measure(name: string, action: () => number, repetitions: number) {
  let checksum = 0;
  for (let i = 0; i < 3; i++) action();
  const samples: number[] = [];
  for (let i = 0; i < 9; i++) {
    const start = performance.now();
    for (let j = 0; j < repetitions; j++) checksum += action();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  console.log(
    "PERF_RESEARCH " +
      JSON.stringify({
        name,
        repetitions,
        medianMs: samples[4],
        minMs: samples[0],
        maxMs: samples[8],
        checksum,
      }),
  );
  expect(Number.isFinite(checksum)).toBeTrue();
}

function station(size: number) {
  const node = new Node();
  const sections = Array.from({length: size}, (_, i) => ({getId: () => i + 1}) as TrainrunSection);
  const ports = sections.map((section) => {
    const port = new Port();
    port.setTrainrunSection(section);
    return port;
  });
  const transitions: Transition[] = [];
  for (let i = 0; i < size; i += 2) {
    const transition = new Transition(node);
    transition.setPort1Id(ports[i].getId());
    transition.setPort2Id(ports[i + 1].getId());
    transitions.push(transition);
  }
  Object.assign(node, {ports, transitions});
  return () => {
    let sum = 0;
    for (const section of sections) {
      sum += node.getTransition(section.getId()) ? 1 : 0;
      sum += node.getNextTrainrunSection(section)?.getId() ?? 0;
      sum += node.getPreviousTrainrunSection(section)?.getId() ?? 0;
    }
    return sum;
  };
}

function chain(length: number) {
  const sections = Array.from({length}, (_, i) => ({getId: () => i + 1}) as TrainrunSection);
  const nodes: Node[] = Array.from(
    {length: length + 1},
    (_, i) =>
      ({
        getId: () => i + 1,
        getOppositeNode: () => nodes[i + 1],
        getNextTrainrunSection: () => sections[i],
      }) as unknown as Node,
  );
  const log = {
    error: () => {
      throw new Error("Unexpected loop");
    },
  } as unknown as LogService;
  return () => {
    let sum = 0;
    for (const pair of new TrainrunIterator(log, nodes[0], sections[0])) {
      sum += pair.trainrunSection.getId();
    }
    return sum;
  };
}

describe("Performance research microbenchmarks", () => {
  it("measures actual Node methods at sparse and dense stations", () => {
    for (const size of [10, 50, 230]) measure("station-" + size, station(size), 30);
  });

  it("measures actual TrainrunIterator with short and long chains", () => {
    for (const length of [5, 20, 250, 1000]) {
      measure("chain-" + length, chain(length), length <= 20 ? 20000 : 100);
    }
  });

  it("measures JSON serialization only on the bundled demo DTO", () => {
    const payload = structuredClone(demo);
    measure(
      "serialize-twice",
      () => JSON.stringify(payload).length + JSON.stringify(payload).length,
      20,
    );
    measure("serialize-once", () => 2 * JSON.stringify(payload).length, 20);
  });

  it("profiles native export style inlining on a synthetic graphical timetable", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "main-streckengrafik-container";
    svg.setAttribute("width", "1200");
    svg.setAttribute("height", "800");
    for (let i = 0; i < 500; i++) {
      const group = document.createElementNS(svg.namespaceURI, "g");
      const line = document.createElementNS(svg.namespaceURI, "line");
      line.setAttribute("stroke", i % 2 === 0 ? "red" : "blue");
      const text = document.createElementNS(svg.namespaceURI, "text");
      text.textContent = String(i);
      group.append(line, text);
      svg.append(group);
    }
    document.body.append(svg);
    const component = Object.create(EditorToolsViewComponent.prototype) as {
      getStreckengrafikEditingContainerToExport: () => object;
      prepareStyleForExport: (container: object) => SVGSVGElement;
    };
    Object.assign(component, {
      uiInteractionService: {getActiveTheme: () => ({backgroundColor: "white"})},
    });
    try {
      const container = component.getStreckengrafikEditingContainerToExport();
      measure(
        "export-clone-only-1500",
        () => (svg.cloneNode(true) as Element).childElementCount,
        5,
      );
      measure(
        "export-inline-1500",
        () => {
          const clone = component.prepareStyleForExport(container);
          return clone.querySelectorAll("[style]").length;
        },
        5,
      );
    } finally {
      svg.remove();
    }
  });
});
