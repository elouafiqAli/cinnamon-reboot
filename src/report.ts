// Export recorded campaigns with manual or receipt-based verdicts. No inference requests are made here.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { outcome } from "./outcome.ts";
import { tasks } from "./tasks.ts";
import type { Turn, World } from "./world.ts";
import { writeViewer } from "./replay.ts";
import type { Proposal } from "./advisor.ts";

const reviews = z.object({
  started: z.string(),
  method: z.string(),
  turns: z
    .array(
      z.object({
        number: z.number(),
        passed: z.boolean(),
        reason: z.string().min(1),
      }),
    )
    .min(1)
    .max(tasks.length),
});
interface LogLine {
  time: string;
  event: string;
  data: Record<string, unknown>;
}
type Usage = {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
};
type ModelReply = {
  proposal?: Proposal;
  visible?: string;
  model: string;
  usage?: Usage;
};

// A snapshot can end during a write. Only the unfinished last line can be
// discarded. Invalid complete lines always fail the export.
export function readExecution(dir: string, snapshot = false): LogLine[] {
  const raw = readFileSync(dir + "/execution.jsonl", "utf8");
  const lines = raw.trimEnd().split("\n");
  if (!raw.trim()) return [];
  if (snapshot && !raw.endsWith("\n")) {
    try {
      JSON.parse(lines.at(-1)!);
    } catch {
      lines.pop();
    }
  }
  return lines.map((s) => JSON.parse(s));
}

