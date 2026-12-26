import {DataService} from "../data/data.service";
import {NodeService} from "../data/node.service";
import {ResourceService} from "../data/resource.service";
import {TrainrunService} from "../data/trainrun.service";
import {TrainrunSectionService} from "../data/trainrunsection.service";
import {BaseDataService} from "../data/basedata.service";
import {NoteService} from "../data/note.service";
import {Node} from "../../models/node.model";
import {TrainrunSection} from "../../models/trainrunsection.model";
import {LogService} from "../../logger/log.service";
import {LogPublishersService} from "../../logger/log.publishers.service";
import {LabelGroupService} from "../data/labelgroup.service";
import {LabelService} from "./label.service";
import {NetzgrafikUnitTesting} from "../../../integration-testing/netzgrafik.unit.testing";
import {FilterService} from "../ui/filter.service";
import {NetzgrafikColoringService} from "../data/netzgrafikColoring.service";

describe("TrainrunSectionService", () => {
  let dataService: DataService;
  let nodeService: NodeService;
  let resourceService: ResourceService;
  let trainrunService: TrainrunService;
  let trainrunSectionService: TrainrunSectionService;
  let baseDataService: BaseDataService;
  let noteService: NoteService;
  let nodes: Node[] = null;
  let trainrunSections: TrainrunSection[] = null;
  let logService: LogService = null;
  let logPublishersService: LogPublishersService = null;
  let labelGroupService: LabelGroupService = null;
  let labelService: LabelService = null;
  let filterService: FilterService = null;
  let netzgrafikColoringService: NetzgrafikColoringService = null;

  beforeEach(() => {
    baseDataService = new BaseDataService();
    resourceService = new ResourceService();
    logPublishersService = new LogPublishersService();
    logService = new LogService(logPublishersService);
    labelGroupService = new LabelGroupService();
    labelService = new LabelService(labelGroupService);
    filterService = new FilterService(labelService, labelGroupService);
    trainrunService = new TrainrunService(logService, labelService, filterService);
    trainrunSectionService = new TrainrunSectionService(trainrunService, filterService);
    nodeService = new NodeService(
      resourceService,
      trainrunService,
      trainrunSectionService,
      labelService,
      filterService,
    );
    noteService = new NoteService(labelService, filterService);
    netzgrafikColoringService = new NetzgrafikColoringService();
    dataService = new DataService(
      resourceService,
      nodeService,
      trainrunSectionService,
      trainrunService,
      baseDataService,
      noteService,
      labelService,
      labelGroupService,
      filterService,
      netzgrafikColoringService,
    );

    nodeService.nodes.subscribe((updatesNodes) => (nodes = updatesNodes));
    trainrunSectionService.trainrunSections.subscribe(
      (updatesTrainrunSections) => (trainrunSections = updatesTrainrunSections),
    );
  });

  it("Test load data", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(nodes.length).toBe(5);
    expect(trainrunSections.length).toBe(8);
  });

  it("TrainrunSectionService.setTrainrunSectionAsSelected", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSectionService.getSelectedTrainrunSection()).toBe(null);
    trainrunSectionService.setTrainrunSectionAsSelected(0);
    expect(trainrunSectionService.getSelectedTrainrunSection().getId()).toBe(0);
  });

  it("TrainrunSectionService.boundMinutesToOneHour", () => {
    expect(TrainrunSectionService.boundMinutesToOneHour(0)).toBe(0);
    expect(TrainrunSectionService.boundMinutesToOneHour(120)).toBe(0);
    expect(TrainrunSectionService.boundMinutesToOneHour(130)).toBe(10);
    expect(TrainrunSectionService.boundMinutesToOneHour(undefined)).toBe(undefined);
    expect(TrainrunSectionService.boundMinutesToOneHour(-30)).toBe(30);
    expect(TrainrunSectionService.boundMinutesToOneHour(-330)).toBe(30);
  });

  it("TrainrunSectionService.propagateTimesForNewTrainrunSection", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    const ts = trainrunSectionService.getTrainrunSectionFromId(1);
    expect(ts.getTargetDepartureConsecutiveTime()).toBe(38);
    expect(ts.getTargetArrivalConsecutiveTime()).toBe(22);
    expect(ts.getSourceDepartureConsecutiveTime()).toBe(12);
    expect(ts.getSourceArrivalConsecutiveTime()).toBe(48);
    // should not have any impact
    trainrunSectionService.propagateTimesForNewTrainrunSection(ts);
    expect(ts.getTargetDepartureConsecutiveTime()).toBe(38);
    expect(ts.getTargetArrivalConsecutiveTime()).toBe(22);
    expect(ts.getSourceDepartureConsecutiveTime()).toBe(12);
    expect(ts.getSourceArrivalConsecutiveTime()).toBe(48);
  });

  it("TrainrunSectionService.checkMissingTransitionsAfterDeletion", () => {
    // tests: https://github.com/OpenRailAssociation/netzgrafik-editor-frontend/issues/369
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    trainrunSectionService.deleteAllVisibleTrainrunSections();
    nodeService.deleteAllVisibleNodes();
    noteService.deleteAllVisibleNotes();

    const nodeA = nodeService.addNodeWithPosition(0, 0, "A");
    const nodeB = nodeService.addNodeWithPosition(0, 1, "B");
    const nodeC = nodeService.addNodeWithPosition(0, 2, "C");
    const nodeD = nodeService.addNodeWithPosition(0, 3, "D");
    const nodeE = nodeService.addNodeWithPosition(0, 4, "E");
    const tsAB = trainrunSectionService.createTrainrunSection(nodeA.getId(), nodeB.getId());
    trainrunSectionService.createTrainrunSection(nodeB.getId(), nodeC.getId());
    trainrunSectionService.createTrainrunSection(nodeC.getId(), nodeD.getId());
    trainrunSectionService.createTrainrunSection(nodeD.getId(), nodeE.getId());
    const tsEA = trainrunSectionService.createTrainrunSection(nodeE.getId(), nodeA.getId());

    expect(nodeA.getTransitions().length).toBe(0);
    expect(nodeB.getTransitions().length).toBe(1);
    expect(nodeC.getTransitions().length).toBe(1);
    expect(nodeD.getTransitions().length).toBe(1);
    expect(nodeE.getTransitions().length).toBe(1);

    const transA_AB1 = nodeA.getTransition(tsAB.getId());
    const transA_EA1 = nodeA.getTransition(tsEA.getId());
    expect(transA_AB1).toBe(undefined);
    expect(transA_EA1).toBe(undefined);

    trainrunSectionService.deleteTrainrunSection(
      trainrunSectionService.getTrainrunSections()[1].getId(),
      true,
      true,
    );

    expect(nodeA.getTransitions().length).toBe(1);
    expect(nodeB.getTransitions().length).toBe(0);
    expect(nodeC.getTransitions().length).toBe(0);
    expect(nodeD.getTransitions().length).toBe(1);
    expect(nodeE.getTransitions().length).toBe(1);
    const transA_AB2 = nodeA.getTransition(tsAB.getId());
    const transA_EA2 = nodeA.getTransition(tsEA.getId());
    expect(transA_AB2.getId()).toBe(transA_EA2.getId());
  });

  it("Research #885 exact feature branch native deletion snapshots", () => {
    const fixtures: {name: string; edges: [string, string][]}[] = [
      {
        name: "chain",
        edges: [
          ["A", "B"],
          ["B", "C"],
          ["C", "D"],
        ],
      },
      {
        name: "ring",
        edges: [
          ["A", "B"],
          ["B", "C"],
          ["C", "D"],
          ["D", "A"],
        ],
      },
      {
        name: "two-rings",
        edges: [
          ["A", "B"],
          ["B", "C"],
          ["C", "A"],
          ["A", "D"],
          ["D", "E"],
          ["E", "A"],
        ],
      },
      {
        name: "star",
        edges: [
          ["A", "B"],
          ["A", "C"],
          ["A", "D"],
          ["A", "E"],
          ["A", "F"],
        ],
      },
      {
        name: "disconnected",
        edges: [
          ["A", "B"],
          ["B", "C"],
          ["D", "E"],
          ["E", "F"],
        ],
      },
      {
        name: "ring-and-chain",
        edges: [
          ["A", "B"],
          ["B", "C"],
          ["C", "A"],
          ["D", "E"],
          ["E", "F"],
        ],
      },
    ];
    fixtures.forEach(({name, edges}) => {
      edges.forEach((_, removed) => {
        dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
        trainrunSectionService.deleteAllVisibleTrainrunSections();
        nodeService.deleteAllVisibleNodes();
        noteService.deleteAllVisibleNotes();
        const stations = new Map<string, Node>();
        for (const label of new Set(edges.flat())) {
          const i = stations.size;
          stations.set(label, nodeService.addNodeWithPosition(i * 20, i * 10, label));
        }
        const sections = edges.map(([from, to]) =>
          trainrunSectionService.createTrainrunSection(
            stations.get(from).getId(),
            stations.get(to).getId(),
          ),
        );
        const trainrun = sections[0].getTrainrun();
        expect(sections.every((ts) => ts.getTrainrunId() === trainrun.getId())).toBeTrue();
        // Use #654's actual editor deletion entry point, which enables the global repair.
        trainrunSectionService.deleteTrainrunSection(sections[removed].getId(), true, true);
        const sectionIndex = new Map(sections.map((s, i) => [s.getId(), i]));
        const transitions = [...stations].map(([label, node]) => ({
          label,
          pairs: node
            .getTransitions()
            .map((t) => {
              const pair = [t.getPortId1(), t.getPortId2()]
                .map((id) => sectionIndex.get(node.getPort(id).getTrainrunSectionId()))
                .sort((a, b) => a - b);
              expect(pair.every((i) => i !== undefined && i !== removed)).toBeTrue();
              return pair.join("-");
            })
            .sort(),
        }));
        expect(
          trainrunSectionService.getAllTrainrunSectionsForTrainrun(trainrun.getId()).length,
        ).toBe(edges.length - 1);
        console.log(
          "RESEARCH_885_NATIVE_SNAPSHOT",
          JSON.stringify({fixture: name, removed, transitions: JSON.stringify(transitions)}),
        );
      });
    });
  });

  describe("Research #885 operation order and repair cost", () => {
    function makeRoute(edges: [string, string][]) {
      dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
      trainrunSectionService.deleteAllVisibleTrainrunSections();
      nodeService.deleteAllVisibleNodes();
      noteService.deleteAllVisibleNotes();
      const stations = new Map<string, Node>();
      for (const label of new Set(edges.flat())) {
        const i = stations.size;
        stations.set(label, nodeService.addNodeWithPosition(i * 20, i * 10, label));
      }
      const sections = edges.map(([from, to]) =>
        trainrunSectionService.createTrainrunSection(
          stations.get(from).getId(),
          stations.get(to).getId(),
        ),
      );
      expect(sections.every((s) => s.getTrainrunId() === sections[0].getTrainrunId())).toBeTrue();
      return {stations, sections, trainrun: sections[0].getTrainrun()};
    }

    function recordEvents(action: () => void) {
      const events: string[] = [];
      const subscriptions = [
        nodeService.nodes.subscribe((v) => events.push("nodes:" + v.length)),
        nodeService.transitions.subscribe((v) => events.push("transitions:" + v.length)),
        nodeService.connections.subscribe((v) => events.push("connections:" + v.length)),
        trainrunSectionService.trainrunSections.subscribe((v) =>
          events.push("sections:" + v.length),
        ),
        trainrunService.trainruns.subscribe((v) => events.push("trainruns:" + v.length)),
        nodeService.operation.subscribe((v) =>
          events.push("nodeOp:" + v.objectType + ":" + v.type),
        ),
        trainrunSectionService.operation.subscribe((v) =>
          events.push("sectionOp:" + v.objectType + ":" + v.type),
        ),
        trainrunService.operation.subscribe((v) =>
          events.push("trainrunOp:" + v.objectType + ":" + v.type),
        ),
      ];
      events.length = 0;
      try {
        action();
      } finally {
        subscriptions.forEach((s) => s.unsubscribe());
      }
      return events;
    }

    it("records observable and operation order on native deletes, split and combine", () => {
      const cases: [string, string][][] = [
        [
          ["A", "B"],
          ["B", "C"],
          ["C", "D"],
        ],
        [
          ["A", "B"],
          ["B", "C"],
          ["C", "A"],
          ["A", "D"],
          ["D", "E"],
          ["E", "A"],
        ],
        [
          ["A", "B"],
          ["B", "C"],
          ["D", "E"],
          ["E", "F"],
        ],
      ];
      cases.forEach((edges, fixture) => {
        edges.forEach((_, removed) => {
          const {sections} = makeRoute(edges);
          const events = recordEvents(() =>
            trainrunSectionService.deleteTrainrunSection(sections[removed].getId(), true, true),
          );
          expect(events.length).toBeGreaterThan(0);
          console.log("RESEARCH_885_EVENTS", JSON.stringify({fixture, removed, events}));
        });
      });
      dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
      const node = nodeService.getNodeFromId(1);
      const split = recordEvents(() =>
        trainrunService.splitTrainrunIntoTwoParts(node.getTransition(0)),
      );
      const combine = recordEvents(() =>
        trainrunService.combineTwoTrainruns(
          node,
          node.getPortOfTrainrunSection(0),
          node.getPortOfTrainrunSection(1),
        ),
      );
      expect(split.length).toBeGreaterThan(0);
      expect(combine.length).toBeGreaterThan(0);
      console.log(
        "RESEARCH_885_EVENTS",
        JSON.stringify({fixture: "split-combine", removed: 0, events: [split, combine]}),
      );
    });

    it("benchmarks whole-trainrun repair on existing native routes", () => {
      for (const size of [8, 32]) {
        const edges: [string, string][] = Array.from({length: size}, (_, i) => [
          "S" + i,
          "S" + (i + 1),
        ]);
        const {stations, sections, trainrun} = makeRoute(edges);
        const middle = stations.get("S" + Math.floor(size / 2));
        const first = sections[Math.floor(size / 2) - 1];
        for (const mode of ["intact", "one-missing"]) {
          const repair = () => {
            if (mode === "one-missing") {
              middle.removeTransitionFromId(middle.getTransition(first.getId()));
            }
            trainrunSectionService.checkMissingTransitionsAfterDeletion(trainrun);
          };
          for (let i = 0; i < 2000; i++) repair();
          const samples: number[] = [];
          for (let j = 0; j < 7; j++) {
            const start = performance.now();
            for (let i = 0; i < 20000; i++) repair();
            samples.push(performance.now() - start);
          }
          expect(middle.getTransition(first.getId())).toBeDefined();
          console.log(
            "RESEARCH_885_BENCH",
            JSON.stringify({size, mode, iterations: 20000, samples}),
          );
        }
      }
    });
  });

  describe("setTimeStructureToTrainrunSections", () => {
    const testCases = [
      {
        name: "single section, source on the left",
        id: 1,
        timeStructure: {
          leftDepartureTime: 45,
          rightArrivalTime: 55,
          rightDepartureTime: 30,
          leftArrivalTime: 45,
          travelTime: 10,
          bottomTravelTime: 15,
          stopTime: 0,
          bottomStopTime: 0,
        },
        expectedTrainrunSectionTimes: [
          {
            id: 1,
            sourceDeparture: 45,
            targetArrival: 55,
            targetDeparture: 30,
            sourceArrival: 45,
            travelTime: 10,
            backwardTravelTime: 15,
          },
        ],
      },
      {
        name: "single section, source on the right",
        id: 7,
        timeStructure: {
          leftDepartureTime: 45,
          rightArrivalTime: 55,
          rightDepartureTime: 30,
          leftArrivalTime: 45,
          travelTime: 10,
          bottomTravelTime: 15,
          stopTime: 0,
          bottomStopTime: 0,
        },
        expectedTrainrunSectionTimes: [
          {
            id: 7,
            sourceDeparture: 30,
            targetArrival: 45,
            targetDeparture: 45,
            sourceArrival: 55,
            travelTime: 15,
            backwardTravelTime: 10,
          },
        ],
      },
      {
        name: "multiple sections, source on the left",
        id: 4,
        timeStructure: {
          leftDepartureTime: 45,
          rightArrivalTime: 55,
          rightDepartureTime: 30,
          leftArrivalTime: 45,
          travelTime: 10,
          bottomTravelTime: 15,
          stopTime: 0,
          bottomStopTime: 0,
        },
        expectedTrainrunSectionTimes: [
          {
            id: 3,
            sourceDeparture: 45,
            targetArrival: 53,
            targetDeparture: 33,
            sourceArrival: 45,
            travelTime: 8,
            backwardTravelTime: 12,
          },
          {
            id: 4,
            sourceDeparture: 53,
            targetArrival: 55,
            targetDeparture: 30,
            sourceArrival: 33,
            travelTime: 2,
            backwardTravelTime: 3,
          },
        ],
      },
    ];

    for (const {name, id, timeStructure, expectedTrainrunSectionTimes} of testCases) {
      it(`${name} (section ${id})`, () => {
        dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());

        const ts = trainrunSectionService.getTrainrunSectionFromId(id);
        trainrunSectionService.setTimeStructureToTrainrunSections(timeStructure, ts);

        for (const {id, ...expectedTimes} of expectedTrainrunSectionTimes) {
          const ts = trainrunSectionService.getTrainrunSectionFromId(id);
          expect({
            sourceDeparture: ts.getSourceDeparture(),
            targetDeparture: ts.getTargetDeparture(),
            sourceArrival: ts.getSourceArrival(),
            targetArrival: ts.getTargetArrival(),
            travelTime: ts.getTravelTime(),
            backwardTravelTime: ts.getBackwardTravelTime(),
          })
            .withContext(`trainrun section ${id}`)
            .toEqual(expectedTimes);
        }
      });
    }
  });
});
