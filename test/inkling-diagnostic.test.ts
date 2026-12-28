import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { cell } from "../src/cell.ts";
import { outcome } from "../src/outcome.ts";
import { readRun } from "../src/report.ts";
import { simulate } from "../src/world.ts";

const dir = fileURLToPath(new URL("../runs/inkling-revised/small", import.meta.url));
const meta = JSON.parse(readFileSync(dir + "/metadata.json", "utf8"));
const { frames } = readRun(dir, meta.name, meta.outputLimit, meta);

// Freeze the model's choices. Re-evaluate action goals only, without inventing new answers.
async function replay(rename: boolean) {
  let world = frames[3]!.before;
  const failures = [];
  for (const f of frames.slice(3, 14)) {
    if (f.status !== "Committed") continue;
    let code = f.task.code!;
    if (rename && (f.number === 4 || f.number === 5)) {
      assert.match(code, /(?:create|pickup)\("cache"/);
      code = code.replace('"cache"', '"wick"');
    }
    const { actions } = await cell(code, world);
    const turn = simulate(world, world.revision, actions);
    if (!rename) assert.deepEqual(turn, { world: f.world, events: f.events });
    if (outcome(f.number, world, turn).passed === false) failures.push(f.number);
    world = turn.world;
  }
  return { world, failures };
}

test("Small's two item IDs account for five failed action checks through turn 14", async () => {
  assert.deepEqual((await replay(false)).failures, [4, 5, 7, 10, 11]);
  assert.deepEqual((await replay(true)).failures, []);
});

test("turn 15 separately needs object fields, actual fuel and a changed objective", async () => {
  const f = frames[14]!;
  const cells = f.trace.filter((r) => r.event === "cell.start").map((r) => String(r.data.code));
  assert.equal(cells.length, 2);
  await assert.rejects(cell(cells[0]!, f.before), /Unknown entity cache/);
  const original = cells[1]!;
  assert.match(original, /e\[1\] === "ITEM" && e\[0\] === "wick"/);
  const fixed = original.replace("e[1]", "e.kind").replace("e[0]", "e.id");
  const { world } = await replay(true);
  assert.deepEqual(world.actor.inventory, [{ id: "wick", kind: "ITEM" }]);
  for (const [code, start] of [
    [original, f.before],
    [fixed, f.before],
    [original, world],
  ] as const)
    assert.deepEqual((await cell(code, start)).actions, []);

  const { actions } = await cell(fixed, world);
  const lit = simulate(world, world.revision, actions);
  assert.deepEqual(
    lit.events.map((e) => e.outcome),
    ["LIT"],
  );
  assert.equal(outcome(15, world, lit).passed, false);
  const complete = await cell(fixed + '\nupdate({objective:"Bring medicine to camp"});', world);
  assert.equal(outcome(15, world, simulate(world, world.revision, complete.actions)).passed, true);
});
