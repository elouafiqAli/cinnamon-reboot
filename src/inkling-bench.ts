import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { readExecution, readRun, transcript } from "./report.ts";
import { writeViewer } from "./replay.ts";

const mode = process.argv[2] ?? "report";
const version = /^(?:run|report)-(v[34])$/.exec(mode)?.[1];
const folder = process.argv[3] ?? "runs/inkling-" + (version ?? "revised");
const sizes = version ? ["small-" + version] : ["mini", "small"];
function metadata(size: string) {
  const variant = size === "mini" ? "Mini" : "Small";
  return {
    model: size === "mini" ? "inkling" : "inkling-small",
    thinking: "minimal",
    loops: null,
    providerModel: "thinkingmachines/Inkling-2-" + variant + ":peft:262144:serving",
    name: "Inkling 2 " + variant + (version ? " · Nooa " + version : ""),
    ...(version ? { protocol: "inkling-" + version } : {}),
    temperature: 0,
    context: 262144,
    outputLimit: 4096,
  };
}
if (mode === "run" || (version && mode === "run-" + version)) {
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
      env: {
        ...process.env,
        GRID_MODEL: settings.model,
        GRID_PROTOCOL: settings.protocol,
      },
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
  console.log(
    "Export with node src/inkling-bench.ts",
    version ? "report-" + version : "report",
    root,
  );
} else {
  assert.equal(mode, version ? "report-" + version : "report");
  const runs = sizes.map((size) => {
    const dir = join(folder, size);
    const { seconds, ...settings } = JSON.parse(readFileSync(join(dir, "metadata.json"), "utf8"));
    assert.deepEqual(settings, metadata(size));
    assert(Number.isFinite(seconds) && seconds > 0);
    const records = readExecution(dir);
    const interrupted = version && !records.some((r) => r.event === "live.complete");
    const extra = interrupted ? { partial: true } : {};
    const run = readRun(
      dir,
      settings.name,
      settings.outputLimit,
      { ...settings, ...extra },
      records,
    );
    if (interrupted) {
      const failed = records.findLast((r) => r.event === "turn.error");
      assert(failed && failed.data.number === run.frames.length + 1);
      run.name += " · partial";
      run.method +=
        " Incomplete run. The time includes the interrupted request. Metrics cover completed turns only.";
    }
    writeFileSync(join(dir, "transcript.md"), transcript(run, true), {
      mode: 0o600,
    });
    return { ...run, ...settings, ...extra, name: run.name, seconds, folder: size };
  });
  writeViewer(join(folder, "replay.html"), {
    label: "Thinking Machines · Inkling 2",
    runs,
  });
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
