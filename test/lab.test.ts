import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildLab } from "../src/lab.ts";
import { readRun } from "../src/report.ts";

function recorded(path: string) {
  const dir = fileURLToPath(new URL("../runs/" + path, import.meta.url));
  const meta = JSON.parse(readFileSync(dir + "/metadata.json", "utf8"));
  if (meta.protocol === "inkling-v3") meta.partial = true;
  return { ...readRun(dir, meta.name ?? path, meta.outputLimit, meta), dir };
}

test("the lab aligns every provider and prompt with its original turn", () => {
  const runs = [
    "inkling-revised/mini",
    "inkling-revised/small",
    "gpu-revised/dory-4L-on",
    "gpu-revised/dory-4L-off",
    "gpu-revised/dory-3L-on",
    "gpu-revised/dory-3L-off",
    "gpu-revised/neutrino-2-on",
    "gpu-revised/neutrino-2-off",
    "cascade-revised/cascade-3",
    "cascade-v2/cascade-3",
    "cascade-v3/cascade-3",
  ].map(recorded);
  const { profiles, left, right } = buildLab(runs);
  assert.deepEqual([left, right], [0, 1]);
  assert.equal(new Set(profiles.map((p) => p.id)).size, runs.length);
  assert.deepEqual(
    profiles.map((p) => [p.actions, p.inquiries]),
    [
      [14, 4],
      [9, 2],
      [15, 3],
      [8, 2],
      [7, 1],
      [3, 2],
      [9, 4],
      [9, 2],
      [7, 2],
      [6, 2],
      [15, 3],
    ],
  );
  const labels = profiles[0]!.architecture.map(([name]) => name);
  for (const [i, profile] of profiles.entries()) {
    assert.deepEqual([profile.actionTotal, profile.inquiryTotal], [15, 5]);
    assert.deepEqual(
      profile.architecture.map(([name]) => name),
      labels,
    );
    assert.match(Object.fromEntries(profile.architecture)["Prompt source"]!, /Reconstructed/);
    assert.equal(profile.prompts.flat().length, runs[i]!.calls);
    for (const call of profile.prompts.flat()) {
      assert.equal(call.messages[0]?.role, "system");
      for (const m of call.messages) assert.deepEqual(Object.keys(m).sort(), ["content", "role"]);
    }
  }
});

test("the comparison selects Small v3 and original Small even when reordered", () => {
  const runs = ["inkling-revised/small", "inkling-revised/mini", "inkling-v3/small-v3"].map(
    recorded,
  );
  const { profiles, left, right } = buildLab(runs);
  assert.deepEqual([left, right], [2, 0]);
  const next = profiles[left]!;
  assert.equal(next.model, profiles[right]!.model);
  assert.notEqual(next.family, profiles[right]!.family);
  assert.equal(next.actions + next.inquiries, runs[left]!.passed);
  assert.deepEqual([next.prompts.length, next.actionTotal, next.inquiryTotal], [14, 11, 3]);
  assert.deepEqual([next.actions, next.inquiries, next.prompts.flat().length], [4, 2, 32]);
  assert.match(Object.fromEntries(next.architecture)["Recording"]!, /Partial.*HTTP 422/);
  assert.match(Object.fromEntries(next.architecture)["Prompt source"]!, /Captured/);
  const response = runs[left]!.frames[0]!.trace.find((e) => e.event === "advisor.response")!;
  const messages = response.data.messages as { content: string }[];
  messages[0]!.content += " altered";
  assert.throws(() => buildLab(runs), /Prompt differs/);
});

test("Small v4 is the default when available, with v3 retained for comparison", () => {
  const runs = ["inkling-v3/small-v3", "inkling-v4/small-v4", "inkling-revised/small"].map(
    recorded,
  );
  const { profiles, left, right } = buildLab(runs);
  assert.deepEqual([left, right], [1, 2]);
  assert.deepEqual(
    profiles.map((p) => p.id),
    ["small-v3", "small-v4", "small"],
  );
  assert.equal(new Set(profiles.map((p) => p.model)).size, 1);
  const [v3, v4] = profiles.map((p) => Object.fromEntries(p.architecture));
  assert.equal(v4!.Scope, v3!.Scope);
  assert.equal(v4!.Validation, v3!.Validation);
  assert.match(v4!.Planner!, /tile\(\)/);
  assert.match(v4!.Code!, /tool-control/);
  assert.notEqual(v4!.Speech, v3!.Speech);
  assert.match(v4!["Prompt source"]!, /Captured/);
});
