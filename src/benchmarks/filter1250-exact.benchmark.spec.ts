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
import {LabelRef, NetzgrafikDto} from "../app/data-structures/business.data.structures";
import dense from "../../perf/rendering/datasets/reticulaire.json";
import demo from "../app/sample-netzgrafik/netzgrafik_demo_standalone_github.json";

describe("Filter 1250 exact production benchmark", () => {
  for (const [name, fixture] of [
    ["dense", dense],
    ["demo", demo],
  ] as const) {
    it("measures native filtering on " + name, () => {
      const log = new LogService(new LogPublishersService());
      const groups = new LabelGroupService();
      const labels = new LabelService(groups);
      const filters = new FilterService(labels, groups);
      const trains = new TrainrunService(log, labels, filters);
      const sections = new TrainrunSectionService(trains, filters);
      const resource = new ResourceService();
      const nodes = new NodeService(resource, trains, sections, labels, filters);
      const data = new DataService(
        resource,
        nodes,
        sections,
        trains,
        new BaseDataService(),
        new NoteService(labels, filters),
        labels,
        groups,
        filters,
        new NetzgrafikColoringService(),
      );
      try {
        data.loadNetzgrafikDto(JSON.parse(JSON.stringify(fixture)) as NetzgrafikDto);
        const all = data.getTrainrunSections();
        const calls = all.map((section) => section.getTrainrun());
        all[0].setSourceSymmetry(false);
        const configure = (mode: number, excluded: boolean) => {
          filters.resetFilterSymmetry();
          filters.resetFilterTrainrunCategory();
          if (!(mode & 1)) filters.disableFilterSymmetry(true);
          if (!(mode & 2)) filters.disableFilterSymmetry(false);
          if (excluded) filters.disableFilterTrainrunCategory(calls[0].getTrainrunCategory());
        };
        for (const profile of ["native", "tagged-allow", "tagged-reject"]) {
          if (profile !== "native") {
            const group = groups.getDefaultLabelGroup(LabelRef.Trainrun);
            group.enableLogicalFilterOperatorOr();
            const a = labels.getOrCreateLabel("filter-order-A", LabelRef.Trainrun).getId();
            const b = labels.getOrCreateLabel("filter-order-B", LabelRef.Trainrun).getId();
            trains.getTrainruns().forEach((train, index) => train.setLabelIds([index % 2 ? a : b]));
            filters.setFilterTrainrunLabels(profile === "tagged-reject" ? [a] : []);
          }
          for (const excluded of [false, true]) {
            for (let mode = 0; mode < 4; mode++) {
              configure(mode, excluded);
              const output = calls.map((train) => filters.filterTrainrun(train));
              const batch = () => {
                let count = 0;
                for (let i = 0; i < 250; i++) {
                  for (const train of calls) count += Number(filters.filterTrainrun(train));
                }
                return count;
              };
              batch();
              batch();
              const samples: number[] = [];
              const expected = 250 * output.filter(Boolean).length;
              for (let trial = 0; trial < 5; trial++) {
                const start = performance.now();
                const count = batch();
                samples.push(performance.now() - start);
                expect(count).toBe(expected);
              }
              console.log(
                "FILTER1250_EXACT",
                JSON.stringify({
                  name: name + "-" + profile,
                  mode,
                  excluded,
                  trainruns: trains.getTrainruns().length,
                  sections: calls.length,
                  calls: calls.length * 250,
                  visible: output.map((v) => Number(v)).join(""),
                  samples,
                }),
              );
            }
          }
        }
      } finally {
        data.ngOnDestroy();
        filters.ngOnDestroy();
      }
    });
  }
});
