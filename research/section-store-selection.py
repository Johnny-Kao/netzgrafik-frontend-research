#!/usr/bin/env python3
"""Selected-render refinement: pass the already computed selection into view keys."""
import sys, subprocess
from pathlib import Path
mode=sys.argv[1]
assert mode in ("filter1615","final","selection")
subprocess.run([sys.executable,"research/section-store-final.py","final" if mode=="selection" else mode],check=True)
base="34ce5f7d8ae02e5f0714b7180fb9379622d572e9"
directory="src/app/view/editor-main-view/data-views/"
O=directory+"trainrunSectionViewObject.ts"
V=directory+"trainrunsections.view.ts"
T=directory+"data.view.spec.ts"
for path in (O,V,T):
    Path(path).write_text(subprocess.check_output(["git","show",f"{base}:{path}"],text=True))
def edit(path,old,new):
    p=Path(path);s=p.read_text()
    assert s.count(old)==1,(path,old,s.count(old))
    p.write_text(s.replace(old,new,1))
if mode=="selection":
    edit(O,'import {TrainrunSection} from "../../../models/trainrunsection.model";','''import {TrainrunSection} from "../../../models/trainrunsection.model";
import {Trainrun} from "../../../models/trainrun.model";''')
    edit(O,'''    readonly trainrunSection: TrainrunSection,
  ) {
    this.key = TrainrunSectionViewObject.generateKey(editorView, trainrunSection);
  }

  static generateKey(editorView: EditorView, d: TrainrunSection): string {
    const selectedTrainrun = editorView.getSelectedTrainrun();
    let connectedTrainIds: number[] = [];
    if (selectedTrainrun !== null) {
      connectedTrainIds = editorView.getConnectedTrainrunIds(selectedTrainrun);
    }
''','''    readonly trainrunSection: TrainrunSection,
    selectedTrainrun?: Trainrun,
    connectedTrainIds?: number[],
  ) {
    this.key = TrainrunSectionViewObject.generateKey(
      editorView, trainrunSection, selectedTrainrun, connectedTrainIds,
    );
  }

  static generateKey(
    editorView: EditorView,
    d: TrainrunSection,
    selectedTrainrun = editorView.getSelectedTrainrun(),
    connectedTrainIds = selectedTrainrun === null ? [] : editorView.getConnectedTrainrunIds(selectedTrainrun),
  ): string {
''')
    edit(V,'''    inputTrainrunSections: TrainrunSection[],
  ): TrainrunSectionViewObject[] {
    const viewTrainrunSectionDataObjects: TrainrunSectionViewObject[] = [];
    inputTrainrunSections.forEach((d: TrainrunSection) => {
      viewTrainrunSectionDataObjects.push(new TrainrunSectionViewObject(editorView, d));
    });''','''    inputTrainrunSections: TrainrunSection[],
    selectedTrainrun = editorView.getSelectedTrainrun(),
    connectedTrainIds = selectedTrainrun === null ? [] : editorView.getConnectedTrainrunIds(selectedTrainrun),
  ): TrainrunSectionViewObject[] {
    const viewTrainrunSectionDataObjects: TrainrunSectionViewObject[] = [];
    inputTrainrunSections.forEach((d: TrainrunSection) => {
      viewTrainrunSectionDataObjects.push(new TrainrunSectionViewObject(
        editorView, d, selectedTrainrun, connectedTrainIds,
      ));
    });''')
    edit(V,'''        this.createViewTrainrunSectionDataObjects(this.editorView, filteredTrainrunSections),''','''        this.createViewTrainrunSectionDataObjects(
          this.editorView, filteredTrainrunSections, selectedTrainrun, connectedTrainIds,
        ),''')
    edit(T,'''  it("TransitionViewObject - 001", () => {''','''  it("reuses the selected trainrun connections when creating section view keys", () => {
    dataService.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
    const sections = trainrunSectionService.getTrainrunSections();
    const selected = sections[0].getTrainrun();
    trainrunService.setTrainrunAsSelected(selected.getId(), false);
    const expected = sections.map((section) => new TrainrunSectionViewObject(editorView, section).key);
    const lookup = spyOn(editorView, "getConnectedTrainrunIds").and.callThrough();
    const connected = editorView.getConnectedTrainrunIds(selected);
    lookup.calls.reset();
    const objects = editorView.trainrunSectionsView.createViewTrainrunSectionDataObjects(
      editorView, sections, selected, connected,
    );
    expect(objects.map((object) => object.key)).toEqual(expected);
    expect(lookup).not.toHaveBeenCalled();
    const next = sections.find((section) => section.getTrainrunId() !== selected.getId()).getTrainrun();
    trainrunService.setTrainrunAsSelected(next.getId(), false);
    const nextExpected = sections.map((section) => new TrainrunSectionViewObject(editorView, section).key);
    lookup.calls.reset();
    const nextObjects = editorView.trainrunSectionsView.createViewTrainrunSectionDataObjects(
      editorView, sections,
    );
    expect(nextObjects.map((object) => object.key)).toEqual(nextExpected);
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it("TransitionViewObject - 001", () => {''')
    subprocess.run(["node_modules/.bin/oxfmt",O,V,T],check=True)
print("SELECTION",mode)
