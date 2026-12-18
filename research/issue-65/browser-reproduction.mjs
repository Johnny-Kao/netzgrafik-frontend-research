// Research-only E2E check: use actual standalone app, public fragment import, and DOM events.
import {spawn} from "node:child_process";
import {readFile, mkdir, writeFile} from "node:fs/promises";
import {createWriteStream} from "node:fs";
import {deflateRawSync} from "node:zlib";
import {tmpdir} from "node:os";
import {join} from "node:path";

const variant = process.env.VARIANT ?? "combined";
const dir = "browser-artifacts";
await mkdir(dir, {recursive: true});
const fragment = deflateRawSync(await readFile("/tmp/issue65.json")).toString("base64url");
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
  return {labels, tracks};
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
  await cdp("Page.navigate", {url:"http://127.0.0.1:4200/#netzgrafik=" + fragment});
  const edge = `[...document.querySelectorAll("path.edge_line")].find(el => el.getAttribute("trainrunId") === "98" && !el.classList.contains("event_disabled"))`;
  await until(() => evaluate("Boolean(" + edge + ")"), "official fixture trainrun 98");
  await screenshot("01-network");
  await evaluate("(" + edge + ").dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:0}))");
  const button = `document.querySelector(".NodeStreckengrafik button.NetzgrafikEditing:not(:disabled)")`;
  await until(() => evaluate("Boolean(" + button + ")"), "enable timetable");
  await evaluate(button + ".click()");
  await until(() => evaluate(`document.querySelectorAll("sbb-path-slider text.NodeShortNameText").length >= 6`), "corridor labels");
  await sleep(500);
  const before = await evaluate(state);
  await screenshot("02-timetable");
  await evaluate(`[...document.querySelectorAll("sbb-path-slider text.NodeShortNameText")].filter(el => el.textContent.trim() === "ZF")[1].dispatchEvent(new MouseEvent("click",{bubbles:true,button:0}))`);
  await until(() => evaluate(`document.querySelectorAll("#StreckengrafikMainSVG rect.TrackOccupierShown").length > 0`), "expanded track indicator");
  await sleep(500);
  const after = await evaluate(state);
  await screenshot("03-zf-expanded");
  const result = {variant,before,after,exceptions};
  await writeFile(join(dir,"result.json"),JSON.stringify(result,null,2));
  console.log("ISSUE65_BROWSER_RESULT",JSON.stringify(result));
  if (variant === "combined") {
    const names = before.labels.map(v => v.name);
    if (JSON.stringify(names) !== JSON.stringify(["LTH","A","ZF","B","ZG","ZF"])) throw Error("Unexpected labels " + JSON.stringify(names));
    if (after.labels.filter(v => v.name === "ZF" && v.expanded).length !== 2) throw Error("Expected two legitimate ZF occurrences");
    if (after.tracks.length !== 2) throw Error("Expected two expanded track projections, got " + after.tracks.length);
  }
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
