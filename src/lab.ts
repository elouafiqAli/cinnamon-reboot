// Offline comparison of reviewed runs. Public requests are stored separately
// from model replies. Only the validated role/content pairs go into the viewer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { readExecution, type readRun } from "./report.ts";

type Run = ReturnType<typeof readRun> & { dir: string };
const inquiries = new Set([1, 6, 8, 16, 20]);
const settings = z.object({
  model: z.enum(["inkling", "inkling-small", "cascade-3", "neutrino-2", "dory"]),
  providerModel: z.string().optional(),
  protocol: z.enum(["cascade-v2", "cascade-v3", "inkling-v3", "inkling-v4"]).optional(),
  loops: z.number().nullable(),
  thinking: z.enum(["on", "off", "minimal"]),
  thinkingBudget: z.number().optional(),
  context: z.number(),
  temperature: z.number().default(0),
  outputLimit: z.number(),
  runtime: z.string().optional(),
  gpu: z.string().optional(),
});
const messages = z
  .array(
    z.strictObject({
      role: z.enum(["system", "user", "assistant"]),
      content: z.string().min(1),
    }),
  )
  .min(1);
const promptFile = z.array(
  z.array(
    z.strictObject({
      stage: z.enum(["plan", "continue", "answer"]),
      messages,
    }),
  ),
);

function readPrompts(run: Run, captured: boolean) {
  const file = join(run.dir, "prompts.json");
  const prompts = promptFile.parse(JSON.parse(readFileSync(file, "utf8")));
  assert.equal(prompts.length, run.frames.length, "Missing prompt turns in " + file);
  for (const [i, turn] of prompts.entries()) {
    const frame = run.frames[i]!;
    const replies = frame.trace.filter((r) => r.event === "advisor.response");
    assert.equal(turn.length, frame.calls, "Missing prompt calls in " + file);
    assert.deepEqual(
      turn.map((call) => call.stage),
      frame.stages,
    );
    for (const [j, call] of turn.entries()) {
      assert(
        call.messages.some((m) => m.role === "user" && m.content.includes(frame.task.question)),
        "Prompt does not contain the player request on turn " + frame.number,
      );
      if (captured) {
        const logged = messages.parse(replies[j]!.data.messages);
        assert.deepEqual(
          call.messages,
          logged,
          "Prompt differs from the logged request in " + file,
        );
      }
    }
  }
  return prompts;
}

function runtime(meta: z.infer<typeof settings>) {
  switch (meta.model) {
    case "dory":
      return {
        id: "dory-" + meta.loops + "L-" + meta.thinking,
        provider: "NVIDIA",
        model: "nvidia/NVIDIA-Nemotron-Labs-Dory2.0-4B-GGUF",
        server: "llama.cpp c7a2009 · BF16 · " + meta.loops + " loops · separate KV cache per loop",
      };
    case "neutrino-2":
      return {
        id: "neutrino-2-" + meta.thinking,
        provider: "Fermion Research",
        model: "FermionResearch/Neutrino-2",
        server: "Fermion 0.3.43 · CUDA · compressed Inkling 2 Mini · speculative decoding off",
      };
    case "cascade-3":
      return {
        id: "cascade-3-" + (meta.protocol?.split("-")[1] ?? "original"),
        provider: "NVIDIA",
        model: meta.providerModel!,
        server: meta.runtime + " · bartowski Q8_0 GGUF · all 53 layers on GPU",
      };
    default:
      return {
        id:
          meta.model === "inkling"
            ? "mini"
            : (meta.protocol?.replace("inkling-", "small-") ?? "small"),
        provider: "Thinking Machines",
        model: meta.providerModel!,
        server: "Tinker Serving · hosted chat completions API",
      };
  }
}

function recordingNote(run: Run) {
  const n = run.frames.length;
  if (n === 20)
    return "One linked campaign. Earlier misses carry forward. Goal checks can pass despite errors in the spoken reply.";
  const failure = readExecution(run.dir).findLast((e) => e.event === "turn.error");
  const code =
    failure?.data.number === n + 1 && String(failure.data.error).match(/HTTP \d{3}/)?.[0];
  return (
    "Partial campaign · " +
    n +
    " completed turns. " +
    (code ? "Turn " + (n + 1) + " returned " + code + ". " : "") +
    "Only elapsed time includes the interrupted request."
  );
}

