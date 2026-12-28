import { outcome } from "../src/outcome.ts";
import { context } from "../src/context.ts";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { serve } from "../src/server.ts";
import { cell } from "../src/cell.ts";
import { griswold, simulate } from "../src/world.ts";
import { GridClient } from "../src/client.ts";
import { Actor } from "../src/actor.ts";
import { Advisor } from "../src/advisor.ts";
import { tasks } from "../src/tasks.ts";

test("bounds, walls and a locked gate block the actor", () => {
  const start = griswold();
  const { world, events } = simulate(start, 0, [
    { verb: "MOVE", direction: "EAST" },
    { verb: "MOVE", direction: "WEST" },
    { verb: "MOVE", direction: "WEST" },
  ]);
  assert.deepEqual(
    events.map((e) => e.outcome),
    ["COLLISION", "MOVED", "COLLISION"],
  );
  assert.equal(world.actor.x, 0);
  assert.equal(start.actor.x, 1);
  assert.throws(() => simulate(start, 0, [{ verb: "GOTO", x: 6, y: 3 }]), /No walkable/);
  assert.throws(
    () =>
      simulate(start, 0, [
        { verb: "GOTO", x: 4, y: 3 },
        { verb: "UNLOCK", id: "pass" },
      ]),
    /key is required/,
  );
});

test("invalid entities, duplicate pickups and bad updates are rejected", () => {
  const start = griswold();
  const create = { verb: "CREATE", id: "pack", kind: "ITEM", x: 0, y: 0 };
  for (const fields of [{ id: "brass" }, { x: -1 }, { x: 11 }, { x: 1, y: 3 }, { x: 2, y: 2 }]) {
    assert.throws(() => simulate(start, 0, [{ ...create, ...fields }]));
  }
  assert.throws(() => simulate(start, 0, [{ verb: "UPDATE" }]), /weather or objective/);
  assert.throws(() => simulate(start, 0, [{ verb: "PICKUP", id: "brass" }]), /No collectible/);
  assert.throws(
    () =>
      simulate(start, 0, [
        { verb: "GOTO", x: 3, y: 1 },
        { verb: "PICKUP", id: "brass" },
        { ...create, id: "brass" },
      ]),
    /already in use/,
  );
  assert.throws(
    () =>
      simulate(start, 0, [
        create,
        { verb: "GOTO", x: 0, y: 0 },
        { verb: "PICKUP", id: "pack" },
        { verb: "PICKUP", id: "pack" },
      ]),
    /No collectible/,
  );
  assert.deepEqual(start, griswold());
});

test("cells support TS and memory but cannot access Node or hang the actor", async () => {
  const start = griswold();
  const plan = await cell("const n:number=3;memory.counter=n;say(n);world.actor.x=55;", start);
  assert.equal(start.actor.x, 1);
  assert.deepEqual(plan.output, ["3"]);
  const second = await cell("say(memory.counter+1);", start, plan.memory);
  assert.deepEqual(second.output, ["4"]);
  await assert.rejects(cell("process.env", start), /not defined/);
  await assert.rejects(cell("fetch('x')", start), /not defined/);
  await assert.rejects(cell("while(true){}", start), /interrupted/);
  await assert.rejects(cell("const = ;", start));
  await assert.rejects(cell('move("UP")', start));
  await assert.rejects(cell('for(let i=0;i<33;i++) move("WEST");', start));
});

