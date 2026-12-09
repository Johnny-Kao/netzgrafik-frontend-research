import {EditorToolsViewComponent} from "./editor-tools-view.component";

describe("EditorToolsViewComponent export rendering state", () => {
  let component: EditorToolsViewComponent;
  let calls: string[];
  let logger: jasmine.Spy;

  beforeEach(() => {
    calls = [];
    logger = jasmine.createSpy("error");
    component = Object.create(EditorToolsViewComponent.prototype) as EditorToolsViewComponent;
    Object.assign(component, {
      levelOfDetailService: {
        disableLevelOfDetailRendering: () => calls.push("lod-off"),
        enableLevelOfDetailRendering: () => calls.push("lod-on"),
      },
      viewportCullService: {
        onViewportChangeUpdateRendering: (enabled: boolean) => calls.push(`cull-${enabled}`),
      },
      logger: {error: logger},
    });
  });

  it("restores SVG rendering even when export preparation fails", () => {
    spyOn(component, "getContainerToExport" as never).and.throwError("export failure");
    expect(() => component.onExportContainerAsSVG()).toThrowError("export failure");
    expect(calls).toEqual(["lod-off", "cull-false", "lod-on", "cull-true"]);
  });

  it("restores PNG rendering when export preparation fails", async () => {
    spyOn(component, "getContainerToExport" as never).and.throwError("export failure");
    await component.onExportContainerAsPNG();
    expect(logger).toHaveBeenCalled();
    expect(calls).toEqual(["lod-off", "cull-false", "lod-on", "cull-true"]);
  });

  it("restores PNG rendering after asynchronous rasterization fails", async () => {
    spyOn(component, "getContainerToExport" as never).and.returnValue({} as never);
    const internals = component as unknown as {svgElementToPngBlob: () => Promise<Blob>};
    spyOn(internals, "svgElementToPngBlob").and.rejectWith(new Error("raster failure"));
    await component.onExportContainerAsPNG();
    expect(logger).toHaveBeenCalled();
    expect(calls).toEqual(["lod-off", "cull-false", "lod-on", "cull-true"]);
  });

  it("restores SVG rendering after a successful export", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const internals = component as unknown as {
      getContainerToExport: () => {exportParameter: {width: number}};
      prepareStyleForExport: () => SVGSVGElement;
      embedFontsIntoSvgClone: () => void;
      getFilenameToExport: () => string;
    };
    spyOn(internals, "getContainerToExport").and.returnValue({exportParameter: {width: 100}});
    spyOn(internals, "prepareStyleForExport").and.returnValue(svg);
    spyOn(internals, "embedFontsIntoSvgClone");
    spyOn(internals, "getFilenameToExport").and.returnValue("test");
    const click = spyOn(HTMLAnchorElement.prototype, "click");
    component.onExportContainerAsSVG();
    expect(click).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(["lod-off", "cull-false", "lod-on", "cull-true"]);
  });

  it("restores PNG rendering after a successful export", async () => {
    const internals = component as unknown as {
      getContainerToExport: () => object;
      svgElementToPngBlob: () => Promise<Blob>;
      getFilenameToExport: () => string;
    };
    spyOn(internals, "getContainerToExport").and.returnValue({});
    spyOn(internals, "svgElementToPngBlob").and.resolveTo(new Blob());
    spyOn(internals, "getFilenameToExport").and.returnValue("test");
    const click = spyOn(HTMLAnchorElement.prototype, "click");
    await component.onExportContainerAsPNG();
    expect(click).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(["lod-off", "cull-false", "lod-on", "cull-true"]);
  });
});
