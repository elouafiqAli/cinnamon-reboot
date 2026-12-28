import assert from "node:assert/strict";
import { test } from "node:test";
import { route, simulate, type World } from "../src/world.ts";

const { initial, goals, interaction } = await import(
  new URL("../world/quest.js", import.meta.url).href
);
const travel = (world: World, { x, y }: { x: number; y: number }) =>
  simulate(world, world.revision, [{ verb: "GOTO", x, y }]).world;

test("Pip can follow the six trail markers all the way home", () => {
  let world: World = initial();
  assert.equal(interaction(world), null);
  assert.throws(() => route(world, { x: 8, y: 4 }), /No walkable route/);
  const icons = ["wick", "key", "gate", "beacon", "medicine", "camp"];
  const verbs = ["PICKUP", "PICKUP", "UNLOCK", "LIGHT", "PICKUP", "DROP"];
  for (const [i, icon] of icons.entries()) {
    const list = goals(world);
    assert.equal(list.length, icons.length);
    assert.deepEqual(
      list.map((g: { done: boolean }) => g.done),
      icons.map((_, j) => j < i),
    );
    const target = list[i];
    assert.equal(target.icon, icon);
    assert.ok(target.name && target.hint);
    assert.ok(route(world, target).length);
    world = travel(world, target);
    const option = interaction(world);
    assert.equal(option.icon, icon);
    assert.equal(option.action.verb, verbs[i]);
    world = simulate(world, world.revision, [option.action]).world;
    assert.equal(interaction(world), null);
  }
  assert.deepEqual(world.actor, { x: 1, y: 3, inventory: [] });
  assert.ok(world.entities.some((e) => e.id === "medicine" && e.x === 1 && e.y === 3));
  world = travel(world, { x: 0, y: 3 });
  world = travel(world, { x: 1, y: 3 });
  assert.equal(interaction(world), null);
  assert.ok(goals(world).every((g: { done: boolean }) => g.done));
});

test("Nooa explains missing items and allows the key and parcel to come first", () => {
  let world: World = initial();
  const visit = (x: number, y: number, expected: string) => {
    world = travel(world, { x, y });
    const option = interaction(world);
    assert.equal(option.icon, expected);
    return option;
  };
  const act = (x: number, y: number, icon: string) => {
    const { action } = visit(x, y, icon);
    world = simulate(world, world.revision, [action]).world;
  };
  const blocked = (x: number, y: number, icon: string, reason: RegExp) => {
    const option = visit(x, y, icon);
    assert.ok(!("action" in option));
    assert.match(option.hint, reason);
  };
  blocked(4, 3, "gate", /brass key/);
  act(3, 1, "key");
  act(4, 3, "gate");
  blocked(9, 1, "beacon", /wick/);
  act(9, 5, "medicine");
  blocked(1, 3, "camp", /beacon/);
  assert.deepEqual(
    goals(world).map((g: { done: boolean }) => g.done),
    [false, true, true, false, true, false],
  );
  act(1, 1, "wick");
  act(9, 1, "beacon");
  act(1, 3, "camp");
  assert.equal(interaction(world), null);
  assert.ok(goals(world).every((g: { done: boolean }) => g.done));
});
