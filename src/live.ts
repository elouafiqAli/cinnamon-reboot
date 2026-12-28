import { isDeepStrictEqual } from "node:util";
import { scopedProtocol } from "./protocol.ts";
import { Actor } from "./actor.ts";
import { Advisor } from "./advisor.ts";
import { codegen } from "./codegen.ts";
import { log, logPath, errorText } from "./log.ts";
import { serve } from "./server.ts";
import { tasks } from "./tasks.ts";

// One optional pre-commit correction. A post-commit reply can only speak.
// No expected outcomes, reference cells or scripted advice are passed to the advisor.
const backend = process.env.GRID_MODEL ?? "inkling";
const hosted = backend === "inkling" || backend === "inkling-small";
if (!hosted && !["neutrino-2", "dory", "cascade-3"].includes(backend))
  throw Error("Unsupported model");
if (hosted && !process.env.THINKER_API_KEY && !process.env.TINKER_API_KEY) {
  throw Error("Inkling credentials are required for the live expedition.");
}
if (!hosted && !["on", "off"].includes(process.env.GRID_THINKING ?? ""))
  throw Error("Set GRID_THINKING to on or off");
if (backend === "dory" && !["1", "2", "3", "4"].includes(process.env.DORY_LOOPS ?? ""))
  throw Error("Set the Dory server loop count");
const protocol = scopedProtocol();
log("live.settings", {
  protocol,
  backend,
  thinking: hosted ? "minimal" : process.env.GRID_THINKING,
  loops: backend === "dory" ? Number(process.env.DORY_LOOPS) : undefined,
});
console.log("Live campaign log", logPath);
await codegen();
const { GridClient } = await import("./client.ts");
const { url, server } = await serve();
const grid = new GridClient(url);
const advisor = new Advisor();
const actor = new Actor(grid, advisor);
try {
  let before = await grid.observe();
  let invalidRequests = 0;
  for (const [index, { question, title, expected }] of tasks.entries()) {
    const number = index + 1;
    log("turn.start", {
      number,
      question,
      title,
      expected,
      memory: actor.memory,
    });

    let receipt, error;
    try {
      await actor.plan(question);
      receipt = await actor.execute();
    } catch (e) {
      error = errorText(e);
      log("turn.error", { number, error });
      actor.cancel();
      // An isolated unprocessable Tinker prompt fails this task. Do not replay
      // any action or spend the rest of the campaign on repeated API errors.
      if (protocol === "inkling-v4" && error === "Inkling HTTP 422" && ++invalidRequests === 1) {
        console.log("Unprocessable request. Continuing after recording a failed turn.");
      } else if (/HTTP [45]\d\d|worker stopped|ConnectError|Unexpected .* model/.test(error))
        throw e;
    }
    const world = await grid.observe();
    const verified = isDeepStrictEqual(receipt?.world ?? before, world);
    log("turn.end", {
      number,
      before,
      world,
      verified,
      memory: actor.memory,
      error,
    });
    before = world;
    const summary = error ?? (receipt?.events.map((e) => e.outcome).join(" ") || "observation");
    console.log(number, title, "r" + world.revision, summary.slice(0, 160));
    if (!verified)
      throw Error("World does not match the turn receipt. Check log before continuing.");
  }
  log("live.complete", { count: tasks.length });
} finally {
  advisor.close();
  server.close();
}