test("preview is read-only, cancellation drops memory, stale clients and partial turns fail", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  const actor = new Actor(grid, new Advisor());
  const state = await grid.observe();
  assert.deepEqual(await grid.map(), state.map);
  assert.deepEqual((await grid.raw("{ gridMap }")).gridMap, state.map);
  const plan = await actor.plan("go north", { code: 'memory.moved=true; move("NORTH");' });
  assert.equal(plan.preview.world.actor.y, 2);
  assert.deepEqual(await grid.observe(), state);
  actor.cancel();
  assert.deepEqual(actor.memory, {});
  await assert.rejects(actor.execute(), /No pending/);
  await assert.rejects(
    grid.play(0, [
      { verb: "UPDATE", weather: "RAIN" },
      { verb: "PICKUP", id: "brass" },
    ]),
    /No collectible/,
  );
  assert.deepEqual(await grid.observe(), state);
  await actor.plan("walk", { code: 'memory.tentative=1;move("WEST")' });
  await grid.play(0, [{ verb: "UPDATE", weather: "FOG" }]);
  await assert.rejects(actor.execute(), /Stale/);
  assert.deepEqual(actor.memory, {});
  assert.deepEqual((await grid.observe()).actor, state.actor);
  assert.equal((await grid.observe()).weather, "FOG");
  await assert.rejects(grid.raw("{ gridWorld { doesNotExist } }"), /Cannot query/);
});

test("20 NOOA conversations use the generated HTTP client and match their previews", async (t) => {
  const { url, server } = await serve();
  const advisor = new Advisor();
  t.after(() => {
    advisor.close();
    server.close();
  });
  const actor = new Actor(new GridClient(url), advisor);
  const outcomes: string[] = [];
  const checks = [
    ["", 1, 3, ""],
    ["UPDATED", 1, 3, ""],
    ["COLLISION", 1, 3, ""],
    ["CREATED", 1, 3, ""],
    ["PICKED_UP", 1, 1, "wick"],
    ["", 1, 1, "wick"],
    ["PICKED_UP", 3, 1, "wick,brass"],
    ["", 3, 1, "wick,brass"],
    ["ARRIVED", 4, 3, "wick,brass"],
    ["COLLISION", 4, 3, "wick,brass"],
    ["UNLOCKED", 4, 3, "wick"],
    ["ARRIVED", 6, 3, "wick"],
    ["CREATED", 6, 3, "wick"],
    ["ARRIVED", 9, 1, "wick"],
    ["UPDATED", 9, 1, ""],
    ["", 9, 1, ""],
    ["PICKED_UP", 9, 5, "medicine"],
    ["ARRIVED", 1, 3, "medicine"],
    ["UPDATED", 0, 3, ""],
    ["", 0, 3, ""],
  ];
  assert.equal(tasks.length, 20);
  for (const [index, task] of tasks.entries()) {
    const { question, advice, code } = task;
    const plan = await actor.plan(question, { script: { advice, code } });
    const receipt = await actor.execute();
    assert.deepEqual(receipt, plan.preview, task.title);
    assert.equal(
      outcome(index + 1, plan.before, receipt).passed,
      [1, 6, 8, 16, 20].includes(index + 1) ? null : true,
      task.title,
    );
    if (index === 8)
      assert.equal(outcome(9, plan.before, { world: plan.before, events: [] }).passed, false);
    const { x, y, inventory } = receipt.world.actor;
    assert.deepEqual(
      [receipt.events.at(-1)?.outcome ?? "", x, y, inventory.map((i) => i.id).join(",")],
      checks[index],
      task.title,
    );
    outcomes.push(...receipt.events.map((e) => e.outcome));
    if (index === 7) assert.equal(JSON.parse(plan.cell.output[0]!).count, 2);
    if (index === 19)
      assert.deepEqual(JSON.parse(plan.cell.output[0]!), { lit: true, delivered: true, pack: [] });
  }
  const end = await actor.grid.observe();
  assert.equal(end.revision, 15);
  assert.equal(end.weather, "CLEAR");
  assert.equal(end.objective, "Delivery complete");
  assert.equal(end.map[1]![9], "B");
  assert.equal(end.map[3]![1], "*");
  assert.equal(outcomes.filter((x) => x === "COLLISION").length, 2);
});

test("queued terminal input drains after EOF and commits the preview", () => {
  const output = execFileSync(process.execPath, ["src/terminal.ts"], {
    env: { ...process.env, GRID_URL: "" },
    input: [
      'ts move("NORTH")',
      "run",
      "gql { gridWorld { revision actor { x y } } }",
      "ts const y:number = world.actor.y; say(y)",
      "quit",
    ].join("\n"),
    encoding: "utf8",
    timeout: 60000,
  });
  assert.match(output, /Preview\s+NORTH to \(1,2\)/);
  assert.match(output, /"revision": 1/);
  assert.match(output, /"y": 2/);
  assert.match(output, /Observation only/);
});

