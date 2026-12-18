import {DataService} from "../../services/data/data.service";
import {BaseDataService} from "../../services/data/basedata.service";
import {NetzgrafikUnitTesting} from "../../../integration-testing/netzgrafik.unit.testing";
import {NodeService} from "../../services/data/node.service";
import {ResourceService} from "../../services/data/resource.service";
import {TrainrunService} from "../../services/data/trainrun.service";
import {TrainrunSectionService} from "../../services/data/trainrunsection.service";
import {NoteService} from "../../services/data/note.service";
import {Node} from "../../models/node.model";
import {TrainrunSection} from "../../models/trainrunsection.model";
import {LogService} from "../../logger/log.service";
import {LogPublishersService} from "../../logger/log.publishers.service";
import {LabelGroupService} from "../../services/data/labelgroup.service";
import {LabelService} from "../../services/data/label.service";
import {FilterService} from "../../services/ui/filter.service";
import {NetzgrafikColoringService} from "../../services/data/netzgrafikColoring.service";
import {Sg6TrackService} from "./sg-6-track.service";
import {Sg5FilterService} from "./sg-5-filter.service";
import {Sg4ToggleTrackOccupierService} from "./sg-4-toggle-track-occupier.service";
import {Sg3TrainrunsService} from "./sg-3-trainruns.service";
import {UiInteractionService} from "../../services/ui/ui.interaction.service";
import {LoadPerlenketteService} from "../../perlenkette/service/load-perlenkette.service";
import {Sg2TrainrunPathService} from "./sg-2-trainrun-path.service";
import {Sg1LoadTrainrunItemService} from "./sg-1-load-trainrun-item.service";
import {SgStopService} from "./sg-stop-.service";
import {EditorMode} from "../../view/editor-menu/editor-mode";
import {SgSelectedTrainrun} from "../model/streckengrafik-model/sg-selected-trainrun";
import {SgTrainrun} from "../model/streckengrafik-model/sg-trainrun";
import {SgTrainrunItem} from "../model/streckengrafik-model/sg-trainrun-item";
import {SgPathNode} from "../model/streckengrafik-model/sg-path-node";
import {PathSection} from "../model/pathSection";
import {TrackData} from "../model/trackData";
import {PathNode} from "../model/pathNode";
import {IsTrainrunSelectedService} from "../../services/data/is-trainrun-section.service";

import {GeneralViewFunctions} from "../../view/util/generalViewFunctions";
import {TrainrunBranchType} from "../model/enum/trainrun-branch-type-type";
import {Direction, NetzgrafikDto} from "../../data-structures/business.data.structures";
import {TrainrunItem} from "../model/trainrunItem";
import {PathItem} from "../model/pathItem";

