import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { readExecution } from "../src/report.ts";
import { actionsSchema, griswold, simulate } from "../src/world.ts";

const { roster } = await import(new URL("../world/roster.mjs", import.meta.url).href);
const turn = z.strictObject({
  number: z.int(),
  title: z.string().min(1),
  question: z.string().min(1),
  advice: z.string(),
  answer: z.string(),
  code: z.string(),
  actions: actionsSchema,
  passed: z.boolean(),
  reason: z.string().max(180),
  goal: z.string().min(1).max(80),
});
const agents = z
  .array(
    z.strictObject({
      id: z.string(),
      name: z.string().min(1),
      family: z.enum(["inkling", "dory", "cascade", "neutrino"]),
      loops: z.int().nullable(),
      thinking: z.enum(["", "on", "off"]),
      version: z.string().min(1),
      passed: z.int(),
      failed: z.int(),
      seconds: z.number().positive(),
      calls: z.int(),
      actionsPassed: z.int(),
      questionsPassed: z.int(),
      turns: z.array(turn).length(20),
    }),
  )
  .parse(roster());

const sources = new Map([
  ["small-v4", "inkling-v4/small-v4"],
  ["mini", "inkling-revised/mini"],
  ["cascade-3-v3", "cascade-v3/cascade-3"],
  ...["dory-4L-on", "dory-4L-off", "dory-3L-on", "dory-3L-off", "neutrino-2-on", "neutrino-2-off"].map(
    (id) => [id, "gpu-revised/" + id] as const,
  ),
  ...["dory-2L-off", "dory-1L-on", "dory-1L-off"].map((id) => [id, "runpod/" + id] as const),
]);
const runs = new URL("../runs/", import.meta.url);

test("best complete recordings match the two published scoreboards", () => {
  assert.equal(agents.length, sources.size);
  assert.deepEqual(new Set(agents.map((a) => a.id)), new Set(sources.keys()));
  for (const a of agents) {
    const original = sources.get(a.id)!.startsWith("runpod/");
    const csv = original ? "runpod/campaigns.csv" : "comparison.csv";
    const line = readFileSync(new URL(csv, runs), "utf8")
      .split(/\r?\n/)
      .find((s) => s.startsWith(a.id + ","))!;
    // Only the common prefix and final scores are needed. Hardware names in between may contain commas.
    assert.deepEqual(
      line.split(",").slice(0, 9),
      [
        a.id,
        "20",
        "False",
        a.passed,
        a.failed,
        0,
        a.turns.filter((t) => t.actions.length).length,
        a.seconds,
        a.calls,
      ].map(String),
    );
    const wins = a.turns.filter((t) => t.passed);
    assert.equal(a.passed, wins.length);
    assert.equal(a.failed, 20 - wins.length);
    assert.equal(a.questionsPassed, wins.filter((t) => [1, 6, 8, 16, 20].includes(t.number)).length);
    assert.equal(a.actionsPassed, wins.length - a.questionsPassed);
    if (!original)
      assert.deepEqual(line.split(",").slice(-2).map(Number), [a.actionsPassed, a.questionsPassed]);
    assert.equal(a.thinking === "", a.family === "inkling");
    assert.equal(a.loops !== null, a.family === "dory");
    assert.equal(a.version === "Original Nooa", original);
  }
});

test("all 240 turns preserve public dialogue, reviewed outcomes, committed actions and world state", () => {
  for (const agent of agents) {
    const dir = fileURLToPath(new URL(sources.get(agent.id)!, runs));
    const log = readExecution(dir);
    const reviews = JSON.parse(readFileSync(dir + "/review.json", "utf8")).turns;
    const starts = log.flatMap((e, i) => (e.event === "turn.start" ? [i] : []));
    assert.equal(starts.length, 20);
    let world = griswold();
    for (const [i, t] of agent.turns.entries()) {
      const trace = log.slice(starts[i], starts[i + 1]);
      const get = (name: string) => trace.find((r) => r.event === name)?.data;
      const request = get("turn.start")!;
      assert.deepEqual(
        [t.number, t.title, t.question],
        [request.number, request.title, request.question],
      );
      assert.equal(t.passed, reviews[i].passed);
      assert.equal(t.reason === "", t.passed);
      assert.doesNotMatch(t.reason, /ValidationError|Server check failed|TypeScript cell failed/);
      assert.doesNotMatch(t.answer + t.code + t.advice, /<\||\|>|<think|\uFFFD/i);
      const proposals = trace
        .filter((e) => e.event === "advisor.response")
        .map((e) => e.data.proposal as { advice: string; code: string } | undefined);
      if (t.advice) assert.ok(proposals.some((p) => p?.advice === t.advice));
      if (t.code) assert.ok(proposals.some((p) => p?.code === t.code));
      if (t.answer)
        assert.equal(t.answer, get("actor.answer")?.answer ?? get("actor.complete")?.answer);
      if (t.advice) assert.notEqual(t.advice, t.answer);
      const end = get("turn.end")!;
      assert.deepEqual(world, end.before);
      const committed = get("world.commit");
      const result = t.actions.length
        ? simulate(world, world.revision, t.actions)
        : { world, events: [] };
      assert.deepEqual(
        committed,
        t.actions.length
          ? {
              args: { expectedRevision: world.revision, actions: t.actions },
              turn: result,
            }
          : undefined,
      );
      assert.deepEqual(result.world, end.world);
      if (get("actor.complete")) assert.deepEqual(result, get("actor.complete")!.receipt);
      world = result.world;
    }
  }
});