test("advisor requests project relevant entities and small notes only", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  const start = await grid.observe();
  const brief = await context(
    grid,
    "Where is the key?",
    { home: { x: 1, y: 3 }, map: start.map, huge: "x".repeat(1000) },
    [
      { question: "old", summary: "old" },
      { question: "camp", summary: "saved" },
      { question: "cache", summary: "found" },
    ],
  );
  assert.deepEqual(brief.memory, { home: { x: 1, y: 3 } });
  assert.equal(brief.recent.length, 2);
  assert(!("map" in brief.world) && !("entities" in brief.world));
  assert.deepEqual(brief.world.objects.map((o) => o[0]).sort(), ["brass", "pass", "rock-3"]);
  assert.equal((await grid.brief(["crag"], [])).focus[0]?.id, "crag");
  assert((await grid.brief([], ["WALL", "BEACON"])).focus.length <= 10);
  const rev = await grid.revision();
  await grid.play(rev, [{ verb: "UPDATE", weather: "RAIN" }]);
  await assert.rejects(grid.snapshot(rev), /Stale/);
});

test("route checks stay read-only even when a model tries to queue a move", async (t) => {
  const { url, server } = await serve();
  const advisor = new Advisor();
  t.after(() => {
    advisor.close();
    server.close();
  });
  const grid = new GridClient(url);
  const actor = new Actor(grid, advisor);
  const q = "Wait. Check the route before we leave.";
  await assert.rejects(
    actor.plan(q, { script: { advice: "Check", code: "say(goTo(1,1));" } }),
    /read-only/,
  );
  assert.equal(actor.pending, undefined);
  const plan = await actor.plan(q, { script: { advice: "Check", code: "checkRoute(1,1);" } });
  assert.equal(plan.cell.actions.length, 0);
  assert.equal(JSON.parse(plan.cell.output[0]!).distance, 2);
  await actor.execute();
  assert.deepEqual(await grid.observe(), griswold());
});

test("cross uses the open gate and print supports the recorded output call", async () => {
  const w = griswold();
  await assert.rejects(cell('cross("pass")', w), /open gate/);
  const start = simulate(w, 0, [
    { verb: "GOTO", x: 3, y: 1 },
    { verb: "PICKUP", id: "brass" },
    { verb: "GOTO", x: 4, y: 3 },
    { verb: "UNLOCK", id: "pass" },
  ]).world;
  const plan = await cell('cross("pass");', start);
  assert.equal(simulate(start, 1, plan.actions).world.actor.x, 6);
  const printed = await cell(
    'print(world.map.join("\\n")); print(world.actor); print(world.entities)',
    w,
  );
  assert.equal(printed.output.length, 3);
  assert.deepEqual(printed.actions, []);
});

test("print alone answers, then an inspection guides a conditional loop and real pickup", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  const advisor = new Advisor();
  const actor = new Actor(grid, advisor);
  let calls = 0;
  advisor.advise = async (observation) => {
    ++calls;
    if (calls === 1) return { advice: "", code: "print(world.name)" };
    if (calls === 2 && observation.stage === "continue")
      return { advice: "We landed in Griswold.", code: "" };
    if (observation.stage === "answer")
      return { advice: "The brass key is in your pack.", code: "" };
    if (!observation.finalCell)
      return { advice: "", code: 'print(entity("brass").x)', again: true };
    assert.equal(observation.inspection, "3");
    return {
      advice: "",
      code: `
      const key = entity("brass");
      if (key.kind === "KEY") {
        print("Heading to the brass key");
        for (let i: number = 0; i < 2; i++) move("NORTH");
        for (let i = 0; i < 2; i++) move("EAST");
        pickup(key.id);
      } else print("Key unavailable");
    `,
    };
  };
  const inquiry = await actor.plan("Where are we?");
  assert.deepEqual(inquiry.cell.output, ["Griswold"]);
  assert.equal((await actor.execute()).world.revision, 0);
  const plan = await actor.plan("Find and pick up the key.");
  assert.deepEqual(plan.cell.output, ["3", "Heading to the brass key"]);
  assert.equal(calls, 4);
  assert.deepEqual(await grid.observe(), griswold());
  const receipt = await actor.execute();
  assert.deepEqual(
    receipt.events.map((e) => e.outcome),
    ["MOVED", "MOVED", "MOVED", "MOVED", "PICKED_UP"],
  );
  assert.equal((await grid.observe()).actor.inventory[0]?.id, "brass");
  assert.equal(actor.lastAnswer, "The brass key is in your pack.");
  assert.equal(calls, 5);
});