function profile(run: Run) {
  const meta = settings.parse(JSON.parse(readFileSync(join(run.dir, "metadata.json"), "utf8")));
  const { id, provider, model, server } = runtime(meta);
  const split = Boolean(meta.protocol);
  const v4 = meta.protocol === "inkling-v4";
  const small = v4 || meta.protocol === "inkling-v3";
  const markerCheck = small || meta.protocol === "cascade-v3";
  const family = split
    ? "Nooa " + meta.protocol!.split("-")[1] + (small ? " · Small" : "")
    : "Nooa original";
  // readRun verifies each complete turn and omits any in-flight turn in a partial recording.
  assert(model && run.frames.length && !run.review, "Expected reviewed turns");
  const prompts = readPrompts(run, small);
  const passed = run.frames.filter((f) => f.passed);
  const answers = passed.filter((f) => inquiries.has(f.number)).length;
  const inquiryTotal = run.frames.filter((f) => inquiries.has(f.number)).length;
  const calls = run.frames.flatMap((f) => f.stages);
  const count = (stage: string) => calls.filter((s) => s === stage).length;
  const fallbacks = run.frames.filter((f) => f.answerSource === "receipt").length;
  const thinking =
    meta.thinking === "minimal"
      ? "Minimal effort · provider-managed budget"
      : meta.thinking === "off"
        ? "Off · zero thinking tokens requested"
        : "On · " +
          meta.thinkingBudget!.toLocaleString("en-US") +
          " tokens requested" +
          (meta.model === "neutrino-2" ? " · medium effort" : "");
  const architecture: [string, string][] = [
    [
      "Prompt source",
      small
        ? "Captured from the outgoing API messages and checked against the run log."
        : "Reconstructed offline from recorded observations and the archived Nooa templates.",
    ],
    ["Runtime", server],
    ["Hardware", meta.gpu ? "RunPod · " + meta.gpu.split(",")[0] : "Hosted · hardware undisclosed"],
    [
      "Context",
      meta.context.toLocaleString("en-US") +
        " tokens" +
        (meta.model === "dory" ? " on the server · 8,192 configured in the Nooa adapter" : ""),
    ],
    [
      "Generation",
      "Temperature " +
        meta.temperature +
        " · " +
        meta.outputLimit.toLocaleString("en-US") +
        " output tokens per call",
    ],
    ["Thinking", thinking],
    [
      "Decision path",
      split
        ? "Answer directly or run a cell. Allow one more planning call and up to two speech calls."
        : "Answer directly or run a cell. Allow one more planning call and one speech call.",
    ],
    [
      "Planner",
      v4
        ? "Separate planner and reporter. A worked TypeScript loop and the tile().occupant field show how to move and check empty squares."
        : split
          ? "Separate planner and reporter. Each call gets one self-contained request."
          : "One advisor for planning and speech. Follow-ups replay the public plan and results as dialogue.",
    ],
    [
      "State",
      split
        ? "Field guide, nearby and relevant objects, saved notes and two recent outcomes. Inventory uses TypeScript objects."
        : "Field guide, compact object and inventory arrays, saved notes and two recent exchanges.",
    ],
    [
      "Scope",
      split
        ? "Checks requested pickups, fuel ID, stops, read-only requests, return targets and objective changes after lighting."
        : "Protects read-only requests and checks whether a walk to a collectible omitted the requested pickup.",
    ],
    [
      "Validation",
      small
        ? "Checks the saved position and requires a route measurement when requested. A camp delivery needs a drop receipt and a matching item."
        : markerCheck
          ? "Checks that a requested location note saves the current coordinates."
          : split
            ? "A spoken plan without an action can trigger one correction. Marker coordinates are unchecked."
            : "Validates the cell and previews its actions. A spoken promise can end the turn without a cell.",
    ],
    [
      "Code",
      v4
        ? "Uses the v3 parser and rejects tool-control markers before any TypeScript runs."
        : markerCheck
          ? "One TypeScript block. Allows a repeated closing fence or unlabelled literal game commands."
          : split
            ? "One explicitly tagged TypeScript block. Extra fences cause rejection."
            : "One fenced TypeScript block, with an optional language tag. Legacy JSON proposals are accepted.",
    ],
    [
      "Feedback",
      split
        ? "One more decision after an inspection, rejected preview or malformed reply. The planner sees the error or evidence."
        : "One more decision after an inspection or rejected preview. A format error can end planning.",
    ],
    [
      "Tools",
      "TypeScript in QuickJS · notes, tile and entity lookups, routes, movement, items, gates, beacons and world updates.",
    ],
    [
      "Execution",
      "QuickJS traces reads, branches and prints. GraphQL previews each action batch and commits at most once per turn.",
    ],
    [
      "Speech",
      v4
        ? "The reporter focuses on the requested facts and treats goal text as unverified. One format retry is allowed. Speech cannot act."
        : split
          ? "The reporter uses the verified outcome" +
            (small ? " and treats goal text as unverified" : "") +
            ". One format retry is allowed. Speech cannot act."
          : "The advisor gets the receipt in the same conversation. Speech cannot act. A failed report falls back to the receipt.",
    ],
    [
      "Map",
      split
        ? "The terminal displays the server snapshot. The advisor speaks in words."
        : meta.model === "cascade-3"
          ? "Recognizes rectangular text maps. Labelled rows can still be interpreted as code."
          : "An unlabelled map could be parsed as code. This recording predates the map parser fix.",
    ],
    [
      "Calls",
      count("plan") +
        " plans · " +
        count("continue") +
        " follow-ups · " +
        count("answer") +
        " reporting calls · " +
        fallbacks +
        (fallbacks === 1 ? " receipt fallback" : " receipt fallbacks"),
    ],
    ["Recording", recordingNote(run)],
  ];
  return {
    id,
    family,
    provider,
    model,
    architecture,
    actions: passed.length - answers,
    actionTotal: run.frames.length - inquiryTotal,
    inquiries: answers,
    inquiryTotal,
    prompts,
  };
}

export function buildLab(runs: readonly Run[]) {
  const profiles = runs.map(profile);
  const latest = profiles.findIndex((p) => p.id === "small-v4");
  const left = latest >= 0 ? latest : profiles.findIndex((p) => p.id === "small-v3");
  const right = profiles.findIndex((p) => p.id === "small");
  return {
    profiles,
    ...(left >= 0 && right >= 0
      ? { left, right }
      : { left: 0, right: profiles.length > 1 ? 1 : 0 }),
  };
}
