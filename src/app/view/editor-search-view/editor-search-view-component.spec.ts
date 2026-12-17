import {provideHttpClient} from "@angular/common/http";
import {ComponentFixture, TestBed} from "@angular/core/testing";
import {ReactiveFormsModule} from "@angular/forms";
import {SbbAutocompleteModule} from "@sbb-esta/angular/autocomplete";
import {SbbInputModule} from "@sbb-esta/angular/input";
import {SbbSearchModule} from "@sbb-esta/angular/search";
import {EMPTY} from "rxjs";
import {TranslatePipe} from "../../core/i18n/translate.pipe";
import {I18nService} from "../../core/i18n/i18n.service";
import {Node} from "../../models/node.model";
import {Trainrun} from "../../models/trainrun.model";
import {NodeService} from "../../services/data/node.service";
import {TrainrunService} from "../../services/data/trainrun.service";
import {TrainrunSectionService} from "../../services/data/trainrunsection.service";
import {FilterService} from "../../services/ui/filter.service";
import {UiInteractionService} from "../../services/ui/ui.interaction.service";
import {EditorNodeSearchViewComponent} from "./editor-node-search-view-component/editor-node-search-view-component";
import {EditorTrainrunSearchViewComponent} from "./editor-trainrun-search-view-component/editor-trainrun-search-view-component";

describe("Search view layout", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        EditorNodeSearchViewComponent,
        EditorTrainrunSearchViewComponent,
        TranslatePipe,
      ],
      imports: [ReactiveFormsModule, SbbAutocompleteModule, SbbInputModule, SbbSearchModule],
      providers: [
        provideHttpClient(),
        {provide: I18nService, useValue: {translate: (key: string) => key}},
        {provide: NodeService, useValue: {getNodes: (): Node[] => [], nodes: EMPTY}},
        {
          provide: TrainrunService,
          useValue: {getTrainruns: (): Trainrun[] => [], trainruns: EMPTY},
        },
        {provide: TrainrunSectionService, useValue: {trainrunSections: EMPTY}},
        {provide: FilterService, useValue: {filter: EMPTY}},
        {provide: UiInteractionService, useValue: {}},
      ],
    }).compileComponents();
  });

  function expectSearchToFit(fixture: ComponentFixture<unknown>): void {
    try {
      const host = fixture.nativeElement as HTMLElement;
      host.style.width = "120px";
      fixture.detectChanges();

      const search = host.querySelector<HTMLElement>("sbb-search")!;
      const input = search.querySelector<HTMLInputElement>("input")!;
      const button = search.querySelector<HTMLButtonElement>("button")!;
      const bounds = search.getBoundingClientRect();

      expect(bounds.width).toBeGreaterThan(0);
      expect(input.getBoundingClientRect().width).toBeGreaterThan(0);
      expect(input.getBoundingClientRect().right).toBeLessThanOrEqual(bounds.right + 1);
      expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(bounds.right + 1);
    } finally {
      fixture.destroy();
    }
  }

  it("fits the node search input and button in a narrow panel", () => {
    expectSearchToFit(TestBed.createComponent(EditorNodeSearchViewComponent));
  });

  it("fits the trainrun search input and button in a narrow panel", () => {
    expectSearchToFit(TestBed.createComponent(EditorTrainrunSearchViewComponent));
  });
});