test("inspections cannot write, repeat indefinitely, or override a read-only request", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  const advisor = new Advisor();
  const actor = new Actor(grid, advisor);
  const inspect = { advice: "", code: "memory.test=1;print(world.name)", again: true };
  advisor.advise = async () => ({ ...inspect, code: 'print(1);move("NORTH")' });
  await assert.rejects(actor.plan("Move"), /read-only inspection/);
  advisor.advise = async () => inspect;
  await assert.rejects(actor.plan("Check"), /Only one inspection/);
  advisor.advise = async (obs) => (obs.finalCell ? { advice: "", code: 'move("NORTH")' } : inspect);
  await assert.rejects(actor.plan("Wait. Check the route."), /read-only inquiry/);
  assert.deepEqual(actor.memory, {});
  assert.deepEqual(await grid.observe(), griswold());
});

test("a bare expression, safe lookup and route are visible without print", async () => {
  const bare = await cell("const weather:string=world.weather;", griswold());
  assert(bare.trace.some((s) => s.includes('weather → "CLEAR"')));
  const value = await cell("world.actor.inventory.length", griswold());
  assert(value.trace.some((line) => line === "value → 0"));
  const found = await cell(
    'const med=findEntity("medicine"); if(!med && checkRoute(1,1).reachable) {tile(1,1);move("NORTH")}',
    griswold(),
  );
  assert(found.trace.some((s) => s.includes("entity(medicine) → null")));
  assert(found.trace.some((s) => s.includes("tile(1,1)")));
  assert(found.trace.some((s) => s.includes("Queued 1")));
  assert.equal(JSON.parse(found.output[0]!).distance, 2);
  assert.equal(found.actions.length, 1);
});

test("Nooa receives the guide, original plan and authoritative before/after result, once", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const advisor = new Advisor();
  const grid = new GridClient(url);
  const actor = new Actor(grid, advisor);
  const phases: string[] = [];
  advisor.advise = async (obs) => {
    phases.push(obs.stage!);
    assert(obs.fieldGuide.some((s) => s.includes("ridge")));
    assert(!("map" in obs.world));
    if (obs.stage === "plan")
      return {
        advice: "The rocks block our eastern path. I’ll check the trail.",
        code: "checkRoute(1,1)",
      };
    assert(obs.feedback?.[0]?.plan.includes("rocks"));
    assert(obs.feedback?.[0]?.evidence.includes('"distance":2'));
    if (obs.stage === "continue")
      return {
        advice: "The trail is clear. I’ll walk north.",
        code: "goTo(1,1); print(world.actor.y);",
      };
    const final = obs.feedback?.at(-1)!;
    assert.equal(final.status, "committed");
    assert.match(final.evidence, /Position \(1,1\)/);
    assert.match(final.evidence, /Snapshot output · 3/);
    return { advice: "We’re two steps north of camp at (1,1).", code: "" };
  };
  await actor.plan("Walk north along the trail.");
  assert.equal(await grid.revision(), 0);
  await actor.execute();
  assert.equal(actor.lastAnswer, "We’re two steps north of camp at (1,1).");
  assert.deepEqual(phases, ["plan", "continue", "answer"]);
  assert.equal(await grid.revision(), 1);
  assert.equal(actor.history[0]?.answer, actor.lastAnswer);
});

