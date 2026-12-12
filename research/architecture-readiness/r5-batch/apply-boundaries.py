"""Independent research-only candidates. Run after parameter patch when requested."""
from pathlib import Path
import sys
def edit(path, replacements):
    p=Path(path)
    s=p.read_text()
    for old,new in replacements:
        if s.count(old)!=1:
            raise RuntimeError(f"Expected one match in {path}: {old[:120]}")
        s=s.replace(old,new,1)
    p.write_text(s)

if sys.argv[1] == "styles":
    # Color metadata is persisted and default colors must still be initialized.
    edit("src/app/services/data/netzgrafikColoring.service.ts", [
        ("""    trainrunSections: TrainrunSection[],
  ) {
    // collect all used colorRefs""",
         """    trainrunSections: TrainrunSection[],
    installPresentationStyles = true,
  ) {
    // collect all used colorRefs"""),
        ("""    // generate colors
    this.generateColors();

    // Create an empty "constructed" stylesheet""",
         """    // The color model above is required even without a renderer.
    if (!installPresentationStyles) return undefined;
    // generate colors
    this.generateColors();

    // Create an empty "constructed" stylesheet""")
    ])
    edit("src/app/services/data/data.service.ts", [
        ("loadNetzgrafikDto(netzgrafikDto: NetzgrafikDto, preview = false) {",
         "loadNetzgrafikDto(netzgrafikDto: NetzgrafikDto, preview = false, installPresentationStyles = true) {"),
        ("    this.initializeDataServices();", "    this.initializeDataServices(installPresentationStyles);"),
        ("  initializeDataServices() {", "  initializeDataServices(installPresentationStyles = true) {"),
        ("""      this.getTrainrunCategories(),
      this.trainrunSectionService.getTrainrunSections(),
    );
    this.netzgrafikColoringService.netzgrafikColorUpdated();""",
         """      this.getTrainrunCategories(),
      this.trainrunSectionService.getTrainrunSections(),
      installPresentationStyles,
    );
    this.netzgrafikColoringService.netzgrafikColorUpdated();""")
    ])
elif sys.argv[1] == "viewport":
    edit("src/app/services/ui/viewport.cull.service.ts", [
        ("  onViewportChangeUpdateRendering(doCheckIsInViewport: boolean = true) {",
         """  enableViewportCheck() {
    this.doCheckIsInViewport = true;
  }

  onViewportChangeUpdateRendering(doCheckIsInViewport: boolean = true) {""")
    ])
    edit("src/app/view/editor-main-view/data-views/editor.view.ts", [
        ("""  zoomFactorChanged(newZoomFactor: number) {
    this.controller.zoomFactorChanged(newZoomFactor);
    this.viewportCullService.onViewportChangeUpdateRendering(true);
  }

  onViewboxChanged(viewboxProperties: ViewboxProperties) {
    this.uiInteractionService.setViewboxProperties(EditorView.svgName, viewboxProperties);
    this.viewportCullService.onViewportChangeUpdateRendering(true);
  }""",
         """  private refreshViewportPresentation() {
    // Initial viewbox callbacks precede group initialization.
    if (!this.rootContainer) {
      this.viewportCullService.onViewportChangeUpdateRendering(true);
      return;
    }
    this.viewportCullService.enableViewportCheck();
    const nodes = this.nodeService.getNodes();
    this.nodesView.displayNodes(nodes);
    this.connectionsView.displayConnections(nodes.flatMap(node => node.getConnections()));
    this.transitionsView.displayTransitions(nodes.flatMap(node => node.getTransitions()));
    this.notesView.displayNotes(this.noteService.getNotes());
    this.trainrunSectionsView.displayTrainrunSection(this.trainrunSectionService.getTrainrunSections());
    this.postDisplayRendering();
  }

  zoomFactorChanged(newZoomFactor: number) {
    this.controller.zoomFactorChanged(newZoomFactor);
    this.refreshViewportPresentation();
  }

  onViewboxChanged(viewboxProperties: ViewboxProperties) {
    this.uiInteractionService.setViewboxProperties(EditorView.svgName, viewboxProperties);
    this.refreshViewportPresentation();
  }""")
    ])
else:
    raise ValueError(sys.argv[1])
