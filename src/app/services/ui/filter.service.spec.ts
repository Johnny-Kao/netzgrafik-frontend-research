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
import {LabelService} from "../data/label.service";
import {NetzgrafikUnitTesting} from "../../../integration-testing/netzgrafik.unit.testing";
import {FilterService} from "./filter.service";
import {NetzgrafikColoringService} from "../data/netzgrafikColoring.service";
import {FilterSetting} from "../../models/filterSettings.model";
import {Trainrun} from "../../models/trainrun.model";
import {UndoService} from "../data/undo.service";
import {CopyService} from "../data/copy.service";
import {UiInteractionService} from "./ui.interaction.service";
import {LoadPerlenketteService} from "../../perlenkette/service/load-perlenkette.service";
import {OriginDestinationService} from "../analytics/origin-destination/components/origin-destination.service";
import {NetzgrafikDto} from "../../data-structures/business.data.structures";
import dense from "../../../../perf/rendering/datasets/reticulaire.json";

describe("FilterService", () => {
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
  let gotFilterChangedSignal = false;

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
    filterService.filter.subscribe(() => (gotFilterChangedSignal = true));
  });

  it("Filter default all off", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(nodes.length).toBe(5);
    expect(trainrunSections.length).toBe(8);

    nodes.forEach((n: Node) => expect(filterService.checkFilterNode(n)).toBe(true));
    trainrunSections.forEach((ts: TrainrunSection) =>
      expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true),
    );
  });

  function baselineFilter(trainrun: Trainrun): boolean {
    if (filterService.isTemporaryDisableFilteringOfItemsInViewEnabled()) return true;
    const labels = filterService["checkFilterTrainrunLabels"](trainrun.getLabelIds());
    const sections = dataService.getTrainrunSectionsByTrainrunId(trainrun.getId());
    const asymmetric = sections.some((section) => !section.isSymmetric());
    return (
      labels &&
      filterService.isFilterTrainrunFrequencyEnabled(trainrun.getTrainrunFrequency()) &&
      filterService.isFilterTrainrunCategoryEnabled(trainrun.getTrainrunCategory()) &&
      filterService.isFilterTrainrunTimeCategoryEnabled(trainrun.getTrainrunTimeCategory()) &&
      filterService.isFilterDirectionEnabled(trainrun.getDirection()) &&
      filterService.isFilterSymmetryEnabled(!asymmetric)
    );
  }

  it("skips label lookups for trainruns rejected by each cheap filter", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    const train = trainrunService.getTrainruns().find((item) => item.getLabelIds().length > 0);
    expect(train).toBeDefined();
    if (!train) return;
    const initial = filterService.getActiveFilterSetting();
    const lookups = spyOn(labelService, "getLabelsFromIds").and.callThrough();
    const rejectors = [
      () => filterService.disableFilterTrainrunFrequency(train.getTrainrunFrequency()),
      () => filterService.disableFilterTrainrunCategory(train.getTrainrunCategory()),
      () => filterService.disableFilterTrainrunTimeCategory(train.getTrainrunTimeCategory()),
      () => filterService.disableFilterDirection(train.getDirection()),
    ];
    for (const reject of rejectors) {
      filterService.setActiveFilterSetting(initial);
      reject();
      lookups.calls.reset();
      expect(filterService.filterTrainrun(train)).toBeFalse();
      expect(lookups).not.toHaveBeenCalled();
    }
    filterService.setActiveFilterSetting(initial);
    lookups.calls.reset();
    expect(filterService.filterTrainrun(train)).toBe(baselineFilter(train));
    expect(lookups).toHaveBeenCalled();
  });

  function symmetryMode(mode: number) {
    filterService.resetFilterSymmetry();
    if (!(mode & 1)) filterService.disableFilterSymmetry(true);
    if (!(mode & 2)) filterService.disableFilterSymmetry(false);
  }

  it("preserves the original predicate across 256 combined filter configurations", () => {
    dataService.loadNetzgrafikDto(JSON.parse(JSON.stringify(dense)) as NetzgrafikDto);
    const trains = trainrunService.getTrainruns();
    const sections = dataService.getTrainrunSections();
    // Ensure both classes exist even if the fixture contains no asymmetric trainrun.
    sections[0].setSourceSymmetry(false);
    const first = trains[0];
    const settings = filterService.getActiveFilterSetting();
    const original = {
      categories: [...settings.filterTrainrunCategory],
      frequencies: [...settings.filterTrainrunFrequency],
      timeCategories: [...settings.filterTrainrunTimeCategory],
      directions: [...settings.filterDirection],
      labels: [...filterService.getFilterTrainrunLabels()],
    };
    let comparisons = 0;
    for (let mask = 0; mask < 64; mask++) {
      settings.filterTrainrunCategory = original.categories.filter(
        (value) => !(mask & 1) || value.id !== first.getTrainrunCategory().id,
      );
      settings.filterTrainrunFrequency = original.frequencies.filter(
        (value) => !(mask & 2) || value.id !== first.getTrainrunFrequency().id,
      );
      settings.filterTrainrunTimeCategory = original.timeCategories.filter(
        (value) => !(mask & 4) || value.id !== first.getTrainrunTimeCategory().id,
      );
      settings.filterDirection = original.directions.filter(
        (value) => !(mask & 8) || value !== first.getDirection(),
      );
      settings.filterTrainrunLabels = mask & 16 ? [...first.getLabelIds()] : original.labels;
      filterService.setActiveFilterSetting(settings);
      for (let mode = 0; mode < 4; mode++) {
        symmetryMode(mode);
        if (mask & 32) filterService.toggleTemporaryDisableFilteringOfItemsInView();
        const expected = trains.map(baselineFilter);
        expect(trains.map((train) => filterService.filterTrainrun(train)))
          .withContext("mask " + mask + ", mode " + mode)
          .toEqual(expected);
        comparisons += trains.length;
        if (mask & 32) filterService.toggleTemporaryDisableFilteringOfItemsInView();
      }
    }
    console.log(
      "FILTER1250_MATRIX",
      JSON.stringify({configurations: 256, trainruns: trains.length, comparisons}),
    );
  });

  it("preserves visible IDs, OD results and native copied DTOs for every symmetry mode", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    trainrunSections.forEach((section) => section.resetSymmetry());
    trainrunSections[0].setSourceSymmetry(false);
    const undo = new UndoService(dataService, trainrunService, filterService);
    const perlenkette = new LoadPerlenketteService(
      trainrunService,
      trainrunSectionService,
      nodeService,
      filterService,
    );
    const ui = new UiInteractionService(
      filterService,
      nodeService,
      noteService,
      baseDataService,
      trainrunSectionService,
      trainrunService,
      netzgrafikColoringService,
      perlenkette,
      dataService,
    );
    const copy = new CopyService(
      dataService,
      trainrunService,
      trainrunSectionService,
      nodeService,
      noteService,
      filterService,
      ui,
      undo,
    );
    const od = new OriginDestinationService(nodeService, dataService, trainrunService);
    const spy = spyOn(filterService, "filterTrainrun").and.callThrough();
    const snapshot = () => ({
      trains: trainrunService.getVisibleTrainruns().map((train) => train.getId()),
      sections: dataService
        .getTrainrunSections()
        .filter((section) => filterService.filterTrainrunsection(section))
        .map((section) => section.getId()),
      nodes: nodeService.getVisibleNodes().map((node) => node.getId()),
      junctions: nodeService.getNodes().map((node) => filterService.isJunctionNode(node)),
      od: od.originDestinationData(),
      copied: copy.copyCurrentVisibleNetzgrafik(),
    });
    try {
      filterService.enableFilterAllEmptyNodes();
      for (let mode = 0; mode < 4; mode++) {
        symmetryMode(mode);
        const before = JSON.stringify(dataService.getNetzgrafikDto());
        spy.and.callFake(baselineFilter);
        const expected = snapshot();
        spy.and.callThrough();
        const actual = snapshot();
        expect(actual)
          .withContext("mode " + mode)
          .toEqual(expected);
        expect(JSON.stringify(dataService.getNetzgrafikDto())).toBe(before);
      }
    } finally {
      copy.ngOnDestroy();
      ui.ngOnDestroy();
      perlenkette.ngOnDestroy();
      undo.ngOnDestroy();
    }
  });

  it("preserves live filtering through edits, deletion, undo and fresh reload", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    trainrunSections.forEach((section) => section.resetSymmetry());
    const section = trainrunSections[0];
    const id = section.getId();
    const trainId = section.getTrainrunId();
    const original = JSON.parse(JSON.stringify(dataService.getNetzgrafikDto())) as NetzgrafikDto;
    const undo = new UndoService(dataService, trainrunService, filterService);
    const compare = () => {
      for (let mode = 0; mode < 4; mode++) {
        symmetryMode(mode);
        const trains = trainrunService.getTrainruns();
        expect(trains.map((train) => filterService.filterTrainrun(train))).toEqual(
          trains.map(baselineFilter),
        );
      }
    };
    try {
      undo.reset(0);
      undo.pushCurrentVersion(true);
      compare();
      section.setTargetSymmetry(false);
      undo.pushCurrentVersion(true);
      compare();
      symmetryMode(2);
      expect(filterService.filterTrainrun(trainrunService.getTrainrunFromId(trainId))).toBeTrue();
      undo.undo();
      symmetryMode(2);
      expect(filterService.filterTrainrun(trainrunService.getTrainrunFromId(trainId))).toBeFalse();
      compare();
      trainrunSectionService.deleteTrainrunSection(id);
      compare();
      dataService.loadNetzgrafikDto(original);
      compare();
      symmetryMode(1);
      expect(filterService.filterTrainrun(trainrunService.getTrainrunFromId(trainId))).toBeTrue();
    } finally {
      undo.ngOnDestroy();
    }
  });

  it("preserves bulk deletion results for every symmetry mode", () => {
    const spy = spyOn(filterService, "filterTrainrun").and.callThrough();
    const load = () => {
      dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
      dataService.getTrainrunSections().forEach((section) => section.resetSymmetry());
      dataService.getTrainrunSections()[0].setAsymmetry();
    };
    for (const visible of [true, false]) {
      for (let mode = 0; mode < 4; mode++) {
        const run = (baseline: boolean) => {
          spy.and.callThrough();
          load();
          symmetryMode(mode);
          if (baseline) spy.and.callFake(baselineFilter);
          if (visible) trainrunSectionService.deleteAllVisibleTrainrunSections();
          else trainrunSectionService.deleteAllNonVisibleTrainrunSections();
          return dataService.getNetzgrafikDto();
        };
        const expected = JSON.parse(JSON.stringify(run(true)));
        expect(JSON.parse(JSON.stringify(run(false))))
          .withContext("visible=" + visible + ", mode=" + mode)
          .toEqual(expected);
      }
    }
  });

  it("compares the old and new filter on the upstream rendering dataset", () => {
    dataService.loadNetzgrafikDto(JSON.parse(JSON.stringify(dense)) as NetzgrafikDto);
    const trains = trainrunService.getTrainruns();
    // Model-level replay of the trainrun filtering invoked for each section.
    const calls = dataService.getTrainrunSections().map((section) => section.getTrainrun());
    const old = (trainrun: Trainrun): boolean => {
      if (filterService.isTemporaryDisableFilteringOfItemsInViewEnabled()) return true;
      const labels = filterService["checkFilterTrainrunLabels"](trainrun.getLabelIds());
      const sections = dataService.getTrainrunSectionsByTrainrunId(trainrun.getId());
      const hasAsymmetricalSection = sections.some((section) => !section.isSymmetric());
      return (
        labels &&
        filterService.isFilterTrainrunFrequencyEnabled(trainrun.getTrainrunFrequency()) &&
        filterService.isFilterTrainrunCategoryEnabled(trainrun.getTrainrunCategory()) &&
        filterService.isFilterTrainrunTimeCategoryEnabled(trainrun.getTrainrunTimeCategory()) &&
        filterService.isFilterDirectionEnabled(trainrun.getDirection()) &&
        filterService.isFilterSymmetryEnabled(!hasAsymmetricalSection)
      );
    };
    const candidate = (trainrun: Trainrun) => filterService.filterTrainrun(trainrun);
    const modes = [
      {name: "both", symmetric: true, asymmetric: true},
      {name: "symmetric", symmetric: true, asymmetric: false},
      {name: "asymmetric", symmetric: false, asymmetric: true},
      {name: "neither", symmetric: false, asymmetric: false},
    ];
    const batch = (fn: (trainrun: Trainrun) => boolean) => {
      let count = 0;
      for (let i = 0; i < 500; i++) {
        for (const train of calls) count += Number(fn(train));
      }
      return count;
    };
    const measure = (fn: (trainrun: Trainrun) => boolean) => {
      const start = performance.now();
      const count = batch(fn);
      return {ms: performance.now() - start, count};
    };
    for (const mode of modes) {
      filterService.resetFilterSymmetry();
      if (!mode.symmetric) filterService.disableFilterSymmetry(true);
      if (!mode.asymmetric) filterService.disableFilterSymmetry(false);
      expect(trains.map(candidate)).toEqual(trains.map(old));
      expect(calls.map(candidate)).toEqual(calls.map(old));
      batch(old);
      batch(candidate);
      const baselineMs: number[] = [];
      const candidateMs: number[] = [];
      for (let trial = 0; trial < 7; trial++) {
        const first = measure(trial % 2 === 0 ? old : candidate);
        const second = measure(trial % 2 === 0 ? candidate : old);
        expect(first.count).toBe(second.count);
        baselineMs.push(trial % 2 === 0 ? first.ms : second.ms);
        candidateMs.push(trial % 2 === 0 ? second.ms : first.ms);
      }
      console.log(
        "FILTER1250_BENCH",
        JSON.stringify({
          mode: mode.name,
          trains: trains.length,
          sections: calls.length,
          baselineMs,
          candidateMs,
        }),
      );
    }
    const lookup = spyOn(dataService, "getTrainrunSectionsByTrainrunId").and.callThrough();
    for (const mode of modes) {
      filterService.resetFilterSymmetry();
      if (!mode.symmetric) filterService.disableFilterSymmetry(true);
      if (!mode.asymmetric) filterService.disableFilterSymmetry(false);
      lookup.calls.reset();
      calls.forEach(old);
      const baselineLookups = lookup.calls.count();
      lookup.calls.reset();
      calls.forEach(candidate);
      const candidateLookups = lookup.calls.count();
      expect(baselineLookups).toBe(calls.length);
      expect(candidateLookups).toBe(mode.symmetric === mode.asymmetric ? 0 : calls.length);
      console.log(
        "FILTER1250_LOOKUPS",
        JSON.stringify({mode: mode.name, baselineLookups, candidateLookups}),
      );
    }
  });

  it("skips section lookups when both or neither symmetry classes are visible", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    const trains = trainrunService.getTrainruns();
    const lookup = spyOn(dataService, "getTrainrunSectionsByTrainrunId").and.callThrough();
    trains.forEach((train) => expect(filterService.filterTrainrun(train)).toBeTrue());
    expect(lookup).not.toHaveBeenCalled();

    filterService.disableFilterSymmetry(true);
    filterService.disableFilterSymmetry(false);
    lookup.calls.reset();
    trains.forEach((train) => expect(filterService.filterTrainrun(train)).toBeFalse());
    expect(lookup).not.toHaveBeenCalled();
  });

  it("skips symmetry lookups for trainruns rejected by another filter", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    const train = trainrunService.getTrainruns()[0];
    filterService.disableFilterTrainrunCategory(train.getTrainrunCategory());
    filterService.disableFilterSymmetry(false);
    const lookup = spyOn(dataService, "getTrainrunSectionsByTrainrunId").and.callThrough();
    expect(filterService.filterTrainrun(train)).toBeFalse();
    expect(lookup).not.toHaveBeenCalled();
  });

  it("uses live section symmetry when exactly one class is visible", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    const train = trainrunSections[0].getTrainrun();
    const sections = dataService.getTrainrunSectionsByTrainrunId(train.getId());
    sections.forEach((section) => section.resetSymmetry());
    filterService.disableFilterSymmetry(false);
    expect(filterService.filterTrainrun(train)).toBeTrue();
    sections[sections.length - 1].setSourceSymmetry(false);
    expect(filterService.filterTrainrun(train)).toBeFalse();
    filterService.enableFilterSymmetry(false);
    filterService.disableFilterSymmetry(true);
    expect(filterService.filterTrainrun(train)).toBeTrue();
    sections[sections.length - 1].resetSymmetry();
    expect(filterService.filterTrainrun(train)).toBeFalse();
    sections[0].setTargetSymmetry(false);
    expect(filterService.filterTrainrun(train)).toBeTrue();
    filterService.toggleTemporaryDisableFilteringOfItemsInView();
    sections[0].resetSymmetry();
    expect(filterService.filterTrainrun(train)).toBeTrue();
  });

  it("Filter Trainrun Category", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);

    filterService.disableFilterTrainrunCategory(dataService.getTrainrunCategory(3));
    filterService.disableFilterTrainrunCategory(dataService.getTrainrunCategory(4));
    trainrunSections.forEach((ts: TrainrunSection) => {
      if (
        ts.getTrainrun().getCategoryShortName() === "RE" ||
        ts.getTrainrun().getCategoryShortName() === "S"
      ) {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(false);
      } else {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true);
      }
    });
  });

  it("Filter Trainrun Frequency", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);

    filterService.disableFilterTrainrunFrequency(dataService.getTrainrunFrequency(3));
    trainrunSections.forEach((ts: TrainrunSection) => {
      if (ts.getTrainrun().getTrainrunFrequency().shortName === "60") {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(false);
      } else {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true);
      }
    });
  });

  it("Filter Trainrun Labels - Sub-Test: 1", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);
    labelGroupService.getLabelGroup(0).enableLogicalFilterOperatorOr();
    filterService.setFilterTrainrunLabels([0]);
    trainrunSections.forEach((ts: TrainrunSection) => {
      if (ts.getTrainrun().getId() === 0) {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(false);
      } else {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true);
      }
    });
  });
  it("Filter Trainrun Labels - Sub-Test: 2", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);
    labelGroupService.getLabelGroup(0).enableLogicalFilterOperatorOr();
    filterService.setFilterTrainrunLabels([1]);
    trainrunSections.forEach((ts: TrainrunSection) => {
      if (ts.getTrainrun().getId() === 1) {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(false);
      } else {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true);
      }
    });
  });
  it("Filter Trainrun Labels - Sub-Test: 3", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);
    labelGroupService.getLabelGroup(0).enableLogicalFilterOperatorOr();
    filterService.setFilterTrainrunLabels([1, 2]);
    trainrunSections.forEach((ts: TrainrunSection) => {
      if ([1, 2].includes(ts.getTrainrun().getId())) {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(false);
      } else {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true);
      }
    });
  });
  it("Filter Trainrun Labels - Sub-Test: 4", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);
    labelGroupService.getLabelGroup(0).enableLogicalFilterOperatorOr();
    filterService.setFilterTrainrunLabels([0, 1, 2]);
    trainrunSections.forEach((ts: TrainrunSection) => {
      if ([0, 1, 2, 3].includes(ts.getTrainrun().getId())) {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(false);
      } else {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true);
      }
    });
  });
  it("Filter Trainrun Labels - Sub-Test: 5", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);
    labelGroupService.getLabelGroup(0).enableLogicalFilterOperatorAnd();
    filterService.setFilterTrainrunLabels([]);
    trainrunSections.forEach((ts: TrainrunSection) => {
      if ([0, 1, 2].includes(ts.getTrainrun().getId())) {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(false);
      } else {
        expect(filterService.filterTrainrun(ts.getTrainrun())).toBe(true);
      }
    });
  });

  it("setFilterTrainrunLabels", () => {
    const ids = [19, 78, 25, 4];
    filterService.setFilterTrainrunLabels(ids);
    expect(filterService.getFilterTrainrunLabels().filter((v) => ids.includes(v)).length).toBe(4);
    filterService.clearFilterTrainrunLabels();
    expect(filterService.getFilterTrainrunLabels().length).toBe(0);
  });

  it("setFilterNodeLabels", () => {
    const ids = [25, 4];
    filterService.setFilterNodeLabels(ids);
    expect(filterService.getFilterNodeLabels().filter((v) => ids.includes(v)).length).toBe(2);
    filterService.clearFilterNodeLabels();
    expect(filterService.getFilterNodeLabels().length).toBe(0);
  });

  it("setTimeDisplayPrecision", () => {
    filterService.setTimeDisplayPrecision(2);
    expect(filterService.getTimeDisplayPrecision()).toBe(2);
    filterService.setTimeDisplayPrecision(undefined);
    expect(filterService.getTimeDisplayPrecision()).toBe(undefined);
    filterService.setTimeDisplayPrecision(null);
    expect(filterService.getTimeDisplayPrecision()).toBe(null);
  });

  it("isAnyFilterActive", () => {
    expect(filterService.isAnyFilterActive()).toBe(false);
  });

  it("enableFilterTrainrunCategory", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);

    const trainrun = trainrunService.getTrainrunFromId(0);
    const category = dataService.getTrainrunCategory(1);

    filterService.disableFilterTrainrunCategory(category);
    expect(filterService.isAnyFilterActive()).toBe(true);
    expect(filterService.isFilterTrainrunCategoryEnabled(category)).toBe(false);
    expect(filterService.filterTrainrun(trainrun)).toBe(false);

    filterService.resetFilterTrainrunCategory();
    expect(filterService.isAnyFilterActive()).toBe(false);

    expect(filterService.filterTrainrun(trainrun)).toBe(true);
  });

  it("enableFilterTrainrunTimeCategory", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);

    const trainrun = trainrunService.getTrainrunFromId(0);
    const trainrunTimeCategory = dataService.getTrainrunTimeCategory(0);

    filterService.disableFilterTrainrunTimeCategory(trainrunTimeCategory);
    expect(filterService.isFilterTrainrunTimeCategoryEnabled(trainrunTimeCategory)).toBe(false);
    expect(filterService.isAnyFilterActive()).toBe(true);
    expect(filterService.filterTrainrun(trainrun)).toBe(false);

    filterService.resetFilterTrainrunTimeCategory();
    expect(filterService.isAnyFilterActive()).toBe(false);

    expect(filterService.filterTrainrun(trainrun)).toBe(true);
  });

  it("enableFilterTrainrunFrequency", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    expect(trainrunSections.length).toBe(8);

    const trainrun = trainrunService.getTrainrunFromId(0);
    const frequency = dataService.getTrainrunFrequency(3);

    filterService.disableFilterTrainrunFrequency(frequency);
    expect(filterService.isFilterTrainrunFrequencyEnabled(frequency)).toBe(false);
    expect(filterService.isAnyFilterActive()).toBe(true);
    expect(filterService.filterTrainrun(trainrun)).toBe(false);

    filterService.resetFilterTrainrunFrequency();
    expect(filterService.isAnyFilterActive()).toBe(false);

    expect(filterService.filterTrainrun(trainrun)).toBe(true);
  });

  it("filterChanged", () => {
    gotFilterChangedSignal = false;
    expect(gotFilterChangedSignal).toBe(false);
    filterService.filterChanged();
    expect(gotFilterChangedSignal).toBe(true);
  });

  it("enableFilterArrivalDepartureTime", () => {
    expect(filterService.isFilterArrivalDepartureTimeEnabled()).toBe(true);
    filterService.disableFilterArrivalDepartureTime();
    expect(filterService.isFilterArrivalDepartureTimeEnabled()).toBe(false);
    filterService.enableFilterArrivalDepartureTime();
    expect(filterService.isFilterArrivalDepartureTimeEnabled()).toBe(true);
  });

  it("enableFilterTravelTime", () => {
    expect(filterService.isFilterTravelTimeEnabled()).toBe(true);
    filterService.disableFilterTravelTime();
    expect(filterService.isFilterTravelTimeEnabled()).toBe(false);
    filterService.enableFilterTravelTime();
    expect(filterService.isFilterTravelTimeEnabled()).toBe(true);
  });

  it("enableFilterShowNonStopTime", () => {
    expect(filterService.isFilterShowNonStopTimeEnabled()).toBe(true);
    filterService.disableFilterShowNonStopTime();
    expect(filterService.isFilterShowNonStopTimeEnabled()).toBe(false);
    filterService.enableFilterShowNonStopTime();
    expect(filterService.isFilterShowNonStopTimeEnabled()).toBe(true);
  });

  it("enableFilterTrainrunName", () => {
    expect(filterService.isFilterTrainrunNameEnabled()).toBe(true);
    filterService.disableFilterTrainrunName();
    expect(filterService.isFilterTrainrunNameEnabled()).toBe(false);
    filterService.enableFilterTrainrunName();
    expect(filterService.isFilterTrainrunNameEnabled()).toBe(true);
  });

  it("enableFilterConnections", () => {
    expect(filterService.isFilterConnectionsEnabled()).toBe(true);
    filterService.disableFilterConnections();
    expect(filterService.isFilterConnectionsEnabled()).toBe(false);
    filterService.enableFilterConnections();
    expect(filterService.isFilterConnectionsEnabled()).toBe(true);
  });

  it("checkFilterNodeLabels", () => {
    filterService.clearFilterNodeLabels();
    filterService.clearFilterTrainrunLabels();
    filterService.resetFilterTrainrunTimeCategory();
    filterService.resetFilterTrainrunFrequency();
    filterService.resetFilterTrainrunFrequency();
    expect(filterService.isAnyFilterActive()).toBe(false);
  });

  it("checkFilterNodeLabels", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());

    filterService.setFilterNodeLabels([3]);
    nodes.forEach((n: Node) => {
      if (n.getId() === 0) {
        expect(filterService.checkFilterNode(n)).toBe(false);
      } else {
        expect(filterService.checkFilterNode(n)).toBe(true);
      }
    });

    filterService.setFilterNodeLabels([3, 4]);
    nodes.forEach((n: Node) => {
      if ([0, 1].includes(n.getId())) {
        expect(filterService.checkFilterNode(n)).toBe(false);
      } else {
        expect(filterService.checkFilterNode(n)).toBe(true);
      }
    });
  });

  it("FilterSetting - copy test 001", () => {
    filterService.resetFiltering();
    const defaultFilterSettings = filterService.getActiveFilterSetting();
    const defaultData = defaultFilterSettings.getDto();
    const copiedFS = defaultFilterSettings.copy();
    const copiedData = copiedFS.getDto();
    copiedData.id = defaultData.id;
    expect(JSON.stringify(defaultData)).toBe(JSON.stringify(copiedData));
  });

  it("FilterSetting - copy test 002", () => {
    filterService.resetFiltering();
    const defaultFilterSettings = filterService.getActiveFilterSetting();
    const copiedFS = defaultFilterSettings.copy();
    copiedFS.id = defaultFilterSettings.id;
    expect(defaultFilterSettings.areFilteringAttributesEqual(copiedFS)).toBe(true);
    copiedFS.description = "description changed **";
    expect(defaultFilterSettings.areFilteringAttributesEqual(copiedFS)).toBe(false);
  });

  it("FilterSetting - copy test 002", () => {
    filterService.resetFiltering();
    const defaultFilterSettings = filterService.getActiveFilterSetting();
    const copiedFS = defaultFilterSettings.copy();
    copiedFS.id = copiedFS.id + 10;
    new FilterSetting(copiedFS.getDto());
    expect(new FilterSetting().id).toBe(copiedFS.id + 1);
  });

  it("FilterSetting - copy test 002", () => {
    filterService.resetFiltering();
    const defaultFilterSettings = filterService.getActiveFilterSetting();
    const copiedFS = defaultFilterSettings.copy();
    defaultFilterSettings.copyFilteringAttributes(copiedFS);
    copiedFS.id = defaultFilterSettings.id;
    expect(defaultFilterSettings.areFilteringAttributesEqual(copiedFS)).toBe(true);
  });

  it("FilterService.deleteClearFilterSetting", () => {
    filterService.resetFiltering();
    const fs: FilterSetting = filterService.saveAsNewFilterSetting();
    filterService.saveAsNewFilterSetting();
    expect(
      filterService.getFilterSettings().find((f: FilterSetting) => f.id === fs.id) !== undefined,
    ).toBe(true);
    filterService.deleteClearFilterSetting(fs);
    expect(
      filterService.getFilterSettings().find((f: FilterSetting) => f.id === fs.id) !== undefined,
    ).toBe(false);
  });

  it("filterService.isActiveFilterSettingEqual", () => {
    filterService.resetFiltering();
    const fs: FilterSetting = filterService.saveAsNewFilterSetting();
    expect(filterService.isActiveFilterSettingEqual(fs.id)).toBe(false);
    filterService.saveFilterSetting(fs);
    expect(filterService.isActiveFilterSettingEqual(fs.id)).toBe(true);
    filterService.saveAsNewFilterSetting();
    expect(filterService.isActiveFilterSettingEqual(fs.id)).toBe(false);
  });

  it("filterService.isActiveFilterSettingEqual - 001", () => {
    filterService.resetFiltering();
    const fs = filterService.saveAsNewFilterSetting();
    const fsId = filterService.getActiveFilterSettingId();
    fs.name = "Filter";
    expect(filterService.isActiveFilterSettingEqual(fsId)).toBe(true);
    filterService.enableFilterAllEmptyNodes();
    expect(filterService.isActiveFilterSettingEqual(fsId)).toBe(false);
  });

  it("filterService.setFilterSettings", () => {
    filterService.resetFiltering();
    expect(filterService.getFilterSettings().length).toBe(0);
    filterService.setFilterSettings([new FilterSetting()]);
    expect(filterService.getFilterSettings().length).toBe(1);
    filterService.setFilterSettings([new FilterSetting(), new FilterSetting()]);
    expect(filterService.getFilterSettings().length).toBe(2);
  });

  it("filterService.deleteFilterSetting - 001", () => {
    filterService.resetFiltering();
    expect(filterService.getFilterSettings().length).toBe(0);
    filterService.setFilterSettings([new FilterSetting(), new FilterSetting()]);
    expect(filterService.getFilterSettings().length).toBe(2);
    filterService.deleteFilterSetting(filterService.getFilterSettings()[1].id);
    expect(filterService.getFilterSettings().length).toBe(1);
  });

  it("filterService.deleteFilterSetting - 002", () => {
    filterService.resetFiltering();
    expect(filterService.getFilterSettings().length).toBe(0);
    filterService.deleteFilterSetting(0);
    expect(filterService.getFilterSettings().length).toBe(0);
  });

  it("filterService.deleteFilterSetting - 003", () => {
    filterService.resetFiltering();
    filterService.setFilterSettings([new FilterSetting()]);
    expect(filterService.getFilterSettings().length).toBe(1);
    filterService.deleteFilterSetting(filterService.getFilterSettings()[0].id);
    expect(filterService.getFilterSettings().length).toBe(0);
  });
});
