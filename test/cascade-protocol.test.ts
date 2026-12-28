import { test } from "node:test";
import assert from "node:assert/strict";
import { Actor } from "../src/actor.ts";
import { Advisor, ReplyFormatError } from "../src/advisor.ts";
import { GridClient } from "../src/client.ts";
import { serve } from "../src/server.ts";

test("a malformed plan gets one correction and a speech retry cannot replay the write", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const advisor = new Advisor();
  const grid = new GridClient(url);
  const actor = new Actor(grid, advisor, true);
  const phases: string[] = [];
  advisor.advise = async (obs) => {
    phases.push(obs.stage!);
    if (obs.stage === "plan") throw new ReplyFormatError("ValueError");
    if (obs.stage === "continue") {
      assert.equal(obs.feedback![0]!.status, "rejected");
      assert.equal(await grid.revision(), 0);
      return { advice: "West is clear.", code: 'move("WEST");' };
    }
    assert.equal(await grid.revision(), 1);
    if (!obs.retry) throw new ReplyFormatError("Empty response");
    return { advice: "We moved west.", code: "" };
  };
  await actor.plan("Walk one step west.");
  await actor.execute();
  assert.equal(actor.lastAnswer, "We moved west.");
  assert.equal(await grid.revision(), 1);
  assert.deepEqual(phases, ["plan", "continue", "answer", "answer"]);
});

test("a map inquiry displays the exact server rows without asking the model to draw", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  const advisor = new Advisor();
  const actor = new Actor(grid, advisor, true);
  advisor.advise = async (obs) => {
    assert.equal(obs.readOnly, true);
    assert.equal(obs.displayMap, true);
    assert(!("map" in obs.world));
    return { advice: "We're at camp.", code: "" };
  };
  const plan = await actor.plan("Show the current map and confirm my location.");
  const receipt = await actor.execute();
  assert.deepEqual(plan.cell.output, [receipt.world.map.join("\n")]);
  assert.equal(await grid.revision(), 0);
});

test("a valid extra action is rejected before the first preview can commit", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  const advisor = new Advisor();
  const actor = new Actor(grid, advisor, true);
  advisor.advise = async (obs) => {
    if (obs.stage === "answer") return { advice: "We have the key.", code: "" };
    const code = 'goTo(3,1);pickup("brass");';
    if (obs.stage === "plan")
      return { advice: "I'll pick up the key and walk east.", code: code + 'move("EAST");' };
    assert.match(obs.feedback![0]!.evidence, /End the turn at pickup/);
    return { advice: "I’ll only collect the key.", code };
  };
  await actor.plan("Pick up the brass key.");
  assert.equal(await grid.revision(), 0);
  const r = await actor.execute();
  assert.equal(r.world.actor.x, 3);
  assert.equal(r.world.revision, 1);
  assert.deepEqual(r.world.actor.inventory, [{ id: "brass", kind: "KEY" }]);
});

test("the marker check requests a real note without writing one on the model's behalf", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  const advisor = new Advisor();
  const actor = new Actor(grid, advisor, true, true);
  advisor.advise = async (obs) => {
    if (obs.stage === "plan") return { advice: "Should I record this?", code: "" };
    if (obs.stage === "continue") {
      assert.equal(obs.feedback![0]?.status, "rejected");
      assert.deepEqual(actor.memory, {});
      return {
        advice: "I'll save these coordinates.",
        code: "memory.home={x:world.actor.x,y:world.actor.y}",
      };
    }
    return { advice: "You're at (1,3), and I've marked it.", code: "" };
  };
  await actor.plan("Remember this spot so I can return.");
  await actor.execute();
  assert.deepEqual(actor.memory.home, { x: 1, y: 3 });
  assert.equal(await grid.revision(), 0);
});
