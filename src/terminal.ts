import { writeReplay } from "./replay.ts";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";
import { writeFileSync } from "node:fs";
import { codegen } from "./codegen.ts";
import { serve } from "./server.ts";
import { Advisor } from "./advisor.ts";
import { Actor, type Plan } from "./actor.ts";
import { log, errorText, logPath } from "./log.ts";
import { tasks } from "./tasks.ts";
import type { World, Turn } from "./world.ts";

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const tint = (n: number, s: string) => (color ? `\x1b[${n}m${s}\x1b[0m` : s);
const say = (s: string) => console.log(stripVTControlCharacters(s));
const label = (s: string) => tint(36, s.padEnd(11));
const help = `
  next            Preview the next scripted task
  next live       Give this task to the live model
  run / cancel    Accept or discard the proposed turn
  tasks           List the 20 linked requests
  ask <question>  Ask the configured live model for a plan
  ts <cell>       Try TypeScript, e.g. ts print(world.actor)
  gql <document>  Send raw GraphQL immediately, e.g. gql { gridMap }
  trace           Toggle full GraphQL documents, variables and responses
  map / world     Read terrain or the complete current state
  help / quit     Show commands or leave the session
`;

function draw(w: World) {
  console.log(`\n  ${tint(1, w.name)}  ·  r${w.revision}  ·  ${w.weather}  ·  ${w.objective}`);
  console.log("     0 1 2 3 4 5 6 7 8 9 10");
  w.map.forEach((row, y) =>
    console.log(
      `  ${y}  ` +
        [...row]
          .map((c) =>
            tint(c === "@" ? 96 : c === "#" ? 90 : c === "." ? 2 : c === "B" ? 92 : 93, c),
          )
          .join(" "),
    ),
  );
  const { x, y, inventory } = w.actor;
  console.log(`  Actor (${x},${y})  ·  Pack ${inventory.map((i) => i.id).join(", ") || "empty"}\n`);
}
function showPlan(plan: Plan) {
  for (const first of plan.feedback) {
    if (first.plan) say(label("Advisor") + first.plan);
    if (first.code) say(label("TypeScript") + first.code);
    if (first.status === "rejected") say(label("Rejected") + first.evidence);
    else say(label("Read") + "Snapshot observations appear below.");
  }
  if (plan.proposal.advice)
    console.log(label("Advisor") + stripVTControlCharacters(plan.proposal.advice));
  console.log(label("TypeScript") + stripVTControlCharacters(plan.proposal.code || "(no cell)"));
  for (const entry of plan.cell.trace) say("  · " + entry);
  for (const out of plan.cell.output) say("  print › " + out);
  if (Object.keys(plan.cell.memory).length)
    console.log(label("Notes") + JSON.stringify(plan.cell.memory));
  if (plan.cell.actions.length) console.log(label("Proposed") + JSON.stringify(plan.cell.actions));
}
function showTurn(turn: Turn) {
  console.log(
    label("Result") + (turn.events.map((e) => e.message).join(" ") || "Observation only."),
  );
  draw(turn.world);
}

async function demo(actor: Actor) {
  const frames = [];
  for (const [i, task] of tasks.entries()) {
    console.log(tint(1, `── ${String(i + 1).padStart(2, "0")}/20  ${task.title} ──`));
    console.log(label("Actor") + task.question);
    const { advice, code } = task;
    const plan = await actor.plan(task.question, { script: { advice, code } });
    showPlan(plan);
    const turn = await actor.execute();
    showTurn(turn);
    frames.push({
      task,
      before: plan.before,
      output: plan.cell.output,
      actions: plan.cell.actions,
      ...turn,
    });
  }
  const path = logPath.replace(".jsonl", ".replay.json");
  writeFileSync(path, JSON.stringify(frames, null, 2), { mode: 0o600 });
  const html = path.replace(".json", ".html");
  await writeReplay(html, frames);
  console.log(`Interactive replay · ${html}`);
  console.log(`Completed ${frames.length} tasks · ${path}`);
}

