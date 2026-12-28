import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { readRun, transcript } from "./report.ts";
import { writeViewer } from "./replay.ts";

const mode = process.argv[2] ?? "report";
const folder = process.argv[3] ?? "runs/inkling-revised";
const sizes = ["mini", "small"] as const;
function metadata(size: (typeof sizes)[number]) {
  const variant = size === "mini" ? "Mini" : "Small";
  return {
    model: size === "mini" ? "inkling" : "inkling-small",
    thinking: "minimal",
    loops: null,
    providerModel: "thinkingmachines/Inkling-2-" + variant + ":peft:262144:serving",
    name: "Inkling 2 " + variant,
    temperature: 0,
    context: 262144,
    outputLimit: 4096,
  };
}
if (mode === "run") {
  const root = process.argv[3] ?? "logs/inkling-" + Date.now();
  mkdirSync(root, { mode: 0o700 });
  console.log("Results", root);
  for (const size of sizes) {
    const dir = join(root, size);
    mkdirSync(dir, { mode: 0o700 });
    const settings = metadata(size);
    console.log("Starting", settings.providerModel);
    const start = performance.now();
    const child = spawnSync(process.execPath, ["src/live.ts"], {
      encoding: "utf8",
      env: { ...process.env, GRID_MODEL: settings.model },
    });
    const seconds = Number(((performance.now() - start) / 1000).toFixed(2));
    const output = child.stdout ?? "";
    writeFileSync(join(dir, "terminal.log"), output, { mode: 0o600 });
    const path = output.match(/^Live campaign log (logs\/[\w.-]+\.jsonl)$/m)?.[1];
    if (path) copyFileSync(path, join(dir, "execution.jsonl"));
    writeFileSync(
      join(dir, "metadata.json"),
      JSON.stringify({ ...settings, seconds }, null, 2) + "\n",
    );
    if (child.status !== 0 || !path)
      throw Error("Campaign interrupted. Check the local session log.");
    console.log(size, "completed in", seconds, "seconds");
  }
  console.log("Export with node src/inkling-bench.ts report", root);
} else {
  assert.equal(mode, "report");
  const runs = sizes.map((size) => {
    const dir = join(folder, size);
    const { seconds, ...settings } = JSON.parse(readFileSync(join(dir, "metadata.json"), "utf8"));
    assert.deepEqual(settings, metadata(size));
    assert(Number.isFinite(seconds) && seconds > 0);
    const run = readRun(dir, settings.name, settings.outputLimit, settings);
    writeFileSync(join(dir, "transcript.md"), transcript(run, true), { mode: 0o600 });
    return { ...run, ...settings, seconds, folder: size };
  });
  writeViewer(join(folder, "replay.html"), { label: "Thinking Machines · Inkling 2", runs });
  const summary = runs.map(({ frames, ...stats }) => ({
    ...stats,
    turns: frames.map((f) => ({
      number: f.number,
      title: f.task.title,
      passed: f.passed,
      reason: f.reason,
      status: f.status,
      calls: f.calls,
      stages: f.stages,
      answerSource: f.answerSource,
      usage: f.usage,
    })),
  }));
  writeFileSync(join(folder, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
  console.table(
    runs.map(({ name, passed, failed, review, calls, commits, seconds }) => ({
      name,
      passed,
      failed,
      review,
      calls,
      commits,
      seconds,
    })),
  );
}
