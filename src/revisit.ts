// Reproduce a few difficult requests from their recorded starting states.
// Previous authoritative mutations reconstruct each world. The previous solution
// for the tested turn, its goal, and later turns are never sent to Nooa.
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { Actor } from "./actor.ts";
import { Advisor } from "./advisor.ts";
import { GridClient } from "./client.ts";
import type { ActionInput } from "./generated.ts";
import { log, logPath, errorText } from "./log.ts";
import { readRun, transcript } from "./report.ts";
import { writeViewer } from "./replay.ts";
import { serve } from "./server.ts";
import { tasks } from "./tasks.ts";

const mode = process.argv[2] ?? "run";
const folder = process.argv[3] ?? logPath.replace(".jsonl", "-neutrino");
const original = (thinking: string) =>
  readRun("runs/runpod/neutrino-2-" + thinking, "Original", 4096, {
    model: "neutrino-2",
    thinking,
    loops: null,
  });
const baselines = { off: original("off"), on: original("on") };
type Case = { number: number; thinking: "on" | "off" };
const selected = process.argv.slice(4).map(Number);
const examples: Case[] = [
  { number: 9, thinking: "on" },
  { number: 12, thinking: "on" },
  { number: 13, thinking: "on" },
  { number: 7, thinking: "off" },
];
const scenarios = selected.length
  ? examples.filter((example) => selected.includes(example.number))
  : examples;
if (selected.length && selected.length !== scenarios.length)
  throw Error("Select distinct recorded case numbers from 9, 12, 13 and 7.");
function source(s: Case) {
  const run = baselines[s.thinking];
  const frame = run.frames[s.number - 1]!;
  const start = frame.trace[0]!.data;
  const observation = frame.trace.find((e) => e.event === "advisor.request")!.data.observation as {
    recent: string[][];
  };
  return { run, frame, start, observation };
}

async function testCase(s: Case, advisor: Advisor, dry: boolean) {
  const { run, frame, start, observation } = source(s);
  const { question, title, expected } = tasks[s.number - 1]!;
  const { url, server } = await serve();
  try {
    const client = new GridClient(url);
    for (const earlier of run.frames.slice(0, s.number - 1)) {
      const write = earlier.trace.find((e) => e.event === "world.commit");
      if (write) {
        const { expectedRevision, actions } = write.data.args as {
          expectedRevision: number;
          actions: ActionInput[];
        };
        const receipt = await client.play(expectedRevision, actions);
        assert.deepEqual(receipt.world, earlier.world);
      }
    }
    const before = await client.observe();
    assert.deepEqual(before, frame.before);
    console.log("Restored", s.number, title, "r" + before.revision);
    if (dry) return;
    const actor = new Actor(client, advisor);
    actor.memory = structuredClone(start.memory as Record<string, unknown>);
    actor.history = observation.recent.map((r) => ({ question: r[0]!, summary: r[1]! }));
    log("turn.start", {
      number: s.number,
      question,
      title,
      expected,
      memory: actor.memory,
      baseline: s.thinking,
    });
    let error, receipt;
    try {
      await actor.plan(question);
      receipt = await actor.execute();
    } catch (e) {
      error = errorText(e);
      actor.cancel();
      log("turn.error", { number: s.number, error });
      if (/HTTP [45]\d\d|worker stopped|ConnectError|Timeout|Unexpected .* model/.test(error))
        throw e;
    }
    const world = await client.observe();
    const verified = isDeepStrictEqual(receipt?.world ?? before, world);
    log("turn.end", { number: s.number, before, world, verified, memory: actor.memory, error });
    assert(verified);
    console.log("Verified", s.number, world.actor.x, world.actor.y, error ?? "OK");
  } finally {
    server.close();
  }
}

function render() {
  const requested = JSON.parse(readFileSync(folder + "/cases.json", "utf8")) as Case[];
  const partial = mode === "partial";
  const run = readRun(
    folder,
    partial ? "Early trial · CPU · thinking off" : "Revised Nooa · CPU · thinking off",
    4096,
    {
      model: "neutrino-2",
      thinking: "off",
      loops: null,
      cases: requested.map((s) => s.number),
      partial,
    },
  );
  const cases = requested.slice(0, run.frames.length);
  const prior = cases.map((s) => source(s).frame);
  const frames = prior.map((f, i) => {
    assert.deepEqual(f.before, run.frames[i]!.before);
    return { ...f, task: { ...f.task } };
  });
  const baseline = {
    ...run,
    name: "Recorded Neutrino-2 · GPU",
    frames,
    calls: frames.reduce((a, f) => a + f.calls, 0),
    passed: frames.filter((f) => f.passed).length,
    failed: frames.filter((f) => f.passed === false).length,
    review: 0,
    inputs: frames.reduce((a, f) => a + f.usage.prompt_tokens, 0),
    outputs: frames.reduce((a, f) => a + f.usage.completion_tokens, 0),
    complete: frames.filter((f) => f.complete).length,
    commits: frames.filter((f) => f.status === "Committed").length,
  };
  for (const [i, s] of cases.entries()) {
    const label = "Task " + s.number + " · " + frames[i]!.task.title;
    frames[i]!.task.title = label + " · thinking " + s.thinking;
    run.frames[i]!.task.title = label;
  }
  const method =
    "Each example restores its original world and notes. These selected cases illustrate behavior. The overall benchmark is separate.";
  run.method = method + " " + run.method;
  baseline.method = method + " The original setting is shown in each title.";
  writeViewer(folder + "/replay.html", {
    label: partial ? "Neutrino-2 · Early trial" : "Neutrino-2 · Before and after",
    runs: [run, baseline],
  });
  writeFileSync(
    folder + "/transcript.md",
    transcript(run, true).replace(
      "One fresh world with up to one read-only inspection per turn.",
      "Independent starting states from the original runs.",
    ),
  );
  console.log(
    folder + "/replay.html",
    run.passed,
    "passed,",
    run.failed,
    "failed,",
    run.review,
    "for review",
  );
}

if (mode === "report" || mode === "partial") render();
else {
  const dry = mode === "verify";
  if (!dry) {
    assert.equal(mode, "run");
    process.env.GRID_MODEL = "neutrino-2";
    process.env.GRID_THINKING = "off";
    mkdirSync(folder, { mode: 0o700 });
    console.log("Log", logPath, "Preview", folder);
    log("live.settings", { backend: "neutrino-2", thinking: "off" });
  }
  const advisor = new Advisor();
  try {
    for (const s of scenarios) await testCase(s, advisor, dry);
    if (!dry) {
      log("live.complete", { count: scenarios.length });
      copyFileSync(logPath, folder + "/execution.jsonl");
      writeFileSync(folder + "/cases.json", JSON.stringify(scenarios, null, 2));
      render();
    }
  } finally {
    advisor.close();
  }
}
