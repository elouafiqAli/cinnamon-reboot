// Build the cross-provider viewer offline. Each frame is revalidated against its
// source recording. Do not trust stored pass counts or reconstruct missing calls.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cascadeRoot, readCascade } from "./cascade-report.ts";
import { readRun } from "./report.ts";
import { writeViewer } from "./replay.ts";

type Setting = NonNullable<Parameters<typeof readRun>[3]> & {
  name: string;
  folder?: string;
  limit: number;
  seconds: number;
  calls: number;
  passed: number;
  failed: number;
  gpu?: string;
  context: number;
};
const runs = ["runs/inkling-revised", "runs/gpu-revised"].flatMap((dir) => {
  const rows = JSON.parse(readFileSync(join(dir, "summary.json"), "utf8")) as Setting[];
  return rows.map((meta) => {
    const id =
      meta.folder ?? meta.model + (meta.loops ? "-" + meta.loops + "L" : "") + "-" + meta.thinking;
    const run = readRun(join(dir, id), meta.name, meta.limit, meta);
    assert.equal(run.frames.length, 20);
    assert.equal(run.review, 0);
    for (const key of ["passed", "failed", "calls"] as const) assert.equal(meta[key], run[key]);
    return {
      ...run,
      gpu: meta.gpu ?? "Thinking Machines hosted",
      context: meta.context,
      seconds: meta.seconds,
    };
  });
});
assert.equal(runs.length, 8);
// Keep earlier checkouts usable. A partial or unreviewed Cascade recording can
// have a standalone replay, but cannot replace the reviewed comparison.
const cascadeSummary = join(cascadeRoot, "summary.json");
if (existsSync(cascadeSummary)) {
  const rows = JSON.parse(readFileSync(cascadeSummary, "utf8")) as Setting[];
  assert.equal(rows.length, 1);
  const cascade = readCascade(cascadeRoot);
  assert(!cascade.partial && cascade.frames.length === 20, "Cascade is still incomplete.");
  assert.equal(cascade.review, 0, "Review the Cascade inquiries before comparing all runs.");
  for (const key of [
    "model",
    "providerModel",
    "thinking",
    "passed",
    "failed",
    "calls",
    "seconds",
  ] as const)
    assert.equal(rows[0]![key], cascade[key], "Regenerate the Cascade summary first.");
  runs.push(cascade);
}
for (const run of runs) assert.deepEqual(run.frames[0]!.before, runs[0]!.frames[0]!.before);
writeViewer("runs/compare.html", { label: "Nooa · Gridworld", runs });
console.log(
  runs.length,
  "runs,",
  runs.reduce((n, r) => n + r.frames.length, 0),
  "verified turns",
);
