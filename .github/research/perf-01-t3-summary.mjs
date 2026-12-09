import {readFileSync, writeFileSync, appendFileSync} from "node:fs";
const variants = ["baseline", "staging"];
const trials = variants.flatMap((v) => [1, 2, 3].map((i) => v + "-" + i));
const results = {};
const identity = new Set();
for (const trial of trials) {
  const log = readFileSync("results/" + trial + ".log", "utf8");
  const rows = [...log.matchAll(/PERF_RESEARCH (\{[^\r\n]*?\})/g)].map((m) => JSON.parse(m[1]));
  if (!rows.length) throw Error("Missing metrics: " + trial);
  const ids = [...log.matchAll(/PERF_IDENTITY ([a-f0-9]{64})/g)].map((m) => m[1]);
  if (!ids.length) throw Error("Missing identity digest: " + trial);
  ids.forEach((id) => identity.add(id));
  const time = readFileSync("results/" + trial + "-resource.txt", "utf8");
  const resource = Object.fromEntries(
    [
      ["userSec", /User time \(seconds\): ([\d.]+)/],
      ["systemSec", /System time \(seconds\): ([\d.]+)/],
      ["maxRssKiB", /Maximum resident set size \(kbytes\): (\d+)/],
    ].map(([key, re]) => {
      const match = time.match(re);
      if (!match) throw Error("Missing resource " + key);
      return [key, Number(match[1])];
    }),
  );
  results[trial] = {
    metrics: Object.fromEntries(rows.map((r) => [r.name, r])),
    identity: ids[0],
    resource,
  };
}
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const names = Object.keys(results["baseline-1"].metrics).sort();
let valid = identity.size === 1;
const lines = [
  "## Exact Staging production delta: repeated comparison",
  "",
  "Median of three trial medians (ms per batch), range in parentheses. Each trial uses nine batches; identical fixed scenario order.",
  "",
  "| Workload | Baseline | Staging | Change | Output checksum |",
  "|---|---:|---:|---:|---|",
];
for (const name of names) {
  const all = trials.map((t) => results[t].metrics[name]);
  const equal = all.every(
    (e) => e && e.checksum === all[0].checksum && e.repetitions === all[0].repetitions,
  );
  valid &&= equal;
  const series = variants.map((v) =>
    [1, 2, 3].map((i) => results[v + "-" + i].metrics[name].medianMs),
  );
  const [a, b] = series.map(median);
  const format = (values) =>
    median(values).toFixed(2) +
    " (" +
    Math.min(...values).toFixed(2) +
    "–" +
    Math.max(...values).toFixed(2) +
    ")";
  lines.push(
    "| " +
      name +
      " | " +
      series.map(format).join(" | ") +
      " | " +
      (a ? ((b / a - 1) * 100).toFixed(1) + "%" : "N/A") +
      " | " +
      (equal ? "PASS" : "FAIL") +
      " |",
  );
}
for (const t of trials)
  valid &&= JSON.stringify(Object.keys(results[t].metrics).sort()) === JSON.stringify(names);
lines.push(
  "",
  "Ordered lookup/traversal identity SHA-256 across all six trials: " +
    (identity.size === 1 ? "PASS" : "FAIL"),
  "",
  "## Resource proxies",
  "",
  "Whole benchmark command including compilation/browser startup; not isolated browser CPU, heap or GC.",
  "",
  "| Variant | User CPU s | System CPU s | Max RSS KiB |",
  "|---|---:|---:|---:|",
);
for (const v of variants)
  lines.push(
    "| " +
      v +
      " | " +
      ["userSec", "systemSec", "maxRssKiB"]
        .map((k) => median([1, 2, 3].map((i) => results[v + "-" + i].resource[k])).toFixed(2))
        .join(" | ") +
      " |",
  );
const summary = lines.join("\n") + "\n";
console.log(summary);
writeFileSync("results/metrics.json", JSON.stringify(results, null, 2));
writeFileSync("results/summary.md", summary);
appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
if (!valid) process.exitCode = 1;