test("one repair before commit and no double action if speech fails", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const advisor = new Advisor();
  const grid = new GridClient(url);
  const actor = new Actor(grid, advisor);
  let calls = 0;
  advisor.advise = async (obs) => {
    calls++;
    if (obs.stage === "plan") return { advice: "I’ll try the key.", code: 'pickup("brass")' };
    if (obs.stage === "continue") {
      assert.match(obs.feedback![0]!.evidence, /No collectible/);
      return { advice: "We need to reach the key first.", code: 'goTo(3,1);pickup("brass")' };
    }
    return { advice: "I should keep moving.", code: 'move("EAST")' };
  };
  await actor.plan("Get the key.");
  assert.equal(await grid.revision(), 0);
  const receipt = await actor.execute();
  assert.equal(calls, 3);
  assert.equal(receipt.world.actor.x, 3);
  assert.match(actor.lastAnswer, /Picked up brass/);
  assert.equal(await grid.revision(), 1);
  await assert.rejects(actor.execute(), /No pending/);
});

test("destructured values and if conditions are traced once without print", async () => {
  const result = await cell(
    "const record = 0, { x, y } = world.actor; let i = 0; if (++i === 1) checkRoute(x,y); i",
    griswold(),
  );
  for (const entry of ["record → 0", "x → 1", "y → 3", "if ++i === 1 → true", "value → 1"])
    assert(result.trace.includes(entry), entry);
  assert.equal(result.checks.length, 1);
  assert.deepEqual(result.actions, []);
});

test("a large inspection never replaces the current cell in final feedback", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const advisor = new Advisor();
  const actor = new Actor(new GridClient(url), advisor);
  let evidence = "";
  advisor.advise = async (obs) => {
    if (obs.stage === "plan")
      return {
        advice: "I’ll look for the gate.",
        code: 'print(world.entities); print("first cell")',
      };
    if (obs.stage === "continue") {
      assert.match(obs.feedback![0]!.evidence, /first cell/);
      return { advice: "I’ll check how far it is.", code: 'checkRoute(1,1); print("second cell")' };
    }
    evidence = obs.feedback!.at(-1)!.evidence;
    return { advice: "Camp is two steps south of the destination.", code: "" };
  };
  await actor.plan("Tell me about the trail.");
  await actor.execute();
  assert.match(evidence, /second cell/);
  assert.match(evidence, /"distance":2/);
  assert.doesNotMatch(evidence, /first cell/);
});

test("a movement-only pickup gets one correction before a single commit", async (t) => {
  const { url, server } = await serve();
  t.after(() => {
    server.close();
  });
  const grid = new GridClient(url);
  const advisor = new Advisor();
  const actor = new Actor(grid, advisor);
  const phases: string[] = [];
  advisor.advise = async (obs) => {
    phases.push(obs.stage!);
    if (obs.stage === "plan") return { advice: "I’ll walk to the key.", code: "goTo(3,1)" };
    if (obs.stage === "continue") {
      assert.equal(obs.feedback?.[0]?.status, "rejected");
      assert.match(obs.feedback![0]!.evidence, /leave brass on the ground/);
      return { advice: "I’ll collect it when we arrive.", code: 'goTo(3,1); pickup("brass")' };
    }
    return { advice: "We have the brass key.", code: "" };
  };
  const optOut = await actor.plan("Go to the key but do not pick up the key.");
  assert.equal(optOut.feedback.length, 0);
  actor.cancel();
  phases.length = 0;
  await actor.plan("Pick up the key.");
  assert.deepEqual(await grid.observe(), griswold());
  const receipt = await actor.execute();
  assert.equal(receipt.world.revision, 1);
  assert.deepEqual(
    receipt.world.actor.inventory.map((item) => item.id),
    ["brass"],
  );
  assert.deepEqual(phases, ["plan", "continue", "answer"]);
});
