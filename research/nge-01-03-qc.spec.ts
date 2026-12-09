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

import * as baseline from "../../view/util/origin-destination-graph.baseline";
import * as candidate from "../../view/util/origin-destination-graph";
import {D3Utils} from "../../view/editor-main-view/data-views/d3.utils";
import {StaticDomTags} from "../../view/editor-main-view/data-views/static.dom.tags";
import {ShortestDistanceNode} from "./algorithms/shortest-distance-node";

describe("Research QC: baseline/candidate invariants and native renderer", () => {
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


  function calculate(api: typeof candidate) {
    const nodes = nodeService.getNodes();
    const [edges, successors, expansion] = api.buildEdges(nodes, nodes, trainrunService.getVisibleTrainruns(), 0, trainrunService, 16 * 60);
    const neighbors = api.computeNeighbors(edges);
    const sorted = api.topoSort(neighbors);
    const paths = nodes.map(node => Array.from(api.computeShortestPaths(node.getId(), neighbors, sorted, successors, expansion).entries()).sort((a,b)=>a[0]-b[0]));
    return {edges, successors, paths};
  }

  function compare() {
    const old = calculate(baseline);
    const next = calculate(candidate);
    const serialize = (edges: candidate.Edge[]) => edges.map(({v1,v2,weight}) => [v1.nodeId,v1.isDeparture,v1.time,v1.trainrunId,v1.trainrunSectionId,v2.nodeId,v2.isDeparture,v2.time,v2.trainrunId,v2.trainrunSectionId,weight]);
    expect(serialize(next.edges)).toEqual(serialize(old.edges));
    expect(Array.from(next.successors)).toEqual(Array.from(old.successors));
    // Costs, transfer counts, destinations and physical section membership are invariant.
    const normalize = (x: typeof old) => x.paths.map(row => row.map(([node,[cost,connections,ids]])=>[node,cost,connections,[...ids].sort((a,b)=>a-b)]));
    expect(normalize(next)).toEqual(normalize(old));
    console.log("QC_INVARIANTS nodes="+next.paths.length+" edges="+next.edges.length+" journeys="+next.paths.reduce((n,row)=>n+row.length,0));
    for (const [index,row] of next.paths.entries()) {
      const origin = nodeService.getNodes()[index].getId();
      for (const [destination, [,,ids]] of row) {
        let current = origin;
        for (const id of ids) {
          const section = sectionService.getTrainrunSectionFromId(id);
          const src = section.getSourceNodeId();
          const tgt = section.getTargetNodeId();
          expect([src,tgt]).withContext("path "+origin+" -> "+destination+", section "+id).toContain(current);
          current = current === src ? tgt : src;
        }
        expect(current).toBe(destination);
      }
    }
  }

  it("keeps all OD costs, transfers, edge topology and section membership on mixed services", () => {
    compare();
  });

  it("keeps the same invariants with consecutive non-stops", () => {
    nodeService.getNodeFromId(2).getTransitions()[0].setIsNonStopTransit(true);
    compare();
  });

  it("keeps the same invariants on one-way and round-trip mixed services", () => {
    const dto = NetzgrafikUnitTesting.getUnitTestNetzgrafik();
    dto.trainruns.find(tr => tr.id === 2).direction = Direction.ONE_WAY;
    dataService.loadNetzgrafikDto(dto);
    compare();
  });

  it("keeps the same invariants after disconnecting a trainrun", () => {
    sectionService.deleteTrainrunSection(4);
    compare();
  });

  it("native D3 renderer highlights the correct direction on forward and reverse express paths", () => {
    const root = document.createElementNS("http://www.w3.org/2000/svg","svg");
    root.id = "graphContainer";
    document.body.appendChild(root);
    const tags = ["SourceDeparture","TargetDeparture","SourceArrival","TargetArrival"];
    const elements = new Map<string, SVGTextElement>();
    try {
      for (const id of [3,4,6]) for (const tag of tags) {
        const el = document.createElementNS("http://www.w3.org/2000/svg","text");
        el.id = String(id);
        el.classList.add("edge_text",tag);
        root.appendChild(el);
        elements.set(id+":"+tag,el);
      }
      const visible = spyOn(trainrunService,"getVisibleTrainruns").and.returnValue([trainrunService.getTrainrunFromId(2)]);
      for (const [from,to,first,departure,arrival] of [[0,2,3,"SourceDeparture","TargetArrival"],[2,0,4,"TargetDeparture","SourceArrival"]] as const) {
        analytics.calculateShortestDistanceNodesFromStartingTrainrunSection(first,from);
        const result = analytics.findAllShortestDistanceNodesSubject.value.find(x=>x.node.getId()===to);
        expect(result).toBeDefined();
        if (!result) continue;
        D3Utils.shortestDistanceRenderer([result]);
        for (const id of [3,4]) for (const tag of tags) {
          expect(elements.get(id+":"+tag)?.classList.contains(StaticDomTags.TAG_ANALYTICS_TRAINRUNSECTION_TEXT_FOCUSED)).withContext(from+" -> "+to+" "+id+":"+tag).toBe(tag===departure||tag===arrival);
        }
      }
      // With a preceding transfer, incorrect expansion order can propagate
      // the wrong endpoint to a different trainrun in the actual renderer.
      const nodes = nodeService.getNodes();
      const trainruns = [trainrunService.getTrainrunFromId(2),trainrunService.getTrainrunFromId(3)];
      visible.and.returnValue(trainruns);
      analytics.calculateShortestDistanceNodesFromStartingTrainrunSection(6,4);
      const transfer = analytics.findAllShortestDistanceNodesSubject.value.find(x=>x.node.getId()===0);
      expect(transfer?.path.map(s=>s.getId())).toEqual([6,4,3]);
      if (transfer) {
        D3Utils.shortestDistanceRenderer([transfer]);
        expect(elements.get("6:SourceDeparture")?.classList.contains(StaticDomTags.TAG_ANALYTICS_TRAINRUNSECTION_TEXT_FOCUSED)).toBeTrue();
        expect(elements.get("6:TargetDeparture")?.classList.contains(StaticDomTags.TAG_ANALYTICS_TRAINRUNSECTION_TEXT_FOCUSED)).toBeFalse();
      }
      const [edges,successors,expansion] = baseline.buildEdges(nodes,nodes,trainruns,0,trainrunService,16*60);
      const neighbors = baseline.computeNeighbors(edges);
      const oldTransfer = baseline.computeShortestPaths(4,neighbors,baseline.topoSort(neighbors),successors,expansion).get(0);
      expect(oldTransfer?.[2]).toEqual([6,3,4]);
      if (oldTransfer) {
        const sdn = new ShortestDistanceNode(nodeService.getNodeFromId(0),oldTransfer[0]);
        sdn.setPath(oldTransfer[2].map(id=>sectionService.getTrainrunSectionFromId(id)));
        D3Utils.shortestDistanceRenderer([sdn]);
        expect(elements.get("6:SourceDeparture")?.classList.contains(StaticDomTags.TAG_ANALYTICS_TRAINRUNSECTION_TEXT_FOCUSED)).toBeFalse();
        expect(elements.get("6:TargetDeparture")?.classList.contains(StaticDomTags.TAG_ANALYTICS_TRAINRUNSECTION_TEXT_FOCUSED)).toBeTrue();
      }
    } finally {
      root.remove();
    }
  });

  it("reports alternating A/B graph timings on the same model and browser", () => {
    for (let i=0;i<8;i++) {calculate(baseline);calculate(candidate);}
    const samples = {baseline: [] as number[], candidate: [] as number[]};
    for (let i=0;i<12;i++) {
      for (const name of (i%2===0?["baseline","candidate"]:["candidate","baseline"]) as ("baseline"|"candidate")[]) {
        const t=performance.now();
        for (let j=0;j<20;j++) calculate(name==="baseline"?baseline:candidate);
        samples[name].push((performance.now()-t)/20);
      }
    }
    console.log("QC_BENCHMARK "+JSON.stringify(samples));
    expect(samples.baseline.length).toBe(12);
  });
});
