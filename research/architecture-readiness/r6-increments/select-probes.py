"""Extract unchanged R5 assertions for independent candidates; preserve full combined suite."""
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]
variant=sys.argv[1]
dest=Path("src/app/services/ui")
def write(name,s): (dest/name).write_text(s)
p=(root/"r5-parameter/architecture-parameter.spec.ts").read_text()
prefix=p[:p.index('describe("R5 parameter-first prototypes",()=>{')]
a=p.index(' it("P1a ')
b=p.index(' it("P1b ')
c=p.index(' it("P1c ')
if variant=="section":
    # Preserve P1a. Add explicit new train lifecycle with unrelated selection and cleanup.
    extra='''
 it("R6 explicit new train is independent of selection and cleans up last section",()=>{
   const s=scenario();
   try{
     s.data.loadNetzgrafikDto(NetzgrafikUnitTesting.getUnitTestNetzgrafik());
     const selected=s.train.getTrainruns()[0].getId();
     const a=s.node.addNodeWithPosition(3300,3300,"R6A","R6A"),b=s.node.addNodeWithPosition(3940,3300,"R6B","R6B");
     s.train.setTrainrunAsSelected(selected);
     const before=s.read(),sel=selection(s),ops:any[]=[];
     const sub=s.section.operation.subscribe(o=>ops.push(structuredClone(o)));
     try{
       const x=s.section.createTrainrunSection(a.getId(),b.getId(),false,{kind:"new"});
       const id=x.getId(),tid=x.getTrainrunId();
       expect(tid).not.toBe(selected);
       expect(selection(s)).toEqual(sel);
       expect(s.read().trainruns.length).toBe(before.trainruns.length+1);
       validate(s.read());
       expect(ops.some(o=>o.type==="create"&&o.trainrun?.id===tid)).toBeTrue();
       s.section.deleteTrainrunSection(id);
       validate(s.read());
       expect(s.read().trainrunSections.some(x=>x.id===id)).toBeFalse();
       expect(s.read().trainruns.some(x=>x.id===tid)).toBeFalse();
       expect(s.read().nodes.every(n=>n.ports.every(p=>p.trainrunSectionId!==id))).toBeTrue();
       log("R6_new_train",{explicit:true,selectionPreserved:true,deleteCleanup:true});
     }finally{sub.unsubscribe();}
   }finally{s.destroy();}
 });
'''
    write("r6-specific.spec.ts",prefix+'describe("R6 independent section",()=>{\n'+p[a:b]+extra+'});\n')
elif variant=="od":
    write("r6-specific.spec.ts",prefix+'describe("R6 independent OD",()=>{\n'+p[b:c]+'});\n')
elif variant in ("baseline","viewport"):
    p=(root/"r5-combined/architecture-combined.spec.ts").read_text()
    prefix=p[:p.index('describe("R5 combined cross-runtime and presentation contracts",()=>{')].replace('import handoff from "./r5-headless-result.json";\n','')
    a=p.index(' for(const size of [1,10])it("wheel/pan/export-mode')
    b=p.index(' it("reject invalid explicit inputs')
    write("r6-specific.spec.ts",prefix+'describe("R6 independent viewport control",()=>{\n'+p[a:b]+'});\n')
elif variant=="combined":
    write("r6-specific.spec.ts",p)
elif variant=="styles":
    # Browser reload policy: the existing style-free load must survive omitted
    # argument on reload, then explicit enable restores normal styling.
    write("r6-specific.spec.ts",prefix+'''
describe("R6 independent presentation lifecycle",()=>{
 it("retains presentation policy across reload and supports explicit re-enable",()=>{
   const s=scenario();
   try{
     const input=NetzgrafikUnitTesting.getUnitTestNetzgrafik();
     s.data.loadNetzgrafikDto(structuredClone(input));
     const expected=jsonDto(s.read()),styles=[...document.adoptedStyleSheets];
     s.data.loadNetzgrafikDto(structuredClone(input),false,false);
     expect([...document.adoptedStyleSheets]).toEqual(styles);
     expect(jsonDto(s.read())).toEqual(expected);
     s.data.loadNetzgrafikDto(structuredClone(input));
     expect([...document.adoptedStyleSheets]).toEqual(styles);
     expect(jsonDto(s.read())).toEqual(expected);
     s.data.loadNetzgrafikDto(structuredClone(input),false,true);
     expect(document.adoptedStyleSheets.some(x=>!styles.includes(x))).toBeTrue();
     expect(jsonDto(s.read())).toEqual(expected);
     log("R6_style_policy",{reload:true,reenable:true,dtoParity:true});
   }finally{s.destroy();}
 });
});
''')
