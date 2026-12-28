import assert from "node:assert/strict";
import { test } from "node:test";
import { griswold, simulate } from "../src/world.ts";

const { roster } = await import(new URL("../world/roster.mjs", import.meta.url).href);
const { makeTimeline, sample, FPS } = await import(
  new URL("../world/timeline.js", import.meta.url).href
);
const recordings = roster();

test("every goal, including a backwards seek, lands on the recorded snapshot and cumulative score", () => {
  for (const agent of recordings) {
    const movie = makeTimeline(agent);
    let expected = griswold(),
      wins = 0,
      steps = 0;
    assert.equal(movie.chapters.length, 20);
    for (const [i, t] of agent.turns.entries()) {
      const { start, end, verdict } = movie.chapters[i];
      const first = sample(movie, start);
      assert.equal(first.clip.kind, "question");
      assert.deepEqual(first.w, expected);
      assert.equal(first.met, wins);
      if (t.actions.length) {
        const result = simulate(expected, expected.revision, t.actions);
        expected = result.world;
        steps += result.events.filter((e) => e.outcome === "MOVED").length;
      }
      if (t.passed) wins++;
      const result = sample(movie, verdict);
      assert.equal(result.pose.action, t.passed ? "cheer" : "fail");
      assert.equal(result.clip.text, t.passed ? t.goal : t.reason);
      assert.deepEqual(result.w, expected);
      assert.equal(result.steps, steps);
      assert.equal(result.met, wins);
      assert.equal(result.missed, i + 1 - wins);
      assert.deepEqual(sample(movie, end).w, expected);
      assert.deepEqual(sample(movie, start), first);
    }
    assert.equal(sample(movie, movie.length + 1).met, agent.passed);
    assert.equal(sample(movie, -1).frame, 0);
  }
});

test("one-frame stepping across an impact and a walk preserves their distinct meanings", () => {
  const movie = makeTimeline(recordings[0]);
  assert.equal(FPS, 30);
  for (const action of [3, 10]) {
    const turn = movie.chapters[action - 1];
    const poses = new Set();
    for (let frame = turn.start; frame <= turn.end; frame++)
      poses.add(sample(movie, frame).pose.action);
    assert.ok(poses.has("bump"));
    assert.ok(poses.has("cheer"));
    assert.ok(!poses.has("fail"));
  }
  const step = movie.clips.find((c: { event?: { outcome: string } }) => c.event?.outcome === "MOVED");
  const x = sample(movie, step.start + 4);
  const y = sample(movie, x.frame + 1);
  assert.notEqual(x.pose.z, y.pose.z);
  assert.notEqual(x.pose.tracking.z, y.pose.tracking.z);
  assert.deepEqual(sample(movie, y.frame - 1), x);
  const end = sample(movie, step.start + step.duration - 1);
  assert.equal(end.steps, x.steps + 1);
  assert.equal(end.w.actor.y, x.w.actor.y - 1);
});