describe("StreckengrafikServicesTests", () => {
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

  let sg5FilterService: Sg5FilterService;
  let sg6TrackService: Sg6TrackService;
  let sg4ToggleTrackOccupierService: Sg4ToggleTrackOccupierService;
  let sg3TrainrunsService: Sg3TrainrunsService;
  let uiInteractionService: UiInteractionService;
  let loadPerlenketteService: LoadPerlenketteService;
  let sg2TrainrunPathService: Sg2TrainrunPathService;
  let sg1LoadTrainrunItemService: Sg1LoadTrainrunItemService;
  let isTrainrunSelectedService: IsTrainrunSelectedService;
  let sgStopService: SgStopService;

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

    nodeService.nodes.subscribe((updatesNodes) => (nodes = updatesNodes));
    trainrunSectionService.trainrunSections.subscribe(
      (updatesTrainrunSections) => (trainrunSections = updatesTrainrunSections),
    );

    loadPerlenketteService = new LoadPerlenketteService(
      trainrunService,
      trainrunSectionService,
      nodeService,
      filterService,
    );

    uiInteractionService = new UiInteractionService(
      filterService,
      nodeService,
      noteService,
      baseDataService,
      trainrunSectionService,
      trainrunService,
      netzgrafikColoringService,
      loadPerlenketteService,
      dataService,
    );

    isTrainrunSelectedService = new IsTrainrunSelectedService(trainrunService);
    sg1LoadTrainrunItemService = new Sg1LoadTrainrunItemService(
      nodeService,
      trainrunService,
      trainrunSectionService,
      filterService,
      isTrainrunSelectedService,
      uiInteractionService,
    );
    sgStopService = new SgStopService();
    sg2TrainrunPathService = new Sg2TrainrunPathService(sg1LoadTrainrunItemService, sgStopService);
    sg3TrainrunsService = new Sg3TrainrunsService(
      sg2TrainrunPathService,
      sg1LoadTrainrunItemService,
    );
    sg4ToggleTrackOccupierService = new Sg4ToggleTrackOccupierService(
      sg3TrainrunsService,
      uiInteractionService,
    );

    sg5FilterService = new Sg5FilterService(sg4ToggleTrackOccupierService);
    sg6TrackService = new Sg6TrackService(
      sg5FilterService,
      dataService,
      nodeService,
      trainrunSectionService,
      trainrunService,
    );
  });

  it("Load test", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(nodes.length).toBe(5);
    expect(trainrunSections.length).toBe(8);

    nodes.forEach((n: Node) => expect(filterService.checkFilterNode(n)).toBe(true));
    trainrunSections.forEach((ts: TrainrunSection) =>
      expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true),
    );
  });

  it("Sg6TrackService Test (Trainrun ID: 1)", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(1);
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    sg6TrackService.getSgSelectedTrainrun().subscribe((sgSelectedTrainrun: SgSelectedTrainrun) => {
      expect(sgSelectedTrainrun.trainrunId).toBe(1);
      expect(sgSelectedTrainrun.frequency).toBe(30);
      expect(sgSelectedTrainrun.frequencyOffset).toBe(0);
      expect(sgSelectedTrainrun.startTime).toBe(15);
      expect(sgSelectedTrainrun.endTime).toBe(35);
      expect(sgSelectedTrainrun.title).toBe("1");
      expect(sgSelectedTrainrun.categoryShortName).toBe("S");
      expect(sgSelectedTrainrun.colorRef).toBe("S");
      expect(sgSelectedTrainrun.paths.length).toBe(3);
      expect(sgSelectedTrainrun.trainruns.length).toBe(5);
      expect(sgSelectedTrainrun.counter).toBe(1);
    });
  });

  it("Sg6TrackService Node Track alignment test (Trainrun ID: 2)", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(2);
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    sg6TrackService.getSgSelectedTrainrun().subscribe((sgSelectedTrainrun: SgSelectedTrainrun) => {
      expect(sgSelectedTrainrun.trainrunId).toBe(2);
      expect(sgSelectedTrainrun.frequency).toBe(20);
      expect(sgSelectedTrainrun.frequencyOffset).toBe(0);
      expect(sgSelectedTrainrun.startTime).toBe(0);
      expect(sgSelectedTrainrun.endTime).toBe(101);
      expect(sgSelectedTrainrun.title).toBe("1234");
      expect(sgSelectedTrainrun.categoryShortName).toBe("S");
      expect(sgSelectedTrainrun.colorRef).toBe("S");
      expect(sgSelectedTrainrun.paths.length).toBe(7);
      expect(sgSelectedTrainrun.trainruns.length).toBe(5);
      expect(sgSelectedTrainrun.counter).toBe(1);
    });
  });

  it("Sg6TrackService General Track alignment test (Trainrun ID: 2)", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(2);
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    sg6TrackService.getSgSelectedTrainrun().subscribe((sgSelectedTrainrun: SgSelectedTrainrun) => {
      expect(sgSelectedTrainrun.trainrunId).toBe(2);
      const pathBP: string[] = ["BN", "", "OL", "", "ZUE", "", "SG"];
      const pathTrack: number[] = [4, undefined, 4, undefined, 6, undefined, 1];
      // The pathArrDepTimes holds the departure/arrival times for each item (node, section). The
      // first entry is the "start node" - which hold the trainrun turnarround time then the first second
      // follows with departure and arrival times, .... node, section .... and the last entry is the destination
      // node where the trainrun end and the train uses the "track" until turnaround departure time is reached
      //
      const pathArrDepTimes: number[][] = [
        [0 - sgSelectedTrainrun.frequency, 0],
        [0, 39],
        [39, 39],
        [39, 49],
        [49, 50],
        [50, 101],
        [
          101,
          sgSelectedTrainrun.frequency -
            (101 % sgSelectedTrainrun.frequency) +
            Math.floor(101 / sgSelectedTrainrun.frequency) * sgSelectedTrainrun.frequency,
        ],
      ];
      for (let idx: number = 0; idx < sgSelectedTrainrun.paths.length; idx++) {
        expect(sgSelectedTrainrun.paths[idx].index).toBe(idx);
        expect(sgSelectedTrainrun.paths[idx].isNode()).toBe(idx % 2 === 0);
        expect(sgSelectedTrainrun.paths[idx].isSection()).toBe(idx % 2 === 1);
        if (idx % 2 === 0) {
          const node = sgSelectedTrainrun.paths[idx].getPathNode();
          expect(node.nodeShortName).toBe(pathBP[idx]);
          expect(node.getPathSection()).toBe(undefined);
          expect(node.xPath()).toBe(0);
          expect(node.xPathFix()).toBe(true);
          expect(node.zoomedXPath()).toBe(0);
          expect(node.nodeWidth()).toBe(node.width + node.width * node.trackData.track);
          expect(node.trackData.track).toBe(pathTrack[idx]);

          const depTime = node.departureTime;
          const arrTime = node.arrivalTime;
          expect(depTime).toBe(pathArrDepTimes[idx][0]);
          expect(arrTime).toBe(pathArrDepTimes[idx][1]);
        } else {
          const section = sgSelectedTrainrun.paths[idx].getPathSection();
          expect(section.getPathNode()).toBe(undefined);
          const depBPName = section.departureNodeShortName;
          const arrBPName = section.arrivalNodeShortName;
          expect(depBPName).toBe(pathBP[idx - 1]);
          expect(arrBPName).toBe(pathBP[idx + 1]);
          const depTime = section.departureTime;
          const arrTime = section.arrivalTime;
          expect(depTime).toBe(pathArrDepTimes[idx][1]);
          expect(arrTime).toBe(pathArrDepTimes[idx][0]);
        }
      }
      expect(sgSelectedTrainrun.paths.length).toBe(7);
    });
  });

  it("Sg6TrackService Node Track alignment test (Trainrun ID: 2) - 001", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(2);
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    sg6TrackService.getSgSelectedTrainrun().subscribe((sgSelectedTrainrun: SgSelectedTrainrun) => {
      expect(sgSelectedTrainrun.trainrunId).toBe(2);

      const nodeIdx = 4;
      expect(sgSelectedTrainrun.paths[nodeIdx].index).toBe(nodeIdx);
      expect(sgSelectedTrainrun.paths[nodeIdx].isNode()).toBe(nodeIdx % 2 === 0);
      expect(sgSelectedTrainrun.paths[nodeIdx].isSection()).toBe(nodeIdx % 2 === 1);
      const node = sgSelectedTrainrun.paths[nodeIdx].getPathNode();
      for (let idx = 0; idx < node.trainrunNodes.length; idx++) {
        expect(node.trainrunNodes[idx].index).toBe(nodeIdx);
        expect(node.trainrunNodes[idx].nodeId).toBe(node.nodeId);
        expect(node.trainrunNodes[idx].nodeShortName).toBe(node.nodeShortName);
      }
      expect(node.trainrunNodes[0].backward).toBe(false);
      expect(node.trainrunNodes[0].minimumHeadwayTime).toBe(2);
      expect(node.trainrunNodes[0].isTurnaround).toBe(true);
      expect(node.trainrunNodes[0].isEndNode()).toBe(true);
      expect(node.trainrunNodes[0].arrivalTime).toBe(22);
      expect(node.trainrunNodes[0].departureTime).toBe(38);
      expect(node.trainrunNodes[0].unusedForTurnaround).toBe(true);

      expect(node.trainrunNodes[1].backward).toBe(true);
      expect(node.trainrunNodes[1].minimumHeadwayTime).toBe(2);
      expect(node.trainrunNodes[1].isTurnaround).toBe(true);
      expect(node.trainrunNodes[1].isEndNode()).toBe(true);
      expect(node.trainrunNodes[1].arrivalTime).toBe(22);
      expect(node.trainrunNodes[1].departureTime).toBe(38);
      expect(node.trainrunNodes[1].unusedForTurnaround).toBe(false);
    });
  });

  it("Sg6TrackService Node Track alignment test (Trainrun ID: 2) - 002", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(2);
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    sg6TrackService.getSgSelectedTrainrun().subscribe((sgSelectedTrainrun: SgSelectedTrainrun) => {
      expect(sgSelectedTrainrun.trainrunId).toBe(2);

      const nodeIdx = 4;
      expect(sgSelectedTrainrun.paths[nodeIdx].index).toBe(nodeIdx);
      expect(sgSelectedTrainrun.paths[nodeIdx].isNode()).toBe(nodeIdx % 2 === 0);
      expect(sgSelectedTrainrun.paths[nodeIdx].isSection()).toBe(nodeIdx % 2 === 1);
      const node = sgSelectedTrainrun.paths[nodeIdx].getPathNode();
      for (let idx = 0; idx < node.trainrunNodes.length; idx++) {
        expect(node.trainrunNodes[idx].index).toBe(nodeIdx);
        expect(node.trainrunNodes[idx].nodeId).toBe(node.nodeId);
        expect(node.trainrunNodes[idx].nodeShortName).toBe(node.nodeShortName);
      }
      expect(node.trainrunNodes[8].backward).toBe(false);
      expect(node.trainrunNodes[8].minimumHeadwayTime).toBe(2);
      expect(node.trainrunNodes[8].isTurnaround).toBe(true);
      expect(node.trainrunNodes[8].isEndNode()).toBe(true);
      expect(node.trainrunNodes[8].arrivalTime).toBe(10);
      expect(node.trainrunNodes[8].departureTime).toBe(50);
      expect(node.trainrunNodes[8].unusedForTurnaround).toBe(true);

      expect(node.trainrunNodes[9].backward).toBe(true);
      expect(node.trainrunNodes[9].minimumHeadwayTime).toBe(2);
      expect(node.trainrunNodes[9].isTurnaround).toBe(true);
      expect(node.trainrunNodes[9].isEndNode()).toBe(true);
      expect(node.trainrunNodes[9].arrivalTime).toBe(130);
      expect(node.trainrunNodes[9].departureTime).toBe(170);
      expect(node.trainrunNodes[9].unusedForTurnaround).toBe(false);
    });
  });

  it("Sg6TrackService Node Track alignment test (Trainrun ID: 2) - 003", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(2);
    trainrunService.getTrainrunFromId(4).setTrainrunCategory(dataService.getTrainrunCategory(5));
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    sg6TrackService.getSgSelectedTrainrun().subscribe((sgSelectedTrainrun: SgSelectedTrainrun) => {
      expect(sgSelectedTrainrun.trainrunId).toBe(2);

      const nodeIdx = 4;
      expect(sgSelectedTrainrun.paths[nodeIdx].index).toBe(nodeIdx);
      expect(sgSelectedTrainrun.paths[nodeIdx].isNode()).toBe(nodeIdx % 2 === 0);
      expect(sgSelectedTrainrun.paths[nodeIdx].isSection()).toBe(nodeIdx % 2 === 1);
      const node = sgSelectedTrainrun.paths[nodeIdx].getPathNode();
      for (let idx = 0; idx < 6; idx++) {
        expect(node.trainrunNodes[idx].minimumHeadwayTime).toBe(2);
      }
      expect(node.trainrunNodes[7].minimumHeadwayTime).toBe(2);
      expect(node.trainrunNodes[8].minimumHeadwayTime).toBe(3);
      expect(node.trainrunNodes[9].minimumHeadwayTime).toBe(3);
    });
  });

  it("streckengrafik - trainrunItem.ts (track segment check)", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(2);
    trainrunService.getTrainrunFromId(4).setTrainrunCategory(dataService.getTrainrunCategory(5));
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    sg4ToggleTrackOccupierService.expandAllPathNode();

    sg6TrackService.getSgSelectedTrainrun().subscribe((sgSelectedTrainrun: SgSelectedTrainrun) => {
      const ts: SgTrainrun = sgSelectedTrainrun.trainruns[0];
      const item0: SgTrainrunItem = ts.sgTrainrunItems[0];

      expect(item0.isNode()).toBe(true);
      expect(item0.isSection()).toBe(false);
      expect(item0.checkUnrollAllowed(120)).toBe(false);
      const node: SgPathNode = item0.getPathNode();

      const item1: SgTrainrunItem = ts.sgTrainrunItems[1];
      expect(item1.isNode()).toBe(false);
      expect(item1.isSection()).toBe(true);
      const section = item1.getTrainrunSection();

      const pathSection = item1.getPathSection();
      expect(pathSection.departureNodeShortName).toBe("BN");
      expect(pathSection.arrivalNodeShortName).toBe("OL");

      expect(section.getStartposition()).toBe(0);
      section.trackData.setTrackGrp(section.trackData.getTrackGrp());
      expect(section.trackData.getTrackGrp()).toBe(undefined);
      expect(section.trackData.track).toBe(4);
      expect(section.trainrunSectionId).toBe(0);
      expect(section.trackData.getNodeTracks()).toEqual([]);
      section.trackData.setNodeTracks([]);
      expect(section.trackData.getNodeTracks()).toEqual([]);
      expect(section.getTrainrunNode()).toBe(undefined);
      expect(section.getPathNode()).toBe(undefined);

      const trackSegments = section.trackData.sectionTrackSegments;
      expect(trackSegments.length).toBe(12);
      const trackSegDataTracks: number[] = [4, 4, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2];
      const trackSegDataMinTracks: number[] = [4, 3, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1];
      for (let idx = 0; idx < trackSegments.length; idx++) {
        expect(trackSegments[idx].nbrTracks).toBe(trackSegDataTracks[idx]);
        expect(trackSegments[idx].minNbrTracks).toBe(trackSegDataMinTracks[idx]);
      }
      expect(trackSegments[0].startPos).toBe(0);
      expect(trackSegments[1].startPos).toBe(trackSegments[0].endPos);
      expect(trackSegments[11].endPos).toBe(1);

      expect(node.trackOccupier).toBe(true);
    });
  });

  it("streckengrafik - sg-stop-service.ts", () => {
    expect(sgStopService.isGO(0)).toBe(true);
    expect(sgStopService.isGO(undefined)).toBe(false);
    expect(sgStopService.isGO(-1)).toBe(false);
  });

  it("streckengrafik - sg-4-toggle-track-occupier.service.ts", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(2);
    trainrunService.getTrainrunFromId(4).setTrainrunCategory(dataService.getTrainrunCategory(5));
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    sg4ToggleTrackOccupierService.expandAllPathNode();

    expect(sg4ToggleTrackOccupierService.allPathNodeClosed()).toBe(false);

    sg4ToggleTrackOccupierService.collapseAllPathNode();
    expect(sg4ToggleTrackOccupierService.allPathNodeClosed()).toBe(true);
  });

  it("streckengrafik - PathSection", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    const trainrunSection = trainrunSectionService.getTrainrunSectionFromId(1);
    const fromNode = trainrunSection.getSourceNode();
    const toNode = trainrunSection.getTargetNode();
    const pathSection = new PathSection(
      trainrunSection.getId(),
      fromNode.getDepartureConsecutiveTime(trainrunSection),
      toNode.getArrivalConsecutiveTime(trainrunSection),
      trainrunSection.getNumberOfStops(),
      new TrackData(1),
      false,
    );

    expect(pathSection.xPathFix()).toBe(false);
    expect(pathSection.travelTime()).toBe(1 / 60);
    expect(pathSection.equal(pathSection)).toBe(true);
    expect(pathSection.getPathNode()).toBe(undefined);
    const clonedPS = pathSection.clone();
    expect(pathSection.equal(clonedPS.getPathSection())).toBe(true);
    expect(clonedPS.getPathSection().getPathNode()).toBe(undefined);
    expect(JSON.stringify(clonedPS)).toBe(JSON.stringify(pathSection));
    expect(clonedPS.isSection()).toBe(true);
    expect(clonedPS.isFilter()).toBe(false);
    expect(clonedPS.isNode()).toBe(false);
    expect(clonedPS.travelTime()).toBe(1 / 60);
    expect(pathSection.equal(clonedPS.getPathSection())).toBe(true);
    clonedPS.getPathSection().isFilteredDepartureNode = true;
    expect(pathSection.equal(clonedPS.getPathSection())).toBe(false);
    expect(clonedPS.xPathFix()).toBe(true);
    expect(clonedPS.isFilter()).toBe(false);
    const clonedPS1 = pathSection.clone().getPathSection();
    clonedPS1.getPathSection().isFilteredArrivalNode = true;
    expect(clonedPS1.xPathFix()).toBe(true);
    expect(clonedPS1.isFilter()).toBe(false);
    clonedPS1.getPathSection().isFilteredDepartureNode = true;
    expect(clonedPS1.xPathFix()).toBe(true);
    expect(clonedPS1.isFilter()).toBe(true);
    clonedPS1.departureTime = 120;
    clonedPS1.arrivalTime = 45;
    expect(clonedPS1.travelTime()).toBe(75);
    expect(pathSection.shortKey()).toBe(undefined);
    clonedPS1.departurePathNode = new PathNode(
      pathSection.departureTime,
      pathSection.arrivalTime,
      fromNode.getId(),
      fromNode.getBetriebspunktName(),
      fromNode.getFullName(),
      1,
      new TrackData(1),
      false,
    );
    clonedPS1.arrivalPathNode = new PathNode(
      pathSection.departureTime,
      pathSection.arrivalTime,
      toNode.getId(),
      toNode.getBetriebspunktName(),
      toNode.getFullName(),
      1,
      new TrackData(1),
      false,
    );

    clonedPS1.backward = true;
    expect(clonedPS1.getPathSection().shortKey()).toBe("2:1");
    expect(clonedPS1.getPathSection().key()).toBe("2;1:1;1");

    clonedPS1.backward = false;
    expect(clonedPS1.getPathSection().shortKey()).toBe("1:2");
    expect(clonedPS1.getPathSection().key()).toBe("1;1:2;1");

    expect(clonedPS.getPathSection().xPath()).toBe(70);
    expect(clonedPS1.getPathSection().xPath()).toBe(70);
    expect(clonedPS1.getPathSection().zommedXPath(2.1)).toBe(70);
    expect(clonedPS.getPathSection().zommedXPath(1.2)).toBe(70);
    expect(clonedPS1.getPathSection().zommedXPath(undefined)).toBe(70);

    clonedPS.getPathSection().isFilteredDepartureNode = false;
    clonedPS.getPathSection().isFilteredArrivalNode = false;
    clonedPS1.getPathSection().isFilteredArrivalNode = false;
    clonedPS1.getPathSection().isFilteredDepartureNode = false;
    expect(clonedPS.getPathSection().xPath()).toBe(1 / 60);
    expect(clonedPS1.getPathSection().xPath()).toBe(75);
    expect(clonedPS1.getPathSection().zommedXPath(2.1)).toBe(157.5);
    expect(clonedPS.getPathSection().zommedXPath(1.2)).toBe(0.02);
    expect(clonedPS1.getPathSection().zommedXPath(undefined)).toEqual(NaN);
  });

  function expectedVisits(start: Node, section: TrainrunSection, forward: boolean) {
    const first = start.getExtremityTrainrunSection(section.getTrainrunId(), forward);
    if (!first) return [];
    return [start, ...Array.from(trainrunService.getIterator(start, first), (pair) => pair.node)];
  }

  function assertDirection(items: PathItem[], expected: Node[], context: string) {
    expect(items.length).withContext(context + ": item count").toBe(expected.length * 2 - 1);
    expect(items.filter(i => i.isNode()).map(i => i.getPathNode().nodeId))
      .withContext(context + ": visits").toEqual(expected.map(n => n.getId()));
    items.forEach((item, index) => {
      expect(item.isNode()).withContext(context + ": alternation " + index).toBe(index % 2 === 0);
      if (item.isSection()) {
        const section = item.getPathSection();
        expect(section.departurePathNode).withContext(context + ": departure " + index).toBe(items[index - 1]?.getPathNode());
        expect(section.arrivalPathNode).withContext(context + ": arrival " + index).toBe(items[index + 1]?.getPathNode());
      } else if (index > 0 && index < items.length - 1) {
        const node = item.getPathNode();
        expect(node.arrivalPathSection).withContext(context + ": inbound " + index).toBe(items[index - 1]?.getPathSection());
        expect(node.departurePathSection).withContext(context + ": outbound " + index).toBe(items[index + 1]?.getPathSection());
        const next = items[index + 1]?.getPathSection();
        if (next) {
          expect(node.departureTime).withContext(context + ": intermediate departure " + index).toBe(next.departureTime);
        }
      }
    });
  }

  function verifyFixture(dto: NetzgrafikDto, requireRepeatedEndpoint: boolean) {
    dataService.loadNetzgrafikDto(dto);
    let controls = 0;
    let repeatedEndpoints = 0;
    for (const trainrun of trainrunService.getTrainruns()) {
      const section = trainrunSectionService.getAllTrainrunSectionsForTrainrun(trainrun.getId())[0];
      if (!section) continue;
      const ends = trainrunService.getBothEndNodesFromTrainrunPart(section);
      if (!ends.endNode1 || !ends.endNode2) continue;
      const orientation = GeneralViewFunctions.getStartForwardAndBackwardNode(ends.endNode1, ends.endNode2);
      const forward = expectedVisits(orientation.startForwardNode, section, true);
      const backward = expectedVisits(orientation.startBackwardNode, section, false);
      if (!forward.length || !backward.length) continue;
      const repeated = (visits: Node[]) => visits.slice(1, -1).some(n =>
        n.getId() === visits[0].getId() || n.getId() === visits.at(-1).getId());
      const isRepeated = repeated(forward) || repeated(backward);
      if (isRepeated) repeatedEndpoints++;
      else controls++;
      const label = "trainrun " + trainrun.getId() + " nodes " + forward.map(n => n.getBetriebspunktName()).join("-");
      const template = sg1LoadTrainrunItemService["loadTrainrunItem"](section, true).trainrunItem;
      assertDirection(template.pathItems, forward, label + " template");
      const complete = sg1LoadTrainrunItemService["loadTrainrunItem"](section, false).trainrunItem;
      // The alignment pass may select the opposite orientation; match the actual first visit.
      const actualForward = complete.pathItems.filter(i => !i.backward);
      const actualBackward = complete.pathItems.filter(i => i.backward);
      const swapped = actualForward[0]?.getPathNode()?.nodeId !== forward[0].getId();
      assertDirection(actualForward, swapped ? backward : forward, label + " forward");
      assertDirection(actualBackward, swapped ? forward : backward, label + " backward");
    }
    expect(controls + repeatedEndpoints).toBeGreaterThan(0);
    if (requireRepeatedEndpoint) expect(repeatedEndpoints).withContext("official fixture must exercise repeated endpoint").toBeGreaterThan(0);
  }

  it("ordinary native fixture preserves traversal visits and references", () => {
    verifyFixture(NetzgrafikUnitTesting.getUnitTestNetzgrafik(), false);
  });

  function makePath(ids: number[], sectionIds: number[]): TrainrunItem {
    const items: PathItem[] = [];
    let previous: PathNode;
    ids.forEach((id, i) => {
      const current = new PathNode(i * 10, i * 10, id, String(id), String(id),
        i, new TrackData(1), false);
      if (previous) {
        const section = new PathSection(sectionIds[i - 1], (i - 1) * 10, i * 10, 0, new TrackData(1), false);
        section.departurePathNode = previous;
        section.arrivalPathNode = current;
        previous.departurePathSection = section;
        current.arrivalPathSection = section;
        items.push(section);
      }
      items.push(current);
      previous = current;
    });
    return new TrainrunItem(1, 60, 0, 0, (ids.length - 1) * 10,
      "test", "S", "S", items, true, Direction.ROUND_TRIP);
  }

  it("SG3 relates projected sections to the correct corridor occurrence with valid SG1 input", () => {
    // A-B-C-A-D corridor; a separate A-B train uses the first occurrence of A.
    const corridor = makePath([1, 2, 3, 1, 4], [11, 12, 13, 14]);
    const projected = makePath([1, 2], [21]);
    const selected = sg2TrainrunPathService["getSelectedTrainrun"](corridor);
    const isolatedSg3 = new Sg3TrainrunsService(sg2TrainrunPathService, sg1LoadTrainrunItemService);
    isolatedSg3["selectedTrainrun"] = selected;
    isolatedSg3["trainrunItems"] = [projected];
    isolatedSg3["render"]();
    isolatedSg3.ngOnDestroy();
    const trainrun = selected.trainruns[0];
    const sections = trainrun.sgTrainrunItems.filter(i => i.isSection()).map(i => i.getTrainrunSection());
    expect(sections.length).toBe(1);
    const section = sections[0];
    expect(section.departurePathNode?.index).withContext("A visit on A-B corridor section").toBe(0);
    expect(section.arrivalPathNode?.index).withContext("B visit on A-B corridor section").toBe(2);
    expect(trainrun.sgTrainrunItems.filter(i => i.isNode() && i.getTrainrunNode().nodeId === 1).length)
      .withContext("legitimate second A projection is not removed").toBe(2);
  });
  it("SG3 keeps separate endpoints and reciprocal links for multiple segment projections", () => {
    // Two A-B corridor segments, each with its own pair of position identities.
    const corridor = makePath([1, 2, 3, 1, 2, 4], [11, 12, 13, 14, 15]);
    const selected = sg2TrainrunPathService["getSelectedTrainrun"](corridor);
    const isolatedSg3 = new Sg3TrainrunsService(sg2TrainrunPathService, sg1LoadTrainrunItemService);
    isolatedSg3["selectedTrainrun"] = selected;
    isolatedSg3["trainrunItems"] = [makePath([1, 2], [21])];
    isolatedSg3["render"]();
    isolatedSg3.ngOnDestroy();
    const sections = selected.trainruns[0].sgTrainrunItems.filter(i => i.isSection()).map(i => i.getTrainrunSection());
    expect(sections.map(s => [s.departurePathNode?.index, s.arrivalPathNode?.index]))
      .toEqual([[0, 2], [6, 8]]);
    sections.forEach(s => {
      expect(s.departurePathNode?.departurePathSection).withContext("departure " + s.index).toBe(s);
      expect(s.arrivalPathNode?.arrivalPathSection).withContext("arrival " + s.index).toBe(s);
    });
  });

  it("SG3 preserves source visit identity when projection orientation is reversed", () => {
    const corridor = makePath([1, 2, 3, 1, 4], [11, 12, 13, 14]);
    const selected = sg2TrainrunPathService["getSelectedTrainrun"](corridor);
    const isolatedSg3 = new Sg3TrainrunsService(sg2TrainrunPathService, sg1LoadTrainrunItemService);
    isolatedSg3["selectedTrainrun"] = selected;
    isolatedSg3["trainrunItems"] = [makePath([2, 1], [21])];
    isolatedSg3["render"]();
    isolatedSg3.ngOnDestroy();
    const sections = selected.trainruns[0].sgTrainrunItems.filter(i => i.isSection()).map(i => i.getTrainrunSection());
    expect(sections.map(s => [s.departurePathNode?.index, s.arrivalPathNode?.index]))
      .toEqual([[2, 0]]);
  });

  function selectAndCapture(id: number): SgSelectedTrainrun {
    let current: SgSelectedTrainrun;
    const subscription = sg6TrackService.getSgSelectedTrainrun().subscribe(value => current = value);
    uiInteractionService.setEditorMode(EditorMode.StreckengrafikEditing);
    trainrunService.setTrainrunAsSelected(id);
    sg1LoadTrainrunItemService.setDataOnlyForTestPurpose();
    subscription.unsubscribe();
    expect(current).withContext("SG1–SG6 output for trainrun " + id).toBeDefined();
    return current;
  }

  function routeDto(route: number[], direction: Direction): NetzgrafikDto {
    const dto = NetzgrafikUnitTesting.getUnitTestNetzgrafik();
    const protoSection = dto.trainrunSections[0];
    const protoSourcePort = dto.nodes[0].ports[0];
    const protoTargetPort = dto.nodes[1].ports[0];
    const protoTransition = dto.nodes[1].transitions[0];
    dto.trainruns = [{...dto.trainruns[0], direction}];
    dto.trainrunSections = [];
    dto.nodes.forEach(n => { n.ports = []; n.transitions = []; n.connections = []; });
    for (let i = 1; i < route.length; i++) {
      const source = dto.nodes.find(n => n.id === route[i - 1]);
      const target = dto.nodes.find(n => n.id === route[i]);
      const id = i + 100;
      const sourcePortId = i * 2;
      const targetPortId = i * 2 + 1;
      source.ports.push({...protoSourcePort, id: sourcePortId, trainrunSectionId: id, positionIndex: source.ports.length});
      target.ports.push({...protoTargetPort, id: targetPortId, trainrunSectionId: id, positionIndex: target.ports.length});
      const section = structuredClone(protoSection);
      Object.assign(section, {id, sourceNodeId: source.id, targetNodeId: target.id, sourcePortId, targetPortId});
      section.sourceDeparture.consecutiveTime = (i - 1) * 10;
      section.sourceDeparture.time = (i - 1) * 10;
      section.targetArrival.consecutiveTime = i * 10;
      section.targetArrival.time = i * 10;
      section.targetDeparture.consecutiveTime = 60 - i * 10;
      section.targetDeparture.time = 60 - i * 10;
      section.sourceArrival.consecutiveTime = 60 - (i - 1) * 10;
      section.sourceArrival.time = (60 - (i - 1) * 10) % 60;
      dto.trainrunSections.push(section);
      if (i > 1) {
        source.transitions.push({...protoTransition, id: i, port1Id: (i - 1) * 2 + 1, port2Id: sourcePortId, isNonStopTransit: false});
      }
    }
    return dto;
  }

  const scenarios: [string, number[], Direction, boolean][] = [
    ["ordinary three nodes", [0, 1, 2], Direction.ROUND_TRIP, false],
    ["single section", [0, 1], Direction.ROUND_TRIP, false],
    ["repeated start", [0, 1, 2, 0, 3], Direction.ROUND_TRIP, true],
    ["repeated terminal", [0, 1, 2, 3, 1], Direction.ROUND_TRIP, true],
    ["repeated intermediate", [0, 1, 2, 1, 3], Direction.ROUND_TRIP, false],
    ["circular", [0, 1, 2, 0], Direction.ROUND_TRIP, false],
    ["one-way repeated start", [0, 1, 2, 0, 3], Direction.ONE_WAY, true],
  ];

  scenarios.forEach(([name, route, direction, repeated]) => {
    it("native DTO traversal: " + name, () => {
      verifyFixture(routeDto(route, direction), repeated);
      const sections = trainrunSectionService.getAllTrainrunSectionsForTrainrun(0);
      expect(sections.length).withContext("all constructed sections accepted by native loader").toBe(route.length - 1);
      const ends = trainrunService.getBothEndNodesFromTrainrunPart(sections[0]);
      const orientation = GeneralViewFunctions.getStartForwardAndBackwardNode(ends.endNode1, ends.endNode2);
      const visitIds = expectedVisits(orientation.startForwardNode, sections[0], true).map(n => n.getId());
      expect([JSON.stringify(route), JSON.stringify([...route].reverse())]).withContext("actual model route agrees with scenario")
        .toContain(JSON.stringify(visitIds));
    });
  });

  it("partial cancellation retains both disconnected trainrun parts", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    trainrunSectionService.deleteTrainrunSection(4);
    sg1LoadTrainrunItemService.trainruns = trainrunService.getTrainruns();
    const templateSection = trainrunSectionService.getTrainrunSectionFromId(0);
    const template = sg1LoadTrainrunItemService["loadTrainrunItem"](templateSection, true).trainrunItem;
    const parts = sg1LoadTrainrunItemService.loadTrainrunItems(template).filter(item => item.trainrunId === 2);
    const ids = parts.map(part => part.pathItems.filter(i => i.isSection() && !i.backward).map(i => i.getPathSection().trainrunSectionId));
    expect(parts.length).toBe(2);
    expect(ids.flat().sort((a,b) => a-b)).toEqual([3,5]);
    expect(ids.every(part => part.length === 1)).toBeTrue();
  });

  [false, true].forEach((reversed) => {
    it("preserves both repeated terminal visits and track expansion in the corridor, reversed=" + reversed, () => {
      const route = [0, 1, 2, 3, 4, 2];
      const dto = routeDto(route, Direction.ROUND_TRIP);
      // The graphical timetable picks its orientation from endpoint positions.
      const start = dto.nodes.find(n => n.id === route[0]);
      const end = dto.nodes.find(n => n.id === route[route.length - 1]);
      start.positionX = reversed ? 800 : 100;
      end.positionX = reversed ? 100 : 800;
      start.positionY = end.positionY = 200;
      dataService.loadNetzgrafikDto(dto);
      const selected = selectAndCapture(0);
      const expected = reversed ? [...route].reverse() : route;
      expect(selected.paths.map(p => p.isNode())).toEqual(Array.from({length: expected.length * 2 - 1}, (_, index) => index % 2 === 0));
      expect(selected.paths.filter(p => p.isNode()).map(p => p.getPathNode().nodeId)).toEqual(expected);
      const visits = selected.paths.filter(p => p.isNode() && p.getPathNode().nodeId === end.id).map(p => p.getPathNode());
      expect(visits.length).toBe(2);
      expect(visits[0].index).not.toBe(visits[1].index);
      let expanded: SgSelectedTrainrun;
      const subscription = sg6TrackService.getSgSelectedTrainrun().subscribe(value => expanded = value);
      sg4ToggleTrackOccupierService.toggleTrackOccupier(end.id);
      subscription.unsubscribe();
      const expandedVisits = expanded.paths.filter(p => p.isNode() && p.getPathNode().nodeId === end.id).map(p => p.getPathNode());
      expect(expandedVisits.length).toBe(2);
      expect(expandedVisits.every(p => p.trackOccupier)).toBeTrue();
      expect(expandedVisits[0].trackData.track).toBe(expandedVisits[1].trackData.track);
      expanded.trainruns.flatMap(tr => tr.sgTrainrunItems).filter(i => i.isSection() &&
        i.getTrainrunSection().trainrunBranchType === TrainrunBranchType.Trainrun).forEach(i => {
          const section = i.getTrainrunSection();
          const anchors = [section.pathSection.departurePathNode, section.pathSection.arrivalPathNode];
          expect(section.departurePathNode?.nodeId).toBe(section.departureNodeId);
          expect(section.arrivalPathNode?.nodeId).toBe(section.arrivalNodeId);
          expect(anchors).toContain(section.departurePathNode?.sgPathNode);
          expect(anchors).toContain(section.arrivalPathNode?.sgPathNode);
        });
    });
  });
});
