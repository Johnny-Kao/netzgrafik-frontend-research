import {DataService} from "../app/services/data/data.service";
import {NodeService} from "../app/services/data/node.service";
import {ResourceService} from "../app/services/data/resource.service";
import {TrainrunService} from "../app/services/data/trainrun.service";
import {TrainrunSectionService} from "../app/services/data/trainrunsection.service";
import {BaseDataService} from "../app/services/data/basedata.service";
import {NoteService} from "../app/services/data/note.service";
import {LogService} from "../app/logger/log.service";
import {LogPublishersService} from "../app/logger/log.publishers.service";
import {LabelGroupService} from "../app/services/data/labelgroup.service";
import {LabelService} from "../app/services/data/label.service";
import {FilterService} from "../app/services/ui/filter.service";
import {NetzgrafikColoringService} from "../app/services/data/netzgrafikColoring.service";
import {NetzgrafikDto} from "../app/data-structures/business.data.structures";
import {TrainrunSection} from "../app/models/trainrunsection.model";
import demo from "../app/sample-netzgrafik/netzgrafik_demo_standalone_github.json";
import small from "../app/sample-netzgrafik/Demo_OL_LZ.json";
import maintainer from "./section-store-1421-maintainer.json";

const create = () => {
  const resource = new ResourceService();
  const labelGroup = new LabelGroupService();
  const label = new LabelService(labelGroup);
  const filter = new FilterService(label, labelGroup);
  const train = new TrainrunService(new LogService(new LogPublishersService()), label, filter);
  const section = new TrainrunSectionService(train, filter);
  const node = new NodeService(resource, train, section, label, filter);
  const data = new DataService(resource, node, section, train, new BaseDataService(),
    new NoteService(label, filter), label, labelGroup, filter, new NetzgrafikColoringService());
  return {data, train, section, filter, node};
};

const emit = (kind: string, dataset: string, name: string, value: unknown) =>
  console.log("SECTION1421 " + JSON.stringify({kind, dataset, name, value}));
const ids = (sections: TrainrunSection[]) => sections.map((s) => s.getId());
const digest = (input: unknown) => {
  const text = JSON.stringify(input);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
};
const median = (values: number[]) => [...values].sort((a,b) => a-b)[Math.floor(values.length/2)];
let sink = 0;
const time = (dataset: string, name: string, operations: number, fn: () => number, repeats = 5) => {
  sink ^= fn();
  const samples: number[] = [];
  for (let i=0; i<repeats; i++) {
    const start = performance.now();
    sink ^= fn();
    samples.push(performance.now()-start);
  }
  emit("BENCH", dataset, name, {operations, samples, median: median(samples)});
};
const verify = (dataset: string, phase: string, service: TrainrunSectionService,
  expected: TrainrunSection[], groupIds: number[]) => {
  const actual = service.getTrainrunSections();
  const sortedIds = (a: TrainrunSection[]) => ids(a).sort((x,y)=>x-y);
  expect(sortedIds(actual)).withContext(dataset + ":" + phase + ":membership").toEqual(sortedIds(expected));
  expect(expected.every(s => service.getTrainrunSectionFromId(s.getId()) === s))
    .withContext(dataset + ":" + phase + ":identity").toBeTrue();
  expect(service.getTrainrunSectionFromId(-99999999)).toBeUndefined();
  expect(service.getAllTrainrunSectionsForTrainrun(-99999999)).toEqual([]);
  for (const id of groupIds) {
    const group = service.getAllTrainrunSectionsForTrainrun(id);
    expect(sortedIds(group)).withContext(dataset + ":" + phase + ":group:" + id)
      .toEqual(sortedIds(expected.filter(s => s.getTrainrunId() === id)));
    group.pop();
    expect(sortedIds(service.getAllTrainrunSectionsForTrainrun(id)))
      .toEqual(sortedIds(expected.filter(s => s.getTrainrunId() === id)));
  }
  const pairs = actual.map(s => [s.getId(),s.getTrainrunId()]);
  emit("STATE", dataset, phase, digest([...pairs].sort((a,b)=>a[0]-b[0])));
  emit("ORDER", dataset, phase, {
    global: digest(ids(actual)),
    groups: digest(groupIds.map(id => ids(service.getAllTrainrunSectionsForTrainrun(id)))),
    matchesInput: ids(actual).every((id,i)=>id===expected[i]?.getId()),
  });
};
const reads = (dataset: string, s: TrainrunSectionService, groups: number[]) => {
  const keys = ids(s.getTrainrunSections()).sort((a,b)=>a-b);
  const loops = 16384;
  time(dataset,"group-lookup",loops,()=>{
    let n=0;
    for(let i=0;i<loops;i++) n += s.getAllTrainrunSectionsForTrainrun(groups[(i*17)%groups.length]).length;
    return n;
  });
  time(dataset,"section-lookup",loops,()=>{
    let n=0;
    for(let i=0;i<loops;i++) n += s.getTrainrunSectionFromId(keys[(i*17)%keys.length]).getId();
    return n;
  });
  time(dataset,"iterate-all",256,()=>{
    let n=0;
    for(let i=0;i<256;i++) for(const item of s.getTrainrunSections()) n += item.getId();
    return n;
  });
};

