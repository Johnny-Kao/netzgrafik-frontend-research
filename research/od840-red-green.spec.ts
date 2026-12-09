import {OriginDestinationService, OriginDestination} from "../../services/analytics/origin-destination/components/origin-destination.service";
import {NetzgrafikDto} from "../../data-structures/business.data.structures";
import issue840 from "../../../integration-testing/test-data/issue840-networkGraphic.json";
import {DataService} from "../../services/data/data.service";
import {NodeService} from "../../services/data/node.service";
import {ResourceService} from "../../services/data/resource.service";
import {TrainrunService} from "../../services/data/trainrun.service";
import {TrainrunSectionService} from "../../services/data/trainrunsection.service";
import {BaseDataService} from "../../services/data/basedata.service";
import {NoteService} from "../../services/data/note.service";
import {LogService} from "../../logger/log.service";
import {LogPublishersService} from "../../logger/log.publishers.service";
import {LabelGroupService} from "../../services/data/labelgroup.service";
import {LabelService} from "../../services/data/label.service";
import {NetzgrafikUnitTesting} from "../../../integration-testing/netzgrafik.unit.testing";
import {NetzgrafikUnitTestingReconnectTrainrunSection} from "../../../integration-testing/netzgrafik.unit.test.reconnect.trainrunsections";
import {FilterService} from "../../services/ui/filter.service";
import {NetzgrafikColoringService} from "../../services/data/netzgrafikColoring.service";
import {Direction} from "../../data-structures/business.data.structures";
import {
  buildEdges,
  computeNeighbors,
  computeShortestPaths,
  topoSort,
} from "./origin-destination-graph";

describe("Origin-destination graph", () => {
  let dataService: DataService;
  let nodeService: NodeService;
  let trainrunService: TrainrunService;
  let trainrunSectionService: TrainrunSectionService;

  beforeEach(() => {
    const baseDataService = new BaseDataService();
    const resourceService = new ResourceService();
    const logService = new LogService(new LogPublishersService());
    const labelGroupService = new LabelGroupService();
    const labelService = new LabelService(labelGroupService);
    const filterService = new FilterService(labelService, labelGroupService);
    trainrunService = new TrainrunService(logService, labelService, filterService);
    trainrunSectionService = new TrainrunSectionService(trainrunService, filterService);
    nodeService = new NodeService(
      resourceService,
      trainrunService,
      trainrunSectionService,
      labelService,
      filterService,
    );
    dataService = new DataService(
      resourceService,
      nodeService,
      trainrunSectionService,
      trainrunService,
      baseDataService,
      new NoteService(labelService, filterService),
      labelService,
      labelGroupService,
      filterService,
      new NetzgrafikColoringService(),
    );
  });

  afterEach(() => {
    dataService.ngOnDestroy();
  });

  it("selects the fastest original issue 840 journey", () => {
    dataService.loadNetzgrafikDto(JSON.parse(JSON.stringify(issue840)) as NetzgrafikDto);
    const service = new OriginDestinationService(nodeService, dataService, trainrunService);
    // The old method accepts no objective; the extra argument is ignored on baseline.
    const solve = service.originDestinationData.bind(service) as (mode: string) => OriginDestination[];
    const find = (mode: string) => solve(mode).find((row) => row.origin === "ZF" && row.destination === "GD");
    const total = find("totalCost");
    const fast = find("travelTime");
    const few = find("transfers");
    expect(total.travelTime).toBe(6);
    expect(total.transfers).toBe(0);
    expect(few.travelTime).toBe(6);
    expect(few.transfers).toBe(0);
    expect(fast.travelTime).toBe(5);
    expect(fast.transfers).toBe(1);
  });
});
