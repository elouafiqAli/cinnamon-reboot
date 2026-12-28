import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import { log } from "./log.ts";
import type { Observation } from "./context.ts";

export class ReplyFormatError extends Error {}

export type Proposal = { advice: string; code: string; again?: boolean };
export type Exchange = {
  question: string;
  summary: string;
  plan?: string;
  answer?: string;
};

// The terminal serializes requests. A single NOOA worker serves the session.
export class Advisor {
  private worker?: ChildProcessWithoutNullStreams;
  private replies?: AsyncIterableIterator<string>;

  async advise(observation: Observation, script?: Proposal): Promise<Proposal> {
    if (!this.worker) {
      const worker = spawn(process.env.GRID_PYTHON ?? ".venv/bin/python", [
        "-m",
        "advisor.nooa_agent",
      ]);
      this.worker = worker;
      this.replies = createInterface({ input: worker.stdout })[Symbol.asyncIterator]();
      worker.on("error", (err) => log("advisor.error", err.message));
      worker.stdin.on("error", (err) => log("advisor.error", err.message));
      worker.stderr.on("data", (data) => log("advisor.stderr", data.toString()));
    }
    log("advisor.request", {
      mode: script ? "scripted" : (process.env.GRID_MODEL ?? "inkling"),
      observation,
    });
    this.worker.stdin.write(JSON.stringify({ observation, script }) + "\n");
    const line = await this.replies!.next();
    if (line.done)
      throw Error("NOOA worker stopped. Check the Python environment and session log.");
    const response = JSON.parse(line.value);
    log("advisor.response", response);
    if (response.repairable) throw new ReplyFormatError(response.error);
    if (response.error) throw Error(response.error);
    return response.proposal;
  }

  close() {
    this.worker?.stdin.end();
  }
}
