// Research-only E2E check: use actual standalone app, public fragment import, and DOM events.
import {createHash} from "node:crypto";
import {spawn} from "node:child_process";
import {readFile, mkdir, writeFile} from "node:fs/promises";
import {createWriteStream} from "node:fs";
import {deflateRawSync} from "node:zlib";
import {tmpdir} from "node:os";
import {join} from "node:path";

const variant = process.env.VARIANT ?? "combined";
const dir = "browser-artifacts";
await mkdir(dir, {recursive: true});
const fixture = await readFile("/tmp/issue65.json");
const originalDto = JSON.parse(fixture.toString("utf8"));
const rotatedDto = structuredClone(originalDto);
const xs = originalDto.nodes.map(n => n.positionX), ys = originalDto.nodes.map(n => n.positionY);
const sumX = Math.min(...xs)+Math.max(...xs), sumY = Math.min(...ys)+Math.max(...ys);
rotatedDto.nodes.forEach(n => { n.positionX = sumX-n.positionX; n.positionY = sumY-n.positionY; });
const historical = variant === "historical";
const launch = (program, args, name) => {
  const proc = spawn(program, args, {detached: true, stdio: ["ignore", "pipe", "pipe"]});
  const log = createWriteStream(join(dir, name + ".log"));
  proc.stdout.pipe(log);
  proc.stderr.pipe(log);
  return proc;
};
const server = launch("npm", ["run", "start:standalone", "--", "--host", "127.0.0.1", "--port", "4200"], "server");
let chrome, socket, id = 0;
const pending = new Map(), exceptions = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(fn, label, timeout = 90000) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    try { const value = await fn(); if (value) return value; }
    catch (error) { last = error; }
    await sleep(400);
  }
  throw Error("Timed out: " + label + " " + (last ?? ""));
}
function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const key = ++id;
    const timer = setTimeout(() => { pending.delete(key); reject(Error("CDP timeout: " + method)); }, 15000);
    pending.set(key, msg => {
      clearTimeout(timer);
      if (msg.error) reject(Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    });
    socket.send(JSON.stringify({id: key, method, params}));
  });
}
async function evaluate(expression) {
  const value = await cdp("Runtime.evaluate", {expression, returnByValue: true, awaitPromise: true});
  if (value.exceptionDetails) throw Error(JSON.stringify(value.exceptionDetails));
  return value.result?.value;
}
async function screenshot(name) {
  const shot = await cdp("Page.captureScreenshot", {format:"png", captureBeyondViewport:false});
  await writeFile(join(dir, name + ".png"), Buffer.from(shot.data, "base64"));
}
const state = `(() => {
  const labels = [...document.querySelectorAll("sbb-path-slider text.NodeShortNameText, sbb-path-slider text.TrackOccupierShown")].map(el => ({
    name: el.textContent.trim(), expanded: el.classList.contains("TrackOccupierShown"),
    x: el.getBoundingClientRect().x, width: el.getBoundingClientRect().width
  }));
  const tracks = [...document.querySelectorAll("#StreckengrafikMainSVG rect.TrackOccupierShown")].map(el => ({
    x: el.getBoundingClientRect().x, width: el.getBoundingClientRect().width,
    lines: el.parentElement.querySelectorAll("line").length
  }));
  const slider = document.querySelector("sbb-path-slider");
  const selected = window.ng?.getComponent?.(slider)?.selectedTrainrun;
  const model = selected ? {
    trainrunId: selected.trainrunId,
    corridor: selected.paths.map(p => p.isNode() ? {
      kind: "node", index: p.index, name: p.getPathNode().nodeShortName,
      node: p.getPathNode().nodeId, x: p.startPosition, width: p.getPathNode().nodeWidth(),
      expanded: p.getPathNode().trackOccupier
    } : {kind: "section", index: p.index, section: p.getPathSection().trainrunSectionId, x: p.startPosition}),
    trains: selected.trainruns.map(t => ({id:t.trainrunId, items:t.sgTrainrunItems.map(i => {
      if (i.isNode()) {
        const n = i.getTrainrunNode();
        return {kind:"node", index:n.index, node:n.nodeId, backward:n.backward, arrival:n.arrivalTime,
          departure:n.departureTime, inbound:n.arrivalPathSection?.index, outbound:n.departurePathSection?.index,
          track:n.trackData.track};
      }
      const q = i.getTrainrunSection();
      return {kind:"section", index:q.index, section:q.trainrunSectionId, backward:q.backward,
        arrival:q.arrivalTime, departure:q.departureTime, from:q.departurePathNode?.index, to:q.arrivalPathNode?.index};
    })}))
  } : null;
  const paths = [...document.querySelectorAll("#StreckengrafikMainSVG [sbb-trainrun-node] path, #StreckengrafikMainSVG [sbb-train-run-section] path")].map(el => ({
    cls:el.getAttribute("class"), d:el.getAttribute("d"), x:el.getBoundingClientRect().x,
    y:el.getBoundingClientRect().y, width:el.getBoundingClientRect().width, height:el.getBoundingClientRect().height
  }));
  return {labels, tracks, model, paths};
})()`;
try {
  await until(async () => (await fetch("http://127.0.0.1:4200/")).ok, "standalone dev server", 180000);
  chrome = launch("google-chrome", ["--headless", "--no-sandbox", "--disable-dev-shm-usage", "--window-size=1440,1000",
    "--remote-debugging-port=9222", "--user-data-dir=" + join(tmpdir(), "nge65-" + process.pid), "about:blank"], "chrome");
  const target = await until(async () => (await (await fetch("http://127.0.0.1:9222/json/list")).json()).find(t => t.type === "page"), "Chrome CDP");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {socket.addEventListener("open", resolve, {once:true}); socket.addEventListener("error", reject, {once:true});});
  socket.addEventListener("message", evt => {
    const message = JSON.parse(evt.data);
    if (pending.has(message.id)) { const callback = pending.get(message.id); pending.delete(message.id); callback(message); }
    else if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails);
  });
  await cdp("Page.enable");
  await cdp("Runtime.enable");
  const edgeList = '[...document.querySelectorAll("path.edge_line")].filter(el => el.getAttribute("trainrunId") === "98" && !el.classList.contains("event_disabled"))';
  const labelList = '[...document.querySelectorAll("sbb-path-slider text.NodeShortNameText, sbb-path-slider text.TrackOccupierShown")]';
  const button = 'document.querySelector(".NodeStreckengrafik button.NetzgrafikEditing:not(:disabled)")';
  const cases = [], violations = [];
  const wanted = ["LTH","A","ZF","B","ZG","ZF"];
  const snapshot = async (tag, expectedExpanded, rotated) => {
    await sleep(450);
    const info = await evaluate(state);
    cases.push({tag,...info});
    await screenshot(tag);
    const names = info.labels.map(v => v.name);
    const expected = names.filter(n => expectedExpanded.includes(n)).length;
    const rects = [...info.tracks].sort((a,b) => a.x - b.x);
    const actualExpanded = info.labels.filter(v => v.expanded).map(v => v.name);
    const overlaps = rects.slice(1).filter((r,i) => r.x < rects[i].x + rects[i].width - 1).length;
    const adjacentZF = names.some((n,i) => n === "ZF" && names[i+1] === "ZF");
    const correctRoute = JSON.stringify(names) === JSON.stringify(rotated ? [...wanted].reverse() : wanted);
    if (!correctRoute || actualExpanded.length !== expected || rects.length !== expected || overlaps || adjacentZF ||
      actualExpanded.some(n => !expectedExpanded.includes(n))) violations.push(tag);
    console.log("ISSUE65_VISUAL_CASE", JSON.stringify({tag,names,actualExpanded,tracks:rects,overlaps,adjacentZF,correctRoute,
      trainrun:info.model?.trainrunId, renderedPaths:info.paths.length, pathHash:createHash("sha256").update(JSON.stringify(info.paths)).digest("hex"), inspectionAvailable:!!info.model}));
    return info;
  };
  const clickLabel = async (name, index) => {
    const expression = labelList + ".filter(el => el.textContent.trim() === " + JSON.stringify(name) + ")[" + index + "]";
    await evaluate("(" + expression + ").dispatchEvent(new MouseEvent('click',{bubbles:true,button:0}))");
    await sleep(400);
  };
  for (const entry of [0,1]) {
    const rotated = entry === 1;
    const data = rotated ? Buffer.from(JSON.stringify(rotatedDto)) : fixture;
    const fragment = deflateRawSync(data).toString("base64url");
    const url = "http://127.0.0.1:4200/" + (historical ? "" : "#netzgrafik=" + fragment);
    await cdp("Page.navigate",{url:"about:blank"});
    await until(() => evaluate('location.href === "about:blank"'), "clear previous application");
    await cdp("Page.navigate",{url});
    if (historical) {
      await until(() => evaluate('Boolean(customElements.get("sbb-root") && document.querySelector("sbb-root")?.netzgrafikDto)'), "historical root custom element");
      // Version 2.10.10 predates fragment import. Use its published @Input setter, unchanged.
      await evaluate('document.querySelector("sbb-root").netzgrafikDto = ' + data.toString("utf8"));
    }
    await until(() => evaluate(edgeList + ".length > 0"), "official fixture trainrun 98");
    const available = await evaluate(edgeList + ".map(el=>({id:el.id,d:el.getAttribute('d')}))");
    console.log("ISSUE65_ENTRY_EDGES", JSON.stringify(available));
    const edgeIndex = entry ? available.length - 1 : 0;
    await evaluate("(" + edgeList + ")[" + edgeIndex + "].dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:0}))");
    await until(() => evaluate("Boolean(" + button + ")"), "enable timetable");
    await evaluate(button + ".click()");
    await until(() => evaluate(labelList + ".length >= 5"), "corridor labels");
    const prefix = rotated ? "rotated-" : "original-";
    await snapshot(prefix + "collapsed", [], rotated);
    await clickLabel("ZF",0);
    await snapshot(prefix + "first-zf", ["ZF"], rotated);
    await clickLabel("ZF",0);
    await snapshot(prefix + "first-zf-close", [], rotated);
    await clickLabel("ZF",1);
    await snapshot(prefix + "second-zf", ["ZF"], rotated);
    await clickLabel("ZF",1);
    await snapshot(prefix + "second-zf-close", [], rotated);
    await evaluate('document.querySelector("button.TogglePathNode").click()');
    await snapshot(prefix + "all", [...new Set(wanted)], rotated);
    await evaluate('document.querySelector("button.TogglePathNode").click()');
    await snapshot(prefix + "all-close", [], rotated);
  }
  const result = {variant,version:JSON.parse(await readFile("package.json","utf8")).version,cases,violations,exceptions};
  await writeFile(join(dir,"result.json"),JSON.stringify(result,null,2));
  console.log("ISSUE65_VISUAL_SUMMARY", JSON.stringify({variant,version:result.version,cases:cases.length,violations,exceptions:exceptions.length}));
  if (variant === "combined" && (violations.length || exceptions.length)) throw Error("Combined graphical contract violations: " + JSON.stringify(violations));
} catch (error) {
  console.error(error);
  if (socket?.readyState === WebSocket.OPEN) {
    try { await screenshot("error"); await writeFile(join(dir,"error-dom.txt"),await evaluate("document.body.innerText")); } catch {}
  }
  await writeFile(join(dir,"exceptions.json"),JSON.stringify(exceptions,null,2));
  process.exitCode = 1;
} finally {
  socket?.close();
  for (const proc of [chrome,server]) if (proc?.pid) { try { process.kill(-proc.pid,"SIGTERM"); } catch {} }
}
