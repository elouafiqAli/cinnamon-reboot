import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readExecution } from "../src/report.ts";
import { griswold, simulate } from "../src/world.ts";

const { expedition } = await import(new URL("../world/expedition.mjs", import.meta.url).href);
const entries = expedition();
const log = readExecution(fileURLToPath(new URL("../runs/inkling-v4/small-v4", import.meta.url)));
const records = (event: string) => log.filter((r) => r.event === event).map((r) => r.data);

test("Watch Nooa preserves every request, actual plan and final spoken answer", () => {
  const requests = records("turn.start");
  const replies = records("actor.complete");
  const inspections = records("actor.inspect");
  assert.equal(requests.length, 20);
  assert.equal(entries.length, requests.length);
  assert.equal(replies.length, requests.length);
  for (const [i, request] of requests.entries()) {
    const { number, title, question, advice, answer, code, passed } = entries[i];
    assert.deepEqual([number, title, question], [i + 1, request.title, request.question]);
    assert.equal(answer, replies[i]!.answer);
    assert.ok(typeof answer === "string" && answer.trim());
    assert.equal(passed, true);
    assert.notEqual(advice, answer);
    assert.doesNotMatch([question, advice, answer, code].join("\n"), /<\||\|>|\x00|\uFFFD/);
    const plan = [1, 6, 16, 20].includes(number) ? inspections.shift() : replies[i];
    assert.deepEqual({ advice: advice || answer, code }, plan?.proposal);
  }
  assert.equal(inspections.length, 0);
  assert.deepEqual([entries[7].code, entries[7].advice], ["", ""]);
});

test("playing only committed actions reproduces all 20 server snapshots and events", () => {
  let world = griswold();
  const receipts = records("actor.complete");
  const ends = records("turn.end");
  const commits = records("world.commit");
  const readOnly = [];
  assert.equal(ends.length, entries.length);
  for (const [i, end] of ends.entries()) {
    const { number, actions } = entries[i];
    assert.equal(number, end.number);
    assert.deepEqual(world, end.before);
    const turn = actions.length ? simulate(world, world.revision, actions) : { world, events: [] };
    if (actions.length) {
      assert.deepEqual(commits[world.revision], {
        args: { expectedRevision: world.revision, actions },
        turn,
      });
    } else readOnly.push(number);
    assert.deepEqual(turn, receipts[i]!.receipt);
    assert.deepEqual(turn.world, end.world);
    world = turn.world;
  }
  assert.deepEqual(readOnly, [1, 6, 8, 16, 20]);
  assert.equal(world.revision, 15);
  assert.equal(world.revision, commits.length);
});