describe("section store #1421 research", () => {
  for (const [name, source] of [["small",small],["demo",demo],["maintainer",maintainer]] as const) {
    it("real dataset "+name, () => {
      const dto = source as NetzgrafikDto;
      const {data,train,section,filter,node} = create();
      // Real native load, including migrations, topology and reference initialization.
      time(name,"native-load",1,()=>{
        data.loadNetzgrafikDto(structuredClone(dto));
        return section.getTrainrunSections().length;
      },3);
      const groupIds = train.getTrainruns().map(t=>t.getId()).sort((a,b)=>a-b);
      const sectionsById = new Map(section.getTrainrunSections().map(s=>[s.getId(),s]));
      const expected = dto.trainrunSections.map(d=>sectionsById.get(d.id)!);
      expect(expected.every(s=>s!==undefined)).toBeTrue();
      emit("SIZE", name,"initial",{sections:expected.length,trainruns:groupIds.length});
      verify(name,"native",section,expected,groupIds);
      emit("STATE",name,"native-dtos",digest([...section.getDtos()].sort((a,b)=>a.id-b.id)));
      reads(name,section,groupIds);
      const trains = train.getTrainruns();
      filter.resetFilterSymmetry();
      time(name,"filter-default",128*trains.length,()=>{
        let n=0; for(let i=0;i<128;i++) for(const t of trains) n+=Number(filter.filterTrainrun(t));
        return n;
      });
      filter.disableFilterSymmetry(false);
      time(name,"filter-single",128*trains.length,()=>{
        let n=0; for(let i=0;i<128;i++) for(const t of trains) n+=Number(filter.filterTrainrun(t));
        return n;
      });
      filter.resetFilterSymmetry();
      // Actual filter entry points used for graph rendering, with no browser rendering claim.
      const nativeSections=section.getTrainrunSections();
      const nativeNodes=node.nodesStore.nodes;
      const batch = <T>(read:()=>T):T => {
        const scoped=(filter as FilterService & {withTrainrunFilterBatch?: (f:()=>T)=>T}).withTrainrunFilterBatch;
        return scoped ? scoped.call(filter,read) : read();
      };
      for (const setting of ["default","symmetric","asymmetric","neither"]) {
        filter.resetFilterSymmetry();
        if (setting==="symmetric" || setting==="neither") filter.disableFilterSymmetry(false);
        if (setting==="asymmetric" || setting==="neither") filter.disableFilterSymmetry(true);
        const read = () => {
          const acceptedSections=nativeSections.filter(s=>filter.filterTrainrunsection(s)).map(s=>s.getId());
          const acceptedNodes=nativeNodes.filter(n=>filter.filterNode(n)).map(n=>n.getId());
          const acceptedTrains=trains.filter(t=>filter.filterTrainrun(t)).map(t=>t.getId());
          return [acceptedSections,acceptedNodes,acceptedTrains];
        };
        emit("STATE",name,"filter-visible-"+setting,digest(batch(read)));
        time(name,"render-filter-"+setting,32*(nativeSections.length+nativeNodes.length),()=>{
          let n=0;
          for(let i=0;i<32;i++) {
            n+=batch(()=>{
              let count=0;
              for(const s of nativeSections) count+=Number(filter.filterTrainrunsection(s));
              return count;
            });
            n+=batch(()=>{
              let count=0;
              for(const node of nativeNodes) count+=Number(filter.filterNode(node));
              return count;
            });
          }
          return n;
        });
      }
      filter.resetFilterSymmetry();
      // Input order is observable in DTOs and selection; reverse actual valid fixture order.
      const reversed = structuredClone(dto);
      reversed.trainrunSections.reverse();
      data.loadNetzgrafikDto(reversed);
      const loaded = new Map(section.getTrainrunSections().map(s=>[s.getId(),s]));
      verify(name,"reverse-input",section,reversed.trainrunSections.map(d=>loaded.get(d.id)!),groupIds);
      emit("STATE",name,"reverse-dtos",digest([...section.getDtos()].sort((a,b)=>a.id-b.id)));
    },120000);
  }
  for (const size of [1024,4096]) {
    it("store-level stress "+size, () => {
      const name = "stress-"+size;
      const dto = maintainer as NetzgrafikDto;
      const {data,train,section} = create();
      data.loadNetzgrafikDto(structuredClone(dto));
      const trains = train.getTrainruns();
      const groups = trains.map(t=>t.getId()).sort((a,b)=>a-b);
      // Synthetic store rows with actual model DTO shape, not a valid expanded railway topology.
      const rows = Array.from({length:size},(_,i)=>({
        ...structuredClone(dto.trainrunSections[i%dto.trainrunSections.length]),
        id:100000+(i*17)%size,
        trainrunId:groups[(i*13)%groups.length],
      }));
      time(name,"store-load",size,()=>{
        section.setTrainrunSectionsDataAndValidate(rows.map(d=>structuredClone(d)));
        return section.getTrainrunSections().length;
      },3);
      const actual = new Map(section.getTrainrunSections().map(s=>[s.getId(),s]));
      const expected = rows.map(d=>actual.get(d.id)!);
      expect(expected.every(s=>s!==undefined)).toBeTrue();
      verify(name,"load",section,expected,groups);
      time(name,"reference-init",size,()=>{
        for(const s of expected) section.updateTrainrunReference(s,train.getTrainrunFromId(s.getTrainrunId()));
        return expected.length;
      },3);
      reads(name,section,groups);
      const moving = expected.slice(0,64);
      const original = moving.map(s=>train.getTrainrunFromId(s.getTrainrunId()));
      const targets = original.map(t=>trains.find(x=>x.getId()!==t.getId())!);
      time(name,"reassign-restore",moving.length*2,()=>{
        moving.forEach((s,i)=>section.updateTrainrunReference(s,targets[i]));
        moving.forEach((s,i)=>section.updateTrainrunReference(s,original[i]));
        return moving.length;
      },3);
      verify(name,"restored",section,expected,groups);
      moving.forEach((s,i)=>section.updateTrainrunReference(s,targets[i]));
      verify(name,"reassigned",section,expected,groups);
      moving.forEach((s,i)=>section.updateTrainrunReference(s,original[i]));
      const add = Array.from({length:32},(_,i)=>new TrainrunSection({
        ...structuredClone(rows[i]),id:200000+i
      }));
      add.forEach(s=>section.updateTrainrunReference(s,train.getTrainrunFromId(s.getTrainrunId())));
      time(name,"add-remove",add.length*2,()=>{
        add.forEach(s=>section["addSection"](s));
        add.forEach(s=>section["removeSection"](s));
        return add.length;
      },3);
      add.forEach(s=>section["addSection"](s));
      verify(name,"added",section,[...expected,...add],groups);
      add.forEach(s=>section["removeSection"](s));
      verify(name,"removed",section,expected,groups);
      const memory = (performance as unknown as {memory?:{usedJSHeapSize:number,totalJSHeapSize:number}}).memory;
      emit("RESOURCE",name,"heap-observation",memory ? {used:memory.usedJSHeapSize,total:memory.totalJSHeapSize} : null);
    },120000);
  }
  it("keep benchmark result observable",()=>expect(Number.isFinite(sink)).toBeTrue());
});
