import "@angular/compiler";
import "@angular/localize/init";
import {NetzgrafikColoringService} from "./src/app/services/data/netzgrafikColoring.service";

if (typeof document !== "undefined" || typeof window !== "undefined") {
  throw new Error("Not a true no-browser environment");
}
try {
  const coloring = new NetzgrafikColoringService();
  console.log("R5_HEADLESS " + JSON.stringify({document:typeof document,window:typeof window,stage:"coloring constructor",constructed:!!coloring,blocked:false,scope:"constructor only; full scenario not yet demonstrated"}));
} catch (error) {
  const e=error as Error;
  console.log("R5_HEADLESS " + JSON.stringify({document:typeof document,window:typeof window,stage:"coloring constructor",blocked:true,name:e.name,message:e.message,stack:e.stack?.split("\n").slice(0,5),scope:"actual Node runtime, no DOM polyfill"}));
  if (!(e instanceof ReferenceError) || !/document|CSSStyleSheet|window/.test(e.message)) throw e;
}