export function readRun(
  dir: string,
  name: string,
  limit: number,
  gpu?: {
    model: string;
    thinking: string;
    providerModel?: string;
    protocol?: string;
    loops: number | null;
    partial?: boolean;
    cases?: number[];
  },
  records = readExecution(dir),
) {
  const file = (s: string) => readFileSync(dir + "/" + s, "utf8");
  const review =
    gpu && !existsSync(dir + "/review.json")
      ? undefined
      : reviews.parse(JSON.parse(file("review.json")));
  if (gpu) {
    assert.deepEqual(records.find((r) => r.event === "live.settings")?.data, {
      backend: gpu.model,
      thinking: gpu.thinking,
      ...(gpu.protocol ? { protocol: gpu.protocol } : {}),
      ...(gpu.loops ? { loops: gpu.loops } : {}),
    });
  }
  const starts = records.flatMap((entry, i) => (entry.event === "turn.start" ? [i] : []));
  const count = records.filter((r) => r.event === "turn.end").length;
  const total = gpu?.cases?.length ?? tasks.length;
  if (gpu?.partial) {
    assert(count > 0 && count <= total && !records.some((r) => r.event === "live.complete"));
    assert(starts.length === count || starts.length === count + 1);
    assert(starts.length <= total);
  } else {
    assert.equal(count, total);
    assert.equal(starts.length, total);
  }
  if (review) assert.equal(review.turns.length, count);
  if (review) assert.equal(records[starts[0]!]!.time, review.started);
  if (!gpu?.partial)
    assert(records.some((r) => r.event === "live.complete" && r.data.count === total));
  let lastWorld: World | undefined;
  let inputs = 0,
    outputs = 0;
  const frames = starts.slice(0, count).map((start, i) => {
    const end = records.findIndex((r, j) => j > start && r.event === "turn.end");
    assert(end > start && end < (starts[i + 1] ?? records.length));
    const trace = records.slice(start, end + 1);
    const get = (event: string) => trace.find((r) => r.event === event)?.data;
    const number = gpu?.cases?.[i] ?? i + 1;
    const { title, question, expected } = tasks[number - 1]!;

    const meta = trace[0]!.data;
    const finish = trace.at(-1)!.data;
    assert.equal(meta.number, number);

    assert.equal(meta.question, question);
    assert.equal(meta.expected, expected);
    assert.equal(finish.number, number);
    assert(finish.verified);
    const before = finish.before as World,
      world = finish.world as World;
    if (lastWorld && !gpu?.cases) assert.deepEqual(before, lastWorld);
    lastWorld = world;
    const requests = trace.filter((r) => r.event === "advisor.request");
    const replies = trace
      .filter((r) => r.event === "advisor.response")
      .map((r) => r.data as ModelReply);
    assert.equal(requests.length, replies.length);
    const stages = requests.map((r) => (r.data.observation as { stage?: string }).stage);
    const conversation = stages[0] === "plan";
    const scoped = ["cascade-v2", "cascade-v3", "inkling-v3", "inkling-v4"].includes(
      gpu?.protocol ?? "",
    );
    if (scoped) {
      assert(/^plan(,continue)?(,answer){0,2}$/.test(stages.join(",")));
      const answers = stages.filter((s) => s === "answer").length;
      if (answers === 2) {
        assert((requests.at(-1)!.data.observation as { retry?: boolean }).retry);
        assert(!replies.at(-2)!.proposal);
      }
    } else if (conversation)
      assert(
        ["plan", "plan,continue", "plan,answer", "plan,continue,answer"].includes(stages.join(",")),
      );
    else assert.equal(replies.length, gpu && get("actor.inspect") ? 2 : 1);
    const cells = trace.filter((r) => r.event === "cell.start");
    const usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
    let nextCell = 0;
    for (const [j, response] of replies.entries()) {
      const request = requests[j]!.data;
      assert.equal(request.mode, gpu?.model ?? "inkling");
      const observation = request.observation as {
        question: string;
        finalCell?: boolean;
      };
      assert.equal(observation.question, question);
      if (j && !conversation) assert.equal(observation.finalCell, true);
      if (gpu) assert.equal(response.model, gpu.providerModel ?? gpu.model);
      else assert.match(response.model, /^thinkingmachines\/Inkling-2-Mini:/);
      if (scoped) {
        // A malformed preflight reply gets a format correction without running a cell.
        if (stages[j] === "answer") assert(!response.proposal?.code);
        else if (response.proposal)
          assert.equal(response.proposal.code, cells[nextCell++]?.data.code);
      } else if (stages[j] === "answer") assert(!response.proposal?.code && !cells[j]);
      else if (!(conversation && j && response.proposal?.again))
        assert.equal(response.proposal?.code, cells[j]?.data.code);
      usage.prompt_tokens += response.usage?.prompt_tokens ?? 0;
      usage.completion_tokens += response.usage?.completion_tokens ?? 0;
      usage.total_tokens += response.usage?.total_tokens ?? 0;
    }
    if (scoped) assert.equal(nextCell, cells.length);
    inputs += usage.prompt_tokens;
    outputs += usage.completion_tokens;
    const proposals = replies.filter((r, i) => stages[i] !== "answer");
    const reply = proposals.at(-1)!;
    const cell = trace.findLast((r) => r.event === "cell.result")?.data;
    const done = get("actor.complete");
    const receipt = done?.receipt as Turn | undefined;
    const mark = review?.turns[i] ?? outcome(number, before, receipt, finish.error);
    assert.equal(mark.number, number);
    const commit = get("world.commit");
    assert(trace.filter((r) => r.event === "world.commit").length <= 1);
    if (receipt) {
      assert.deepEqual(receipt.world, world);
      assert.deepEqual(done?.proposal, reply.proposal);
      if (commit) assert.deepEqual(commit.turn, receipt);
    } else {
      assert(finish.error && !mark.passed);
      assert(!commit);
    }
    if (!commit) assert.deepEqual(world, before);
    const status = commit
      ? "Committed"
      : done
        ? reply.proposal?.code
          ? "Read only"
          : gpu
            ? "Answer"
            : "Clarification"
        : reply.proposal
          ? "Rejected"
          : "Incomplete";
    const events = receipt?.events ?? [];
    const output = (done?.output ?? cell?.output ?? []) as string[];
    const inspection = proposals.length === 2 ? proposals[0]!.proposal : undefined;
    const answer = conversation
      ? ((get("actor.answer")?.answer ?? done?.answer) as string | undefined)
      : undefined;
    const answeredAfterRead = Boolean(inspection && !reply.proposal?.code && answer);
    const advice = inspection
      ? [inspection.advice, answeredAfterRead ? "" : reply.proposal?.advice]
          .filter(Boolean)
          .join("\n")
      : reply.proposal?.advice;
    const code = inspection
      ? [
          get("actor.inspect") ? "// Read-only inspection" : "// Rejected before commit",
          inspection.code,
          ...(answeredAfterRead
            ? []
            : ["", "// Final cell", reply.proposal?.code ?? "// No final proposal"]),
        ].join("\n")
      : reply.proposal?.code;
    const observations = trace.flatMap((r) => {
      if (r.event === "cell.result") return (r.data.trace ?? []) as string[];
      if (r.event === "actor.rejected") return [String(r.data.result)];
      return [];
    });
    const execution = [
      ...observations,
      ...(get("actor.receipt") ? [String(get("actor.receipt")?.confirmed)] : []),
      ...output.map((line) => (gpu ? "output › " : "say › ") + line),
      ...(get("actor.receipt") ? [] : events.map((e) => e.outcome + "  " + e.message)),
      ...(finish.error ? ["ERROR  " + finish.error] : []),
      status + "   ·   r" + before.revision + " → r" + world.revision,
    ].join("\n");
    return {
      task: {
        title,
        question,
        expected,
        answer: answer === advice && !reply.proposal?.code ? undefined : answer,
        advice,
        code,
      },
      before,
      world,
      events,
      output,
      actions: cell?.actions ?? [],
      trace,
      execution,
      status,
      usage,
      stages: stages.map((stage, j) => stage ?? (j ? "continue" : "plan")),
      answerSource: get("actor.answer")?.source ?? (answer ? "advisor" : undefined),
      calls: replies.length,
      complete: Boolean(reply.proposal),
      partial: reply.proposal ? undefined : reply.visible,
      ...mark,
    };
  });
  return {
    name,
    limit,
    method:
      review?.method ??
      "Server checks compare events and world state with the mission goals. Review open answers and notes by reading the conversation and output.",
    calls: frames.reduce((n, f) => n + f.calls, 0),
    failed: frames.filter((f) => f.passed === false).length,
    review: frames.filter((f) => f.passed === null).length,
    inputs,
    outputs,
    frames,
    passed: frames.filter((f) => f.passed).length,
    complete: frames.filter((f) => f.complete).length,
    commits: frames.filter((f) => f.status === "Committed").length,
  };
}

