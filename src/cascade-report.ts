// Offline export only. Every turn is checked against the original campaign log.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { z } from "zod";
import { readExecution, readRun, transcript } from "./report.ts";
import { writeViewer } from "./replay.ts";

export const cascadeRoot = "runs/cascade-revised";
export const cascadeV2Root = "runs/cascade-v2";
export const cascadeV3Root = "runs/cascade-v3";
export const cascadeRoots = [cascadeRoot, cascadeV2Root, cascadeV3Root] as const;
const protocolNames = {
  "cascade-v2": "Nemotron Labs Cascade 3 · v2 · thinking on",
  "cascade-v3": "Cascade 3 · Nooa v3 · Q8_0 · thinking on",
};
const folder = "cascade-3";
const metadata = z.object({
  model: z.literal(folder),
  providerModel: z.literal("nvidia/Nemotron-Labs-Cascade-3-30B-A3B"),
  thinking: z.literal("on"),
  loops: z.null(),
  protocol: z.enum(["cascade-v2", "cascade-v3"]).optional(),
  name: z.string().min(1).optional(),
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
  const campaign = basename(resolve(root));
  if (cascadeRoots.some((path) => basename(path) === campaign)) {
    assert.equal(
      settings.protocol,
      campaign === basename(cascadeRoot) ? undefined : campaign,
      "Cascade protocol does not match the campaign directory.",
    );
  }
  const records = readExecution(dir, true);
  const partial = !records.some((r) => r.event === "live.complete");
  const first = records.find((r) => r.event === "live.settings");
  const last = records.findLast((r) => r.event === "turn.end");
  assert(first && last, "No verified Cascade turn recorded yet.");
  const seconds = partial
    ? (Date.parse(last.time) - Date.parse(first.time)) / 1000
    : settings.seconds;
  assert(seconds && Number.isFinite(seconds) && seconds > 0, "Missing Cascade campaign duration.");
  const variant =
    settings.name ??
    (settings.protocol
      ? protocolNames[settings.protocol]
      : "Nemotron Labs Cascade 3 · 30B-A3B · thinking on");
  const name = variant + (partial ? " · partial" : "");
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
    label:
      "NVIDIA · Nemotron Labs Cascade 3" +
      (run.protocol ? " · " + run.protocol.slice("cascade-".length) : ""),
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
