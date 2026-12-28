import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readRun } from "../src/report.ts";

// Build time only. The game plays the server's accepted actions, never the model's code.
export function expedition() {
  const dir = fileURLToPath(new URL("../runs/inkling-v4/small-v4", import.meta.url));
  const meta = JSON.parse(readFileSync(dir + "/metadata.json", "utf8"));
  const { frames } = readRun(dir, meta.name, meta.outputLimit, meta);

  return frames.map(({ number, trace, passed }) => {
    const { title, question } = trace[0].data;
    const get = (event) => trace.find((entry) => entry.event === event)?.data;
    const done = get("actor.complete");
    const commit = get("world.commit");
    // Use the accepted correction on a retry and the original check on a read-only turn.
    const plan = commit ? done.proposal : (get("actor.inspect")?.proposal ?? done.proposal);
    return {
      number,
      title,
      question,
      advice: plan.advice === done.answer ? "" : plan.advice,
      answer: done.answer,
      code: plan.code,
      actions: commit?.args.actions ?? [],
      passed,
    };
  });
}
