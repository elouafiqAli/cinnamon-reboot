import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { z } from "zod";
import { readExecution, readRun, transcript } from "./report.ts";
import { writeViewer } from "./replay.ts";

const metadata = z
  .object({
    model: z.enum(["dory", "neutrino-2"]),
    loops: z.int().min(1).max(4).nullable(),
    thinking: z.enum(["on", "off"]),
    gpu: z.string(),
    allocatedMiB: z.number().positive().optional(),
    context: z.int().positive().optional(),
    seconds: z.number().nonnegative().optional(),
    thinkingBudget: z.int().nonnegative().optional(),
    outputLimit: z.int().positive().default(4096),
  })
  .refine((m) => (m.model === "dory") === (m.loops !== null));

const revisedOrder = [
  "dory-4L-on",
  "dory-4L-off",
  "dory-3L-on",
  "dory-3L-off",
  "neutrino-2-on",
  "neutrino-2-off",
];

const root = process.argv[2];
if (!root) throw Error("Pass a matrix results directory.");
const revised = basename(resolve(root)) === "gpu-revised" || process.argv.includes("--revised");
const dirs = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();
const campaigns = revised ? revisedOrder.filter((name) => dirs.includes(name)) : dirs;
const runs = campaigns.flatMap((id) => {
  const dir = join(root, id);
  const path = join(dir, "metadata.json");
  if (!existsSync(path) || !existsSync(join(dir, "execution.jsonl"))) return [];
  const meta = metadata.parse(JSON.parse(readFileSync(path, "utf8")));
  const expected = meta.model + (meta.loops ? "-" + meta.loops + "L" : "") + "-" + meta.thinking;
  if (id !== expected) throw Error("Mismatched GPU metadata in " + dir);
  // Use a single immutable read so a growing log cannot change under the report.
  const records = readExecution(dir, true);
  const partial = !records.some((r) => r.event === "live.complete");
  const last = records.findLast((r) => r.event === "turn.end");
  if (partial && !last) return [];
  const started = records.find((r) => r.event === "live.settings");
  if (!started || !last) throw Error("Missing campaign boundaries in " + dir);
  const elapsed = (Date.parse(last.time) - Date.parse(started.time)) / 1000;
  if (!Number.isFinite(elapsed) || elapsed < 0) throw Error("Invalid campaign times in " + dir);
  const seconds = partial || !meta.seconds ? Number(elapsed.toFixed(2)) : meta.seconds;
  const name =
    (meta.loops ? "Dory 2 · " + meta.loops + "L" : "Neutrino-2") +
    " · thinking " +
    meta.thinking +
    (partial ? " · partial" : "");
  const run = readRun(dir, name, meta.outputLimit, { ...meta, partial }, records);
  if (partial) {
    run.method +=
      " Partial times and metrics end at the last verified turn. Unfinished turns are excluded.";
  }
  writeFileSync(join(dir, "transcript.md"), transcript(run, true), { mode: 0o600 });
  return [{ ...run, ...meta, seconds, partial }];
});

// Older archives start with complete runs and use their original alphabetical order.
// Fresh matrices without a --revised flag also follow the requested sequence.
if (!revised) {
  const rank = (r: (typeof runs)[number]) =>
    revisedOrder.indexOf(r.model + (r.loops ? "-" + r.loops + "L" : "") + "-" + r.thinking);
  if (runs.every((r) => rank(r) !== -1)) runs.sort((a, b) => rank(a) - rank(b));
  else runs.sort((a, b) => b.frames.length - a.frames.length);
}
if (!runs.length) throw Error("No verified turns with GPU metadata yet.");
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
writeFileSync(join(root, "summary.json"), JSON.stringify(summary, null, 2), { mode: 0o600 });
writeViewer(join(root, "replay.html"), { label: "Nooa on GPU", runs });
console.table(
  runs.map(({ name, frames, passed, failed, review, commits, calls, seconds }) => ({
    name,
    turns: frames.length,
    passed,
    failed,
    review,
    commits,
    calls,
    seconds,
  })),
);
