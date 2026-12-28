import assert from "node:assert/strict";
import { test } from "node:test";
import { cascadeRules, checkCascadeScope } from "../src/cascade.ts";
import { cell, type Memory } from "../src/cell.ts";
import { tasks } from "../src/tasks.ts";
import { griswold, simulate } from "../src/world.ts";

const world = simulate(griswold(), 0, [
  { verb: "CREATE", id: "wick", kind: "ITEM", x: 1, y: 1 },
  { verb: "CREATE", id: "maple", kind: "ITEM", x: 2, y: 1 },
]).world;

async function check(question: string, code: string, memory: Memory = {}) {
  checkCascadeScope(question, await cell(code, world, memory), world, memory);
}

test("a pickup ends at collection unless the player asks for more", async () => {
  const question = "Take me to that cache and pack the wick.";
  const pickup = 'goTo(1,1); pickup("wick");';
  await check(question, pickup);
  for (const extra of [
    'goTo(9,1); light("north")',
    'unlock("pass")',
    'drop("wick")',
    'pickup("maple")',
    'move("WEST")',
    'update({weather:"CLEAR"})',
  ])
    await assert.rejects(check(question, pickup + extra), /End the turn at pickup/);
  await assert.rejects(check("Grab maple.", 'pickup("brass")'), /item the player named/);
  await check("Pick up the wick and then light the beacon.", pickup + 'goTo(9,1);light("north")');
  await check("Grab maple, then step east.", 'pickup("maple");move("EAST")');
  await check("Collect the key and open the gate.", 'pickup("brass");unlock("pass")');
});

test("fuel uses the exact wick ID, without restricting unrelated supplies", async () => {
  const request = "We need a wick. Please mark a supply cache.";
  await assert.rejects(check(request, 'create("cache","ITEM",1,2)'), /wick/);
  await assert.rejects(check("Collect the wick.", 'pickup("cache")'), /wick/);
  await check("Place an item on the map.", 'create("cache","ITEM",1,2)');
  assert.equal(cascadeRules("Add a marker to the map.").map, false);
});

test("respect requested stops, observations and explicit prohibitions", async () => {
  for (const q of [
    "Show the map.",
    "What am I carrying?",
    "List my inventory.",
    "Is the gate open?",
  ]) {
    assert.equal(cascadeRules(q).readOnly, true);
    await assert.rejects(check(q, 'move("EAST")'), /Read-only/);
    await check(q, "world.actor.inventory");
  }
  assert.equal(cascadeRules("Show the final map and confirm my pack.").map, true);
  await assert.rejects(
    check("Go to the lamp and stop before lighting it.", 'light("north")'),
    /stop first/,
  );
  await assert.rejects(check("Don't spend the key.", 'unlock("pass")'), /spends a key/);
  await check("Show my inventory, then walk south.", 'move("SOUTH")');
});

test("a return route targets the saved location, allowing other destinations when requested", async () => {
  const notes = { home: { x: 2, y: 5 } };
  const q = "Check the route back before we leave.";
  await assert.rejects(check(q, "checkRoute(world.actor.x,world.actor.y)", notes), /saved camp/);
  await check(q, "checkRoute(2,5)", notes);
  await check("Check a route back to the pass.", "checkRoute(4,3)", notes);
  await check("Check a path from home to the pass.", "checkRoute(4,3)", notes);
  await check("Check the path home.", "checkRoute(4,3)", {});
});

test("all scripted plans, including the compound handover, remain in scope", async () => {
  let before = griswold();
  let notes: Memory = {};
  for (const { question, code } of tasks) {
    const result = await cell(code, before, notes);
    checkCascadeScope(question, result, before, notes);
    if (result.actions.length) before = simulate(before, before.revision, result.actions).world;
    notes = result.memory;
  }
});
