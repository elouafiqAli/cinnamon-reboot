// Offline export only. Every turn is checked against the original campaign log.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { readExecution, readRun, transcript } from "./report.ts";
import { writeViewer } from "./replay.ts";

export const cascadeRoot = "runs/cascade-revised";
const folder = "cascade-3";
const metadata = z.object({
  model: z.literal(folder),
  providerModel: z.literal("nvidia/Nemotron-Labs-Cascade-3-30B-A3B"),
  thinking: z.literal("on"),
  loops: z.null(),
  name: z.string().min(1).default("Nemotron Labs Cascade 3 · 30B-A3B · thinking on"),
  gpu: z.string().min(1),
  context: z.int().positive(),
  outputLimit: z.int().positive(),
  temperature: z.number().nonnegative().optional(),
  allocatedMiB: z.number().positive().optional(),
  thinkingBudget: z.int().nonnegative().optional(),
  seconds: z.number().positive().optional(),
});

export function readCascade(root: string) {
  const dir = join(root, folder);
  const settings = metadata.parse(JSON.parse(readFileSync(join(dir, "metadata.json"), "utf8")));
  const records = readExecution(dir, true);
  const partial = !records.some((r) => r.event === "live.complete");
  const first = records.find((r) => r.event === "live.settings");
  const last = records.findLast((r) => r.event === "turn.end");
  assert(first && last, "No verified Cascade turn recorded yet.");
  const seconds = partial
    ? (Date.parse(last.time) - Date.parse(first.time)) / 1000
    : settings.seconds;
  assert(seconds && Number.isFinite(seconds) && seconds > 0, "Missing Cascade campaign duration.");
  const name = settings.name + (partial ? " · partial" : "");
  const run = readRun(dir, name, settings.outputLimit, { ...settings, partial }, records);
  if (partial) run.method += " The preview ends at the last verified turn.";
  return { ...settings, ...run, folder, seconds, partial };
}

if (import.meta.main) {
  const root = process.argv[2] ?? cascadeRoot;
  const run = readCascade(root);
  const { frames, ...stats } = run;
  const turns = frames.map((f) => ({
    number: f.number,
    title: f.task.title,
    passed: f.passed,
    reason: f.reason,
    status: f.status,
    calls: f.calls,
    stages: f.stages,
    answerSource: f.answerSource,
    usage: f.usage,
  }));
  writeFileSync(join(root, folder, "transcript.md"), transcript(run, true), { mode: 0o600 });
  writeFileSync(join(root, "summary.json"), JSON.stringify([{ ...stats, turns }], null, 2) + "\n", {
    mode: 0o600,
  });
  writeViewer(join(root, "replay.html"), {
    label: "NVIDIA · Nemotron Labs Cascade 3",
    runs: [run],
  });
  console.table([
    {
      name: run.name,
      turns: frames.length,
      passed: run.passed,
      failed: run.failed,
      review: run.review,
      calls: run.calls,
      commits: run.commits,
      seconds: run.seconds,
    },
  ]);
}