async function session(actor: Actor) {
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "griswold › ",
  });
  let current = 0;
  let taskPending = false;
  const live = process.argv.includes("--live");
  if (live) console.log("Live mode · free text calls the configured model.");
  console.log(help);
  if (process.stdin.isTTY) input.prompt();
  try {
    for await (const line of input) {
      const command = line.trim();
      const [key] = command.split(/\s/);
      const arg = command.slice(key!.length).trim();
      log("terminal.input", command);
      actor.lastAnswer = "";
      try {
        if (command === "quit" || command === "exit") break;
        if (!command || command === "help") console.log(help);
        else if (command === "tasks")
          tasks.forEach((t, i) =>
            console.log(`${i === current ? "›" : " "} ${i + 1}. ${t.question}`),
          );
        else if (command === "map") draw(await actor.grid.observe());
        else if (command === "world")
          console.log(JSON.stringify(await actor.grid.observe(), null, 2));
        else if (command === "trace")
          console.log("GraphQL trace", (actor.grid.trace = !actor.grid.trace));
        else if (command === "cancel") {
          actor.cancel();
          console.log("Plan cleared.");
        } else if (command === "run") {
          const receipt = await actor.execute();
          if (taskPending) current++;
          taskPending = false;
          showTurn(receipt);
          if (actor.lastAnswer) say(label("Nooa") + actor.lastAnswer);
        } else if (key === "gql") {
          actor.cancel();
          say(JSON.stringify(await actor.grid.raw(arg), null, 2));
        } else {
          const advance = command === "next" || command === "next live";
          const task = advance ? tasks[current] : undefined;
          if (advance && !task) throw Error("Expedition complete.");
          const manual = key === "ts";
          if (!task && !manual && key !== "ask" && !live)
            throw Error("Use ask for live inference, or type help.");
          const question = task?.question ?? (key === "ask" ? arg : command);
          if (!question || (manual && !arg)) throw Error("Enter an inquiry or cell.");
          console.log(label("Actor") + stripVTControlCharacters(question));
          const plan = await actor.plan(
            question,
            task && command === "next"
              ? { script: { advice: task.advice, code: task.code } }
              : manual
                ? { code: arg }
                : {},
          );
          taskPending = Boolean(task);
          showPlan(plan);
          if (plan.cell.actions.length) {
            console.log(label("Preview") + plan.preview.events.map((e) => e.message).join(" "));
            console.log("Type run to commit, or cancel to discard.");
          } else {
            await actor.execute();
            if (taskPending) current++;
            taskPending = false;
            console.log("Observation only.");
            if (actor.lastAnswer && actor.lastAnswer !== plan.proposal.advice)
              say(label("Nooa") + actor.lastAnswer);
            if (/\bmap\b/i.test(question)) draw(plan.before);
          }
        }
      } catch (error) {
        log("terminal.error", errorText(error));
        if (!process.stdin.isTTY) process.exitCode = 1;
        say("  " + errorText(error));
        if (actor.lastAnswer && !actor.pending) say(label("Nooa") + actor.lastAnswer);
      }
      if (process.stdin.isTTY) input.prompt();
    }
  } finally {
    input.close();
    actor.cancel();
  }
}

async function main() {
  await codegen();
  const { GridClient } = await import("./client.ts");
  const isDemo = process.argv.includes("--demo");
  const local = isDemo || !process.env.GRID_URL ? await serve() : undefined;
  const grid = new GridClient(local?.url ?? process.env.GRID_URL!);
  grid.trace = process.argv.includes("--trace");
  const advisor = new Advisor();
  const actor = new Actor(grid, advisor);
  try {
    console.log(tint(1, "GRIDWORLD  /  THE LANTERN RUN"));
    console.log(`GraphQL · ${grid.url}\nLog · ${logPath}`);
    console.log(
      "Advisor · Nooa the qilin    Actor · @    # rock   k key   * item   + gate   / open   b beacon   B lit",
    );
    draw(await grid.observe());
    if (isDemo) await demo(actor);
    else await session(actor);
  } finally {
    advisor.close();
    local?.server.close();
    log("session.end");
  }
}
main().catch((error) => {
  log("session.error", errorText(error));
  say(errorText(error));
  process.exitCode = 1;
});
