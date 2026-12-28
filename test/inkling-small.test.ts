import assert from "node:assert/strict";
import { test } from "node:test";
import { Actor, receiptText } from "../src/actor.ts";
import { Advisor } from "../src/advisor.ts";
import { GridClient } from "../src/client.ts";
import { DropRecords } from "../src/inkling.ts";
import { scopedProtocol } from "../src/protocol.ts";
import { serve } from "../src/server.ts";
import { griswold, simulate } from "../src/world.ts";
import { outcome } from "../src/outcome.ts";
import { readRun } from "../src/report.ts";
import { readFileSync } from "node:fs";

test("only the requested adapter handles Small; incompatible model combinations fail", () => {
  assert.equal(scopedProtocol("inkling-small", ""), undefined);
  assert.equal(scopedProtocol("inkling-small", "inkling-v4"), "inkling-v4");
  assert.throws(() => scopedProtocol("inkling", "inkling-v4"));
  assert.throws(() => scopedProtocol("inkling-small", "cascade-v3"));
  assert.throws(() => scopedProtocol("dory", "inkling-v3"));
});

test("a return route needs measurement, and a previous valid inspection is enough", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  for (const promise of [false, true]) {
    const advisor = new Advisor();
    const actor = new Actor(grid, advisor, true, true, true);
    actor.memory.home = { x: 1, y: 2 };
    const phases: string[] = [];
    advisor.advise = async (obs) => {
      phases.push(obs.stage!);
      const inspect = {
        advice: "I’ll measure it.",
        code: "checkRoute(memory.home.x,memory.home.y)",
      };
      const answer = { advice: "Camp is one step north.", code: "" };
      if (obs.stage === "plan") return promise ? { ...inspect, code: "" } : inspect;
      if (obs.stage === "answer") return answer;
      const feedback = obs.feedback![0]!;
      assert.match(feedback.evidence, promise ? /Missing route evidence/ : /"distance":1/);
      return promise ? inspect : answer;
    };
    const plan = await actor.plan("Please check the route back to camp before we leave.");
    const receipt = await actor.execute();
    assert.equal(receipt.world.revision, 0);
    assert.deepEqual(phases, promise ? ["plan", "continue", "answer"] : ["plan", "continue"]);
    assert(plan.cell.output.some((s) => s.includes('"distance":1')));
  }
});

test("delivery evidence requires a confirmed drop on the saved tile and expires on pickup", () => {
  const drops = new DropRecords();
  const at = { x: 1, y: 2 };
  const made = simulate(griswold(), 0, [{ verb: "CREATE", kind: "ITEM", id: "food", ...at }]);
  drops.accept(made);
  assert.equal(drops.atCamp(at, made.world), undefined);
  const placed = simulate(made.world, 1, [
    { verb: "MOVE", direction: "NORTH" },
    { verb: "PICKUP", id: "food" },
    { verb: "DROP", id: "food" },
  ]);
  drops.accept(placed);
  assert.equal(drops.atCamp({ x: 1, y: 3 }, placed.world), undefined);
  assert.match(drops.atCamp(at, placed.world)!, /food was dropped/);
  assert(
    !receiptText(made.world, placed, "Did we deliver?", true).includes(placed.world.objective),
  );
  const picked = simulate(placed.world, 2, [{ verb: "PICKUP", id: "food" }]);
  drops.accept(picked);
  assert.equal(drops.atCamp(at, picked.world), undefined);
  assert.equal(drops.atCamp(at, placed.world), undefined);
});

test("Small v4's 15 action grades match the original rubric and replay the same server state", () => {
  const dir = "runs/inkling-v4/small-v4";
  const meta = JSON.parse(readFileSync(dir + "/metadata.json", "utf8"));
  const run = readRun(dir, meta.name, meta.outputLimit, meta);
  let actions = 0;
  for (const f of run.frames) {
    const turn = { world: f.world, events: f.events };
    const mark = outcome(f.number, f.before, turn);
    if (mark.passed !== null) {
      actions++;
      assert.equal(f.passed, mark.passed);
      assert.deepEqual(simulate(f.before, f.before.revision, f.actions), turn);
    }
    if (f.number === 20) assert(f.output.includes(f.world.map.join("\n")));
    assert.equal(f.trace.filter((e) => e.event === "world.commit").length, f.events.length ? 1 : 0);
  }
  assert.equal(actions, 15);
});
