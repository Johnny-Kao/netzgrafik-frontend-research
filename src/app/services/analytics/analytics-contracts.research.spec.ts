import {Direction} from "../../data-structures/business.data.structures";
import {DataService} from "../data/data.service";
import {NodeService} from "../data/node.service";
import {ResourceService} from "../data/resource.service";
import {TrainrunService} from "../data/trainrun.service";
import {TrainrunSectionService} from "../data/trainrunsection.service";
import {BaseDataService} from "../data/basedata.service";
import {NoteService} from "../data/note.service";
import {LogService} from "../../logger/log.service";
import {LogPublishersService} from "../../logger/log.publishers.service";
import {LabelGroupService} from "../data/labelgroup.service";
import {LabelService} from "../data/label.service";
import {NetzgrafikUnitTesting} from "../../../integration-testing/netzgrafik.unit.testing";
import {FilterService} from "../ui/filter.service";
import {NetzgrafikColoringService} from "../data/netzgrafikColoring.service";
import {AnalyticsService} from "./analytics.service";
import {buildEdges, computeNeighbors, computeShortestPaths, topoSort} from "../../view/util/origin-destination-graph";

describe("Research: OD graph contracts on the native Netzgrafik fixture", () => {
  let dataService: DataService;
  let nodeService: NodeService;
  let trainrunService: TrainrunService;
  let sectionService: TrainrunSectionService;
  let analytics: AnalyticsService;

  beforeEach(() => {
    const baseDataService = new BaseDataService();
    const resourceService = new ResourceService();
    const logService = new LogService(new LogPublishersService());
    const labelGroupService = new LabelGroupService();
    const labelService = new LabelService(labelGroupService);
    const filterService = new FilterService(labelService, labelGroupService);
    trainrunService = new TrainrunService(logService, labelService, filterService);
    sectionService = new TrainrunSectionService(trainrunService, filterService);
    nodeService = new NodeService(resourceService, trainrunService, sectionService, labelService, filterService);
    dataService = new DataService(resourceService, nodeService, sectionService, trainrunService, baseDataService,
      new NoteService(labelService, filterService), labelService, labelGroupService, filterService, new NetzgrafikColoringService());
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    analytics = new AnalyticsService(nodeService, sectionService, trainrunService);
  });

  afterEach(() => {
    analytics.ngOnDestroy();
    dataService.ngOnDestroy();
  });

  function reachable(sectionId: number, nodeId: number, destinationId: number): boolean {
    analytics.calculateShortestDistanceNodesFromStartingTrainrunSection(sectionId, nodeId);
    return analytics.findAllShortestDistanceNodesSubject.value.some((result) => result.node.getId() === destinationId);
  }

  function paths(from: number) {
    const nodes = nodeService.getNodes();
    const [edges, successors, expansion] = buildEdges(nodes, nodes, [trainrunService.getTrainrunFromId(2)], 0, trainrunService, 24 * 60);
    const neighbors = computeNeighbors(edges);
    return computeShortestPaths(from, neighbors, topoSort(neighbors), successors, expansion);
  }

  it("NGE-01 control: the stopping service is reachable from its selected first section", () => {
    spyOn(trainrunService, "getVisibleTrainruns").and.returnValue([trainrunService.getTrainrunFromId(0)]);
    expect(reachable(0, 0, 2)).toBeTrue();
  });

  it("NGE-01 control: the express reaches node 2 without a section constraint", () => {
    expect(nodeService.getNodeFromId(1).isNonStop(sectionService.getTrainrunSectionFromId(3))).toBeTrue();
    expect(paths(0).has(2)).toBeTrue();
  });

  it("NGE-01: selecting the first express section must preserve the reachable destination", () => {
    spyOn(trainrunService, "getVisibleTrainruns").and.returnValue([trainrunService.getTrainrunFromId(2)]);
    expect(reachable(3, 0, 2)).toBeTrue();
  });

  it("NGE-01: selecting the first reverse express section must preserve the reachable destination", () => {
    spyOn(trainrunService, "getVisibleTrainruns").and.returnValue([trainrunService.getTrainrunFromId(2)]);
    expect(reachable(4, 2, 0)).toBeTrue();
  });

  it("NGE-03 control: forward path reconstructs section order", () => {
    expect(paths(0).get(2)?.[2]).toEqual([3, 4]);
  });

  it("NGE-03: reverse path reconstructs section order in the direction of travel", () => {
    expect(paths(2).get(0)?.[2]).toEqual([4, 3]);
  });

  it("NGE-02: both parts of the same trainrun remain independently reachable after deleting its middle section", () => {
    sectionService.deleteTrainrunSection(4);
    expect(sectionService.getAllTrainrunSectionsForTrainrun(2).map(s => s.getId()).sort((a,b)=>a-b)).toEqual([3, 5]);
    expect(paths(0).has(1)).toBeTrue();
    expect(paths(2).has(3)).toBeTrue();
  });

  it("NGE-02 control: deleting the middle section does not introduce a fictitious connection", () => {
    sectionService.deleteTrainrunSection(4);
    expect(paths(0).has(3)).toBeFalse();
    expect(paths(3).has(0)).toBeFalse();
  });

  it("NGE-01: a representative ID is not the physical departure section", () => {
    spyOn(trainrunService, "getVisibleTrainruns").and.returnValue([trainrunService.getTrainrunFromId(2)]);
    expect(reachable(4, 0, 2)).toBeFalse();
    expect(reachable(3, 2, 0)).toBeFalse();
  });

  it("NGE-03: preserves section order across a non-stop chain and a later stop", () => {
    const forward = paths(0).get(3);
    const reverse = paths(3).get(0);
    expect(forward?.[2]).toEqual([3, 4, 5]);
    expect(reverse?.[2]).toEqual([5, 4, 3]);
    expect(forward?.[1]).toBe(0);
    expect(reverse?.[1]).toBe(0);
  });

  it("NGE-01/03: expands three sections in travel order with two non-stop nodes", () => {
    nodeService.getNodeFromId(2).getTransitions()[0].setIsNonStopTransit(true);
    expect(paths(0).get(3)?.[2]).toEqual([3, 4, 5]);
    expect(paths(3).get(0)?.[2]).toEqual([5, 4, 3]);
    expect(paths(0).get(3)?.[1]).toBe(0);
    expect(paths(3).get(0)?.[1]).toBe(0);
    expect(paths(0).has(1)).toBeFalse();
    expect(paths(0).has(2)).toBeFalse();
    expect(paths(1).has(3)).toBeFalse();
    expect(paths(2).has(3)).toBeFalse();
    spyOn(trainrunService, "getVisibleTrainruns").and.returnValue([trainrunService.getTrainrunFromId(2)]);
    expect(reachable(3, 0, 3)).toBeTrue();
    expect(reachable(5, 3, 0)).toBeTrue();
    expect(reachable(4, 0, 3)).toBeFalse();
    expect(reachable(4, 3, 0)).toBeFalse();
  });

  it("NGE-03: a one-way non-stop chain is reconstructed in travel order", () => {
    const dto = NetzgrafikUnitTesting.getUnitTestNetzgrafik();
    dto.trainruns.find((trainrun) => trainrun.id === 2).direction = Direction.ONE_WAY;
    dataService.loadNetzgrafikDto(dto);
    expect(paths(0).get(2)?.[2]).toEqual([3, 4]);
    expect(paths(0).get(3)?.[2]).toEqual([3, 4, 5]);
    expect(paths(2).has(0)).toBeFalse();
    spyOn(trainrunService, "getVisibleTrainruns").and.returnValue([trainrunService.getTrainrunFromId(2)]);
    expect(reachable(3, 0, 2)).toBeTrue();
    expect(reachable(4, 2, 0)).toBeFalse();
  });
});
