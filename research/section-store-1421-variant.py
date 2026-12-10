#!/usr/bin/env python3
"""Research-only transformations; always start from the pinned upstream file."""
import subprocess
import sys
from pathlib import Path

BASE = "34ce5f7d8ae02e5f0714b7180fb9379622d572e9"
PATH = "src/app/services/data/trainrunsection.service.ts"
mode = sys.argv[1]
s = subprocess.check_output(["git", "show", f"{BASE}:{PATH}"], text=True)

def replace(old, new):
    global s
    assert s.count(old) == 1, (mode, old, s.count(old))
    s = s.replace(old, new, 1)

def method(name, following, content):
    global s
    start = s.index(name)
    end = s.index(following, start)
    s = s[:start] + content + "\n\n" + s[end:]

store = """  trainrunSectionsStore: {trainrunSections: TrainrunSection[]} = {
    trainrunSections: [],
  }; // store the data in memory"""
index = """  // Secondary lookup index: keep in sync with store updates (load/rebuild, add/insert, delete).
  private sectionLookupByTrainrunId = new Map<number, TrainrunSection[]>();"""
load = """    this.trainrunSectionsStore.trainrunSections = trainrunSections.map(
      (trainrunSectionDto) => new TrainrunSection(trainrunSectionDto),
    );
    this.rebuildSectionIndex();"""
ref = """    trainrunSection.setTrainrun(newTrainrun, _TRAINRUN_UPDATE_TOKEN);
    this.rebuildSectionIndex();"""
lookup = """  getAllTrainrunSectionsForTrainrun(trainrunID: number): TrainrunSection[] {
    const trainrunSections = this.sectionLookupByTrainrunId.get(trainrunID);
    if (trainrunSections === undefined) {
      return [];
    }
    return [...trainrunSections];
  }"""
plain_lookup = """  getAllTrainrunSectionsForTrainrun(trainrunID: number): TrainrunSection[] {
    return this.trainrunSectionsStore.trainrunSections.filter((s) => s.getTrainrunId() === trainrunID);
  }"""
plain_methods = """  private addSection(section: TrainrunSection) {
    this.trainrunSectionsStore.trainrunSections.push(section);
  }

  private removeSection(section: TrainrunSection) {
    this.trainrunSectionsStore.trainrunSections =
      this.trainrunSectionsStore.trainrunSections.filter((s) => s.getId() !== section.getId());
  }

  updateTrainrunReference(section: TrainrunSection, trainrun: Trainrun) {
    section.setTrainrun(trainrun, _TRAINRUN_UPDATE_TOKEN);
  }"""

if mode == "baseline":
    pass
elif mode == "indexed-noop":
    replace(ref, """    const changed = trainrunSection.getTrainrunId() !== newTrainrun.getId();
    trainrunSection.setTrainrun(newTrainrun, _TRAINRUN_UPDATE_TOKEN);
    if (changed) this.rebuildSectionIndex();""")