export function transcript(run: ReturnType<typeof readRun>, gpu = false) {
  const verdict = (passed: boolean | null) =>
    passed === null ? "Review" : passed ? "Pass" : "Fail";
  const rows = [
    "# The Lantern Run · " + run.name,
    gpu
      ? "One fresh world with up to one read-only inspection per turn. " +
        run.failed +
        " failed and " +
        run.review +
        " awaiting review."
      : "Inkling 2 Mini via NOOA. One fresh world, one request per question and no retries or scripted answers.",
    "**" +
      run.passed +
      " of " +
      run.frames.length +
      " passed** · " +
      run.complete +
      " complete proposals · " +
      run.commits +
      " committed turns · " +
      run.calls +
      " model calls · " +
      run.inputs.toLocaleString("en-US") +
      " input tokens · " +
      run.outputs.toLocaleString("en-US") +
      " output tokens",
    run.method,
    "| Turn | Task | Outcome | Execution |",
    "|---|---|---|---|",
    ...run.frames.map(
      (f) =>
        "| " +
        f.number +
        " | " +
        f.task.title +
        " | " +
        verdict(f.passed) +
        " | " +
        f.status +
        " |",
    ),
  ];
  for (const f of run.frames) {
    const code = f.task.code;
    rows.push(
      "",
      "## " + String(f.number).padStart(2, "0") + " · " + f.task.title + " · " + verdict(f.passed),
      "",
      "**Actor**  ",
      f.task.question,
      "",
      "**Nooa**  ",
      f.task.advice ||
        (f.partial ? "Incomplete response fragment" : f.output.join("\n") || "No spoken answer."),
      "",
      ...(f.partial ? ["```text", f.partial, "```", ""] : []),
      ...(code === undefined
        ? ["No executable proposal was returned."]
        : code === ""
          ? [gpu ? "Answer without a cell." : "Empty cell. Clarification requested."]
          : ["```ts", code, "```"]),
      "",
      "**Execution**",
      "",
      "```text",
      f.execution,
      "```",
      "",
      ...(f.task.answer
        ? [
            f.answerSource === "receipt" ? "**Server receipt**  " : "**Nooa after the result**  ",
            f.task.answer,
            "",
          ]
        : []),
      "**Expected**  ",
      f.task.expected,
      "",
      "**Review**  ",
      f.reason,
      "",
      ...(f.calls > 1 ? ["Model calls · " + f.stages.join(" → "), ""] : []),
      "Input tokens " +
        f.usage.prompt_tokens +
        " · Output tokens " +
        f.usage.completion_tokens +
        " · Log time " +
        f.trace[0]!.time,
      "",
    );
  }
  return rows.map((s, i) => (i < 4 ? s + "\n" : s)).join("\n");
}

if (import.meta.main) {
  const runs = [
    readRun("runs/final", "Final", 4096),
    readRun("runs/compact", "Compact", 4096),
    readRun("runs/inkling", "Baseline", 800),
  ];
  for (const [index, run] of runs.entries()) {
    const dir = ["runs/final", "runs/compact", "runs/inkling"][index]!;
    writeFileSync(dir + "/transcript.md", transcript(run), { mode: 0o600 });
    const { frames, ...stats } = run;
    console.log(stats);
  }
  writeViewer("Inkling-replay.html", { runs });
}
