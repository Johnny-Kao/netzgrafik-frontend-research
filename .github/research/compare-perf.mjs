import {readFileSync, appendFileSync, writeFileSync} from "node:fs";

const variants = ["baseline", "perf01", "perf02", "both"];
const results = Object.fromEntries(variants.map((variant) => {
  const log = readFileSync(`research-results/${variant}-bench.log`, "utf8");
  const rows = [...log.matchAll(/PERF_RESEARCH (\{[^\r\n]*?\})/g)].map((m) => JSON.parse(m[1]));
  if (!rows.length) throw new Error(`No metrics for ${variant}`);
  return [variant, Object.fromEntries(rows.map(row => [row.name, row]))];
}));
const names = Object.keys(results.baseline).sort();
let valid = true;
const lines = ["## Same-runner comparison (median ms per batch)", "", "| Workload | Baseline | PERF-01 | PERF-02 | Both | Checksum |", "|---|---:|---:|---:|---:|---|"];
for (const name of names) {
  const entries = variants.map(v => results[v][name]);
  const equal = entries.every(e => e && e.checksum === entries[0].checksum && e.repetitions === entries[0].repetitions);
  valid &&= equal;
  lines.push(`| ${name} | ${entries.map(e => e?.medianMs.toFixed(2) ?? "missing").join(" | ")} | ${equal ? "PASS" : "FAIL"} |`);
}
for (const variant of variants) valid &&= JSON.stringify(Object.keys(results[variant]).sort()) === JSON.stringify(names);
const summary = lines.join("\n") + "\n";
console.log(summary);
writeFileSync("research-results/metrics.json", JSON.stringify(results, null, 2));
appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
if (!valid) process.exitCode = 1;
