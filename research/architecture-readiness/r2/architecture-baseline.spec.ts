// Research-only probe: copied into src/app/services/ui at the pinned upstream revision.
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
import {FilterService} from "./filter.service";
import {NetzgrafikColoringService} from "../data/netzgrafikColoring.service";
import {LoadPerlenketteService} from "../../perlenkette/service/load-perlenkette.service";
import {UiInteractionService} from "./ui.interaction.service";
import {ViewportCullService} from "./viewport.cull.service";
import {UndoService} from "../data/undo.service";
import {AutoSaveService} from "../data/auto-save.service";
import {NetzgrafikUnitTesting} from "../../../integration-testing/netzgrafik.unit.testing";
import {Observable, Subscription} from "rxjs";

describe("R2 architecture baseline (real services, no mounted editor)", () => {
  it("records notifications, selected-chain rebuilds and snapshot work", async () => {
    const base = new BaseDataService();
    const resource = new ResourceService();
    const groups = new LabelGroupService();
    const labels = new LabelService(groups);
    const filter = new FilterService(labels, groups);
    const train = new TrainrunService(new LogService(new LogPublishersService()), labels, filter);
    const section = new TrainrunSectionService(train, filter);
    const node = new NodeService(resource, train, section, labels, filter);
    const note = new NoteService(labels, filter);
    const coloring = new NetzgrafikColoringService();
    const data = new DataService(resource, node, section, train, base, note, labels, groups, filter, coloring);
    const pk = new LoadPerlenketteService(train, section, node, filter);
    const ui = new UiInteractionService(filter, node, note, base, section, train, coloring, pk, data);
    const cull = new ViewportCullService(ui, node, note, section);
    const undo = new UndoService(data, train, filter);
    const autosave = new AutoSaveService(data);
    const subscriptions: Subscription[] = [];
    const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
    try {
      data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
      autosave.reset();
      await wait(380);
      const dto = spyOn(data, "getNetzgrafikDto").and.callThrough();
      const render = spyOn(pk, "render").and.callThrough();
      const project = spyOn<any>(pk, "getPerlenketteTrainrun").and.callThrough();
      const push = spyOn(undo, "pushCurrentVersion").and.callThrough();
      const counts: Record<string, number> = {};
      const streams: Record<string, Observable<unknown>> = {
        nodes: node.nodes, connections: node.connections, transitions: node.transitions,
        notes: note.notes, sections: section.trainrunSections, trainruns: train.trainruns,
        filter: filter.filter, pkOutput: pk.getPerlenketteData(),
        changesDebounced: data.getNetzgrafikChangesObservable(10),
        trainOperations: train.operation, sectionOperations: section.operation,
        nodeOperations: node.operation, noteOperations: note.operation, filterOperations: filter.operation,
      };
      let order: string[] = [];
      for (const [name, stream] of Object.entries(streams)) {
        subscriptions.push(stream.subscribe(() => {
          counts[name] = (counts[name] || 0) + 1;
          order.push(name);
        }));
      }
      await wait(30);
      const measure = async (name: string, action: () => void) => {
        const before = JSON.stringify(data.getNetzgrafikDto());
        for (const key of Object.keys(streams)) counts[key] = 0;
        order = [];
        dto.calls.reset(); render.calls.reset(); project.calls.reset(); push.calls.reset();
        const start = performance.now();
        action();
        const syncMs = performance.now() - start;
        await wait(380);
        const result = {name, counts: {...counts}, order: [...order],
          perlenketteRenderCalls: render.calls.count(), perlenketteBuilds: project.calls.count(),
          dtoCalls: dto.calls.count(), undoPushCalls: push.calls.count(),
          syncMs, dtoUnchanged: before === JSON.stringify(data.getNetzgrafikDto())};
        console.log("R2_METRIC " + JSON.stringify(result));
        return result;
      };
      const target = section.getTrainrunSections()[0];
      expect(target).toBeDefined();
      train.unselectAllTrainruns();
      await wait(380);
      const empty = await measure("viewport_unselected", () => cull.onViewportChangeUpdateRendering(true));
      expect(empty.counts.nodes).toBe(2);
      expect(empty.counts.connections).toBe(1);
      expect(empty.counts.transitions).toBe(1);
      expect(empty.counts.notes).toBe(1);
      expect(empty.counts.sections).toBe(1);
      expect(empty.perlenketteRenderCalls).toBe(5);
      expect(empty.perlenketteBuilds).toBe(0);
      expect(empty.dtoUnchanged).toBeTrue();
      await measure("select_trainrun_and_section", () => {
        train.setTrainrunAsSelected(target.getTrainrunId());
        section.setTrainrunSectionAsSelected(target.getId());
      });
      const selected = await measure("viewport_selected", () => cull.onViewportChangeUpdateRendering(true));
      expect(selected.perlenketteRenderCalls).toBe(5);
      expect(selected.perlenketteBuilds).toBe(5);
      expect(selected.dtoUnchanged).toBeTrue();
      await measure("viewport_selected_undo_ignore", () => {
        undo.setIgnoreNextPushCurrentVersionCall();
        cull.onViewportChangeUpdateRendering(true);
      });
      await measure("two_viewport_refreshes_same_task", () => {
        cull.onViewportChangeUpdateRendering(true);
        cull.onViewportChangeUpdateRendering(true);
      });
      await measure("direction_arrow_filter_toggle", () => {
        if (filter.isFilterDirectionArrowsEnabled()) filter.disableFilterDirectionArrows();
        else filter.enableFilterDirectionArrows();
      });
      await measure("section_stop_count_edit", () => {
        section.updateTrainrunSectionNumberOfStops(target, (target.getNumberOfStops() || 0) + 1);
      });
      // Separate timed loop: no DOM/editor, small native fixture, instrumentation enabled.
      const samples: number[] = [];
      for (let i = 0; i < 30; i++) {
        const t = performance.now();
        cull.onViewportChangeUpdateRendering(true);
        samples.push(performance.now() - t);
      }
      samples.sort((a, b) => a - b);
      console.log("R2_TIMING " + JSON.stringify({scenario: "viewport_selected_service_only",
        n: samples.length, p50ms: samples[Math.ceil(samples.length * .5) - 1],
        p95ms: samples[Math.ceil(samples.length * .95) - 1],
        nodes: node.getNodes().length, sections: section.getTrainrunSections().length,
        browser: navigator.userAgent, heap: (performance as any).memory?.usedJSHeapSize ?? null}));
      await wait(380);
    } finally {
      subscriptions.forEach(s => s.unsubscribe());
      autosave.ngOnDestroy();
      undo.ngOnDestroy();
      cull.ngOnDestroy();
      ui.ngOnDestroy();
      pk.ngOnDestroy();
      section.ngOnDestroy();
    }
  }, 20000);
});
