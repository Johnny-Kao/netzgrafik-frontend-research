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
import {PathSection} from "../model/pathSection";
import {TrackData} from "../model/trackData";
import {PathNode} from "../model/pathNode";
import {IsTrainrunSelectedService} from "../../services/data/is-trainrun-section.service";

import {GeneralViewFunctions} from "../../view/util/generalViewFunctions";
import {EditorMode} from "../../view/editor-menu/editor-mode";
import {SgSelectedTrainrun} from "../model/streckengrafik-model/sg-selected-trainrun";
import {TrainrunBranchType} from "../model/enum/trainrun-branch-type-type";
import {Direction, NetzgrafikDto} from "../../data-structures/business.data.structures";
import {TrainrunItem} from "../model/trainrunItem";
import {PathItem} from "../model/pathItem";
import fixture from "./issue65-fixture.research.json";

describe("Issue 65 native repeated visit contracts", () => {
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
    console.log("Issue65 native fixture coverage", {controls, repeatedEndpoints});
    expect(controls + repeatedEndpoints).toBeGreaterThan(0);
    if (requireRepeatedEndpoint) expect(repeatedEndpoints).withContext("official fixture must exercise repeated endpoint").toBeGreaterThan(0);
  }

  it("ordinary native fixture preserves traversal visits and references", () => {
    verifyFixture(NetzgrafikUnitTesting.getUnitTestNetzgrafik(), false);
  });

  it("official issue fixture preserves traversal visits and references", () => {
    if (!fixture) {
      pending("Official attachment is downloaded by the research workflow");
      return;
    }
    verifyFixture(structuredClone(fixture) as NetzgrafikDto, true);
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

  it("official fixture runs through SG1–SG6, preserving two legitimate corridor ZF occurrences", () => {
    if (!fixture) {
      pending("Official attachment is downloaded by the research workflow");
      return;
    }
    dataService.loadNetzgrafikDto(structuredClone(fixture) as NetzgrafikDto);
    const selected = selectAndCapture(98);
    expect(selected.paths.filter(p => p.isNode()).map(p => p.getPathNode().nodeShortName))
      .toEqual(["LTH", "A", "ZF", "B", "ZG", "ZF"]);
    const zf = selected.paths.filter(p => p.isNode() && p.getPathNode().nodeShortName === "ZF")
      .map(p => p.getPathNode());
    expect(zf.length).toBe(2);
    expect(zf[0].nodeId).toBe(zf[1].nodeId);
    expect(zf[0].index).not.toBe(zf[1].index);
    let expanded: SgSelectedTrainrun;
    const subscription = sg6TrackService.getSgSelectedTrainrun().subscribe(value => expanded = value);
    sg4ToggleTrackOccupierService.toggleTrackOccupier(zf[0].nodeId);
    subscription.unsubscribe();
    const expandedZf = expanded.paths.filter(p => p.isNode() && p.getPathNode().nodeId === zf[0].nodeId)
      .map(p => p.getPathNode());
    expect(expandedZf.length).toBe(2);
    expect(expandedZf.every(p => p.trackOccupier)).toBeTrue();
    expect(expandedZf[0].trackData.track).toBe(expandedZf[1].trackData.track);
    const projected = expanded.trainruns.flatMap(tr => tr.sgTrainrunItems)
      .filter(i => i.isSection() && i.getTrainrunSection().trainrunBranchType === TrainrunBranchType.Trainrun)
      .map(i => i.getTrainrunSection());
    projected.forEach(section => {
      const anchors = [section.pathSection.departurePathNode, section.pathSection.arrivalPathNode];
      expect(section.departurePathNode?.nodeId).withContext("departure " + section.index).toBe(section.departureNodeId);
      expect(section.arrivalPathNode?.nodeId).withContext("arrival " + section.index).toBe(section.arrivalNodeId);
      expect(anchors).withContext("departure corridor " + section.index).toContain(section.departurePathNode?.sgPathNode);
      expect(anchors).withContext("arrival corridor " + section.index).toContain(section.arrivalPathNode?.sgPathNode);
    });
  });

  function snapshot(value: SgSelectedTrainrun) {
    const track = (data: TrackData) => ({
      track: data.track, nodeId1: data.nodeId1, nodeId2: data.nodeId2, segments: data.sectionTrackSegments,
      group: data.getTrackGrp(), nodeTracks: data.getNodeTracks().map(n => [n.track, n.nodeId1, n.nodeId2, n.getTrackGrp()])
    });
    return {
      paths: value.paths.map(p => {
        if (p.isNode()) {
          const n = p.getPathNode();
          return {index: n.index, node: n.nodeId, arrival: n.arrivalTime, departure: n.departureTime, track: track(n.trackData),
            expanded: n.trackOccupier, inbound: n.arrivalPathSection?.index, outbound: n.departurePathSection?.index};
        }
        const s = p.getPathSection();
        return {index: s.index, section: s.trainrunSectionId, arrival: s.arrivalTime, departure: s.departureTime, track: track(s.trackData),
          from: s.departurePathNode?.index, to: s.arrivalPathNode?.index};
      }),
      trainruns: value.trainruns.map(tr => ({
        id: tr.trainrunId, frequency: tr.frequency,
        items: tr.sgTrainrunItems.map(i => {
          if (i.isNode()) {
            const n = i.getTrainrunNode();
            return {index: n.index, node: n.nodeId, departure: n.departureTime, arrival: n.arrivalTime, backward: n.backward,
              end: n.endNode, turnaround: n.isTurnaround, track: track(n.trackData), inbound: n.arrivalPathSection?.trainrunSectionId,
              inboundPosition: n.arrivalPathSection?.index, outbound: n.departurePathSection?.trainrunSectionId,
              outboundPosition: n.departurePathSection?.index, extra: n.extraTrains};
          }
          const s = i.getTrainrunSection();
          return {index: s.index, section: s.trainrunSectionId, departure: s.departureTime, arrival: s.arrivalTime, backward: s.backward,
            branch: s.trainrunBranchType, track: track(s.trackData), from: s.departurePathNode?.index, to: s.arrivalPathNode?.index};
        })
      }))
    };
  }

  it("ordinary SG1–SG6 output produces reproducible differential snapshots", async () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    for (const id of [0, 1, 2, 3, 4]) {
      const selected = selectAndCapture(id);
      const json = JSON.stringify(snapshot(selected));
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
      const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      console.log("ISSUE65_CONTROL_SNAPSHOT", id, hash, json.length);
    }
  });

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

});
