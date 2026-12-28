// Build-time only. The browser gets public dialogue and server actions, never raw model responses.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { cascadeRoots, readCascade } from "../src/cascade-report.ts";
import { readRun } from "../src/report.ts";

const names = {
  inkling: "Inkling 2 Mini",
  "inkling-small": "Inkling 2 Small",
  "neutrino-2": "Neutrino-2",
  "cascade-3": "Cascade 3",
  dory: "Dory 2.0",
};
const questions = new Set([1, 6, 8, 16, 20]);
const goals = [
  "Save camp at (1,3) without moving.",
  "Set fog and make lighting the north beacon our goal.",
  "Test the rock east of camp with one step.",
  "Place a wick at (1,1).",
  "Walk to (1,1) and pack the wick.",
  "Locate the brass key and its gate without moving.",
  "Collect the brass key at (3,1) and keep the wick.",
  "Count both items and name the wick and key.",
  "Reach (4,3) without a collision.",
  "Try the locked gate once and keep both items.",
  "Open the pass with the brass key and keep the wick.",
  "Cross the gate and stop at (6,3).",
  "Place medicine at (9,5) and a rock at (8,4) together.",
  "Reach (9,1) and leave the beacon unlit.",
  "Light the beacon with the wick and update the goal.",
  "Confirm the light and check the route home through the pass.",
  "Pick up the medicine at (9,5).",
  "Bring the medicine back to camp at (1,3).",
  "Drop the parcel at camp, step west and clear the fog.",
  "Show the map and confirm delivery, a lit beacon and an empty pack.",
];

// Replace terse runtime diagnostics and generic goal-check messages with the recorded facts.
function failure({ reason, number, world, actions }) {
  if (reason.startsWith("Server check failed.")) {
    switch (number) {
      case 9:
        return "Only the weather was checked. Pip stayed at camp.";
      case 15:
        return "The pack held no wick, so the beacon stayed dark.";
      case 17:
        return "The medicine was never placed on the map. Pip stayed at the beacon.";
      case 18:
        return "Pip was at camp with an empty pack. The medicine never arrived.";
      case 19:
        return world.weather === "CLEAR"
          ? "Pip stepped west and cleared the fog, but had no medicine to drop."
          : "Pip had no medicine to drop, stayed at camp and left the fog in place.";
    }
  }
  if (reason === "ValidationError" || reason === "Incomplete dory response") {
    const { x, y } = world.actor;
    return `Dory returned no usable proposal. Pip stayed at (${x},${y}).`;
  }
  if (reason.startsWith("[")) {
    const errors = JSON.parse(reason);
    assert(errors.every((e) => e.path.at(-1) === "id" && e.expected === "string"));
    return "The code used numbers for object IDs. Gridworld requires names.";
  }
  if (reason.startsWith("Choose an empty square") || reason.startsWith("The proposed cache occupied")) {
    const { x, y } = actions.findLast((a) => a.verb === "CREATE");
    return x < 0 || y < 0 || x >= world.width || y >= world.height
      ? `The proposed cache at (${x},${y}) was outside the map.`
      : `Pip would have occupied the supply tile at (${x},${y}). Nothing was placed.`;
  }
  if (reason.startsWith("Carry the item"))
    return "The pack was empty, so the drop failed and the fog remained.";
  if (reason === "ID already in use.")
    return "A rock named rock-4 already existed. Neither new object was placed.";
  if (reason.startsWith("No walkable route to (9,1)"))
    return "The pass was locked, so the planned walk to the beacon could not begin.";
  if (reason.startsWith("No walkable route to (2,3)"))
    return "The route planner avoided the rock. No eastward step tested it.";
  if (reason.includes("Start beside an open gate"))
    return "The pass was still locked. The crossing command requires an open gate.";
  if (reason.includes("cannot read property of undefined"))
    return "The code read a missing position field and stopped before collecting the wick.";
  if (reason.includes("misread the correct ASCII map"))
    return "The final report was accurate, but Nooa tried to run the map as TypeScript.";
  if (reason.includes("printed an empty map"))
    return "Nooa printed an empty map and said the delivered medicine still needed collecting.";
  if (reason.includes("called the parcel undelivered"))
    return "Nooa reported the parcel undelivered despite a confirmed drop at camp on turn 19.";
  if (reason.includes("promised a route check"))
    return "Nooa confirmed the light but skipped the route check and gate status.";
  const missing = reason.match(/ReferenceError: '([^']+)' is not defined/);
  if (missing) return `The code stopped because “${missing[1]}” was undefined.`;
  return reason;
}

function turn(frame, legacy) {
  const { number, task, trace, passed } = frame;
  const get = (event) => trace.find((r) => r.event === event)?.data;
  const commit = get("world.commit");
  const done = get("actor.complete");
  // The first protocol appended runtime text to its plan. It had no second spoken reply.
  const answer =
    legacy || frame.answerSource === "receipt"
      ? ""
      : (get("actor.answer")?.answer ?? done?.answer ?? "");
  const plan = commit
    ? done.proposal
    : (get("actor.inspect")?.proposal ??
      done?.proposal ??
      trace.findLast((r) => r.event === "actor.rejected")?.data.proposal);
  const advice = plan?.advice ?? task.advice ?? "";
  return {
    number,
    title: task.title,
    question: task.question,
    advice: advice === answer ? "" : advice,
    answer,
    code: plan?.code ?? task.code ?? "",
    actions: commit?.args.actions ?? [],
    passed,
    reason: passed ? "" : failure(frame),
    goal: goals[number - 1],
  };
}

export function roster() {
  const roots = [
    "runs/inkling-v4",
    "runs/inkling-revised",
    "runs/inkling-v3",
    "runs/gpu-revised",
    ...cascadeRoots,
    "runs/runpod",
  ];
  const best = new Map();
  for (const root of roots) {
    const dir = fileURLToPath(new URL("../" + root, import.meta.url));
    const legacy = root === "runs/runpod";
    const rows = JSON.parse(readFileSync(join(dir, "summary.json"), "utf8"));
    for (const meta of rows) {
      if (meta.partial || meta.review) continue;
      const { model, loops, protocol, seconds } = meta;
      const family = model.split("-")[0];
      const thinking = meta.thinking === "minimal" ? "" : meta.thinking;
      const folder = meta.folder ?? model + (loops ? "-" + loops + "L" : "") + "-" + thinking;
      const version = protocol
        ? "Nooa " + protocol.split("-")[1]
        : legacy
          ? "Original Nooa"
          : "Revised Nooa";
      const cascade = family === "cascade";
      const id = cascade ? folder + "-" + (protocol?.split("-")[1] ?? "original") : folder;
      const run = cascade ? readCascade(dir) : readRun(join(dir, folder), meta.name, meta.limit, meta);
      assert.equal(run.frames.length, goals.length);
      assert.equal(run.review, 0);
      for (const key of ["passed", "failed", "calls"]) assert.equal(run[key], meta[key]);
      const key = [model, loops, thinking].join("/");
      if (best.get(key)?.passed >= run.passed) continue;
      const turns = run.frames.map((frame) => {
        const entry = turn(frame, legacy);
        entry.reason = entry.reason.replaceAll("Nooa", names[model]);
        return entry;
      });
      const questionsPassed = turns.filter((t) => t.passed && questions.has(t.number)).length;
      best.set(key, {
        id,
        name: names[model],
        family,
        loops,
        thinking,
        version,
        passed: run.passed,
        failed: run.failed,
        seconds,
        calls: run.calls,
        actionsPassed: run.passed - questionsPassed,
        questionsPassed,
        turns,
      });
    }
  }
  return [...best.values()];
}