else:
    replace(index, "")
    replace(load, load.replace("\n    this.rebuildSectionIndex();", ""))
    method("  private rebuildSectionIndex()", "  propagateTimesForNewTrainrunSection(", plain_methods)
    replace(lookup, plain_lookup)
    if mode in ("binary-section", "binary-trainrun"):
        key = "getId" if mode == "binary-section" else "getTrainrunId"
        methods = f"""  private lowerBound(key: number, upper = false): number {{
    const sections = this.trainrunSectionsStore.trainrunSections;
    let low = 0;
    let high = sections.length;
    while (low < high) {{
      const mid = low + Math.floor((high - low) / 2);
      const value = sections[mid].{key}();
      if (value < key || (upper && value === key)) low = mid + 1;
      else high = mid;
    }}
    return low;
  }}

  private addSection(section: TrainrunSection) {{
    this.trainrunSectionsStore.trainrunSections.splice(this.lowerBound(section.{key}(), true), 0, section);
  }}

  private removeSection(section: TrainrunSection) {{
    this.trainrunSectionsStore.trainrunSections =
      this.trainrunSectionsStore.trainrunSections.filter((s) => s.getId() !== section.getId());
  }}

  updateTrainrunReference(section: TrainrunSection, trainrun: Trainrun) {{
    section.setTrainrun(trainrun, _TRAINRUN_UPDATE_TOKEN);
  }}"""
        if mode == "binary-trainrun":
            methods = methods.replace(
                "    section.setTrainrun(trainrun, _TRAINRUN_UPDATE_TOKEN);",
                """    if (section.getTrainrunId() === trainrun.getId()) {
      section.setTrainrun(trainrun, _TRAINRUN_UPDATE_TOKEN);
      return;
    }
    const sections = this.trainrunSectionsStore.trainrunSections;
    const index = sections.indexOf(section);
    section.setTrainrun(trainrun, _TRAINRUN_UPDATE_TOKEN);
    if (index !== -1) {
      sections.splice(index, 1);
      this.addSection(section);
    }""")
        replace(plain_methods, methods)
        replace(load.replace("\n    this.rebuildSectionIndex();", ""),
                f"""    this.trainrunSectionsStore.trainrunSections = trainrunSections.map(
      (dto) => new TrainrunSection(dto),
    ).sort((a, b) => a.{key}() - b.{key}());""")
        if mode == "binary-section":
            method("  getTrainrunSectionFromId(", "  getAllSelectedTrainrunSections(", """  getTrainrunSectionFromId(id: number) {
    const section = this.trainrunSectionsStore.trainrunSections[this.lowerBound(id)];
    return section?.getId() === id ? section : undefined;
  }""")
        else:
            replace(plain_lookup, """  getAllTrainrunSectionsForTrainrun(trainrunID: number): TrainrunSection[] {
    return this.trainrunSectionsStore.trainrunSections.slice(this.lowerBound(trainrunID), this.lowerBound(trainrunID, true));
  }""")
            # Reference initialization is over a snapshot: reordering during iteration is unsafe.
            # Actual initialization retains the same trainrun ID so no move is needed.
    elif mode in ("group-map", "section-map"):
        if mode == "group-map":
            declaration = "  private sections = new Map<number, TrainrunSection[]>();"
            methods = """  private replaceSections(sections: TrainrunSection[]) {
    this.sections.clear();
    for (const section of sections) this.addSection(section);
  }

  private addSection(section: TrainrunSection) {
    const id = section.getTrainrunId();
    const group = this.sections.get(id);
    if (group) group.push(section);
    else this.sections.set(id, [section]);
  }

  private removeSection(section: TrainrunSection) {
    const id = section.getTrainrunId();
    const group = this.sections.get(id);
    if (!group) return;
    const remaining = group.filter((s) => s.getId() !== section.getId());
    if (remaining.length) this.sections.set(id, remaining);
    else this.sections.delete(id);
  }

  updateTrainrunReference(section: TrainrunSection, trainrun: Trainrun) {
    const old = section.getTrainrunId();
    const stored = old !== trainrun.getId() && this.sections.get(old)?.includes(section);
    if (stored) this.removeSection(section);
    section.setTrainrun(trainrun, _TRAINRUN_UPDATE_TOKEN);
    if (stored) this.addSection(section);
  }"""
            all_sections = "Array.from(this.sections.values()).flat()"
            group_lookup = """  getAllTrainrunSectionsForTrainrun(trainrunID: number): TrainrunSection[] {
    return [...(this.sections.get(trainrunID) ?? [])];
  }"""
        else:
            declaration = "  private sections = new Map<number, TrainrunSection>();"
            methods = """  private replaceSections(sections: TrainrunSection[]) {
    this.sections = new Map(sections.map((s) => [s.getId(), s]));
  }

  private addSection(section: TrainrunSection) {
    this.sections.set(section.getId(), section);
  }

  private removeSection(section: TrainrunSection) {
    this.sections.delete(section.getId());
  }

  updateTrainrunReference(section: TrainrunSection, trainrun: Trainrun) {
    section.setTrainrun(trainrun, _TRAINRUN_UPDATE_TOKEN);
  }"""
            all_sections = "Array.from(this.sections.values())"
            group_lookup = """  getAllTrainrunSectionsForTrainrun(trainrunID: number): TrainrunSection[] {
    const result: TrainrunSection[] = [];
    for (const section of this.sections.values()) {
      if (section.getTrainrunId() === trainrunID) result.push(section);
    }
    return result;
  }"""
        replace(store, declaration)
        replace(plain_methods, methods)
        replace(load.replace("\n    this.rebuildSectionIndex();", ""), """    this.replaceSections(trainrunSections.map((dto) => new TrainrunSection(dto)));""")
        replace(plain_lookup, group_lookup)
        if mode == "group-map":
            method("  getTrainrunSectionFromId(", "  getAllSelectedTrainrunSections(", """  getTrainrunSectionFromId(id: number) {
    for (const group of this.sections.values()) {
      const result = group.find((s) => s.getId() === id);
      if (result !== undefined) return result;
    }
    return undefined;
  }""")
        else:
            method("  getTrainrunSectionFromId(", "  getAllSelectedTrainrunSections(", """  getTrainrunSectionFromId(id: number) {
    return this.sections.get(id);
  }""")
        replace("""  getTrainrunSections(): TrainrunSection[] {
    return this.trainrunSectionsStore.trainrunSections;
  }""", f"""  getTrainrunSections(): TrainrunSection[] {{
    return {all_sections};
  }}""")
        s = s.replace("this.trainrunSectionsStore.trainrunSections", "this.getTrainrunSections()")
        assert "trainrunSectionsStore" not in s
    else:
        assert mode == "array", mode
    assert "sectionLookupByTrainrunId" not in s
    assert "rebuildSectionIndex" not in s

Path(PATH).write_text(s)
print(f"VARIANT {mode}")
