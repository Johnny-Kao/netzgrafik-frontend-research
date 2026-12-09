import {NetzgrafikDto} from "../../data-structures/business.data.structures";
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
import reticulaire from "../../../integration-testing/test-data/reticulaire-maintainer.json";
import {FilterService} from "../ui/filter.service";
import {NetzgrafikColoringService} from "../data/netzgrafikColoring.service";
import {AnalyticsService} from "./analytics.service";

import * as baseline from "../../view/util/origin-destination-graph.baseline";
import * as candidate from "../../view/util/origin-destination-graph";

describe("Maintainer reticulaire fixture: OD graph and departure invariants", () => {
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
    dataService.loadNetzgrafikDto(reticulaire as unknown as NetzgrafikDto);
    analytics = new AnalyticsService(nodeService, sectionService, trainrunService);
  });

  afterEach(() => {
    analytics.ngOnDestroy();
    dataService.ngOnDestroy();
  });



  it("preserves unconstrained OD topology, costs, transfers and physical sections", () => {
    const nodes = nodeService.getNodes();
    const trains = trainrunService.getTrainruns();
    const [oldEdges, oldSuccessors, oldExpansion] = baseline.buildEdges(nodes,nodes,trains,0,trainrunService,16*60);
    const [newEdges, newSuccessors, newExpansion] = candidate.buildEdges(nodes,nodes,trains,0,trainrunService,16*60);
    const key = ({v1,v2,weight}: candidate.Edge) => JSON.stringify([v1.nodeId,v1.isDeparture,v1.time,v1.trainrunId,v1.trainrunSectionId,v2.nodeId,v2.isDeparture,v2.time,v2.trainrunId,v2.trainrunSectionId,weight]);
    expect(newEdges.map(key)).toEqual(oldEdges.map(key));
    expect(Array.from(newSuccessors)).toEqual(Array.from(oldSuccessors));
    expect(newExpansion.size).toBeGreaterThan(0);
    const oldNeighbors = baseline.computeNeighbors(oldEdges);
    const newNeighbors = candidate.computeNeighbors(newEdges);
    const oldOrder = baseline.topoSort(oldNeighbors);
    const newOrder = candidate.topoSort(newNeighbors);
    const names = nodes.map(n=>[n.getId(), n.getBetriebspunktName(),n.getFullName()]);
    const origins = nodes.filter(n=>/gen[fève]|geneva|lausanne|^GE$|^LS$/i.test(n.getFullName()+" "+n.getBetriebspunktName()) || /^(GE|LS)$/i.test(n.getBetriebspunktName()));
    console.log("MAINTAINER_NODES "+JSON.stringify(names));
    expect(origins.length).toBeGreaterThanOrEqual(2);
    let journeys=0, changed=0, oldDiscontinuities=0,newDiscontinuities=0;
    const invalid = (from:number,to:number,ids:number[]) => {
      let current=from;
      for (const id of ids) {
        const section=sectionService.getTrainrunSectionFromId(id);
        if (section.getSourceNodeId()===current) current=section.getTargetNodeId();
        else if (section.getTargetNodeId()===current) current=section.getSourceNodeId();
        else return true;
      }
      return current!==to;
    };
    for (const origin of origins) {
      const from=origin.getId();
      const old=baseline.computeShortestPaths(from,oldNeighbors,oldOrder,oldSuccessors,oldExpansion);
      const next=candidate.computeShortestPaths(from,newNeighbors,newOrder,newSuccessors,newExpansion);
      expect(Array.from(next.keys()).sort((a,b)=>a-b)).toEqual(Array.from(old.keys()).sort((a,b)=>a-b));
      for (const [to,[cost,transfers,ids]] of next) {
        const previous=old.get(to);
        expect(previous).toBeDefined();
        if (!previous) continue;
        expect(cost).toBe(previous[0]);
        expect(transfers).toBe(previous[1]);
        expect([...ids].sort((a,b)=>a-b)).toEqual([...previous[2]].sort((a,b)=>a-b));
        const badOld=invalid(from,to,previous[2]),badNew=invalid(from,to,ids);
        if (badOld) oldDiscontinuities++;
        if (badNew) newDiscontinuities++;
        expect(badNew && !badOld).toBeFalse();
        if (ids.join(",")!==previous[2].join(",")) changed++;
        journeys++;
      }
    }
    expect(journeys).toBeGreaterThan(0);
    console.log("MAINTAINER_OD "+JSON.stringify({nodes:nodes.length,trainruns:trains.length,edges:newEdges.length,expansions:newExpansion.size,origins:origins.map(n=>n.getBetriebspunktName()),journeys,changed,oldDiscontinuities,newDiscontinuities}));
  });

  it("accepts only the actual departure section of real non-stop chains", () => {
    const nodes=nodeService.getNodes();
    const trains=trainrunService.getTrainruns();
    const [edges,,expansion]=candidate.buildEdges(nodes,nodes,trains,0,trainrunService,16*60);
    const visible=spyOn(trainrunService,"getVisibleTrainruns");
    const seen=new Set<string>();
    let checked=0,forward=0,reverse=0;
    for (const {v1,v2} of edges) {
      if (v1.trainrunId===undefined || !v1.isDeparture || v2.isDeparture || v2.trainrunSectionId===undefined) continue;
      const ids=expansion.get(v2.trainrunSectionId);
      if (!ids || ids.length<2) continue;
      const k=v1.trainrunId+":"+v1.nodeId+":"+v2.trainrunSectionId;
      if (seen.has(k)) continue;
      seen.add(k);
      const backwards=v1.trainrunId<0;
      if (backwards ? reverse>=4 : forward>=4) continue;
      const trId=backwards?-v1.trainrunId-1:v1.trainrunId;
      visible.and.returnValue([trainrunService.getTrainrunFromId(trId)]);
      const first=backwards?ids[ids.length-1]:ids[0];
      const other=backwards?ids[0]:ids[ids.length-1];
      analytics.calculateShortestDistanceNodesFromStartingTrainrunSection(first,v1.nodeId);
      expect(analytics.findAllShortestDistanceNodesSubject.value.some(x=>x.node.getId()===v2.nodeId)).withContext(k).toBeTrue();
      analytics.calculateShortestDistanceNodesFromStartingTrainrunSection(other,v1.nodeId);
      expect(analytics.findAllShortestDistanceNodesSubject.value.some(x=>x.node.getId()===v2.nodeId)).withContext(k).toBeFalse();
      checked++;
      if (backwards) reverse++; else forward++;
      if (forward>=4 && reverse>=4) break;
    }
    expect(forward).toBeGreaterThan(0);
    expect(reverse).toBeGreaterThan(0);
    console.log("MAINTAINER_FIRST_HOPS "+JSON.stringify({checked,forward,reverse}));
  });
});
