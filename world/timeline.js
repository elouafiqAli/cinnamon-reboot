import { griswold, route, simulate } from "../src/world.ts";
import { X, Z } from "./art.js";

// Fixed-rate frames make the state after a backwards seek independent of playback speed.
export const FPS = 30;
const names = { question: "Pip", plan: "Plan", answer: "Reply", event: "Action", verdict: "Result" };
const spots = [
  null,
  [1, 3],
  null,
  [2, 3],
  [1, 1],
  [1, 1],
  [3, 1],
  [3, 1],
  null,
  [4, 3],
  [5, 3],
  [5, 3],
  [6, 3],
  [9, 5],
  [9, 1],
  [9, 1],
  [1, 3],
  [9, 5],
  [1, 3],
  [1, 3],
  [1, 3],
];
const badges =
  "camp mount step wick wick key key bag step gate gate gate medicine beacon beacon map medicine camp camp star".split(
    " ",
  );
export function marker(number) {
  return { tile: spots[number], icon: badges[number - 1] };
}

// Dialogue is paged at word boundaries. The unabridged text stays in the journal.
function pages(text) {
  const parts = [];
  let rest = text.trim();
  while (rest.length > 148) {
    const cut = rest.lastIndexOf(" ", 148);
    const at = cut >= 72 ? cut : 148;
    parts.push(rest.slice(0, at));
    rest = rest.slice(at).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

export function makeTimeline(agent) {
  let w = griswold(),
    steps = 0,
    face = 1,
    met = 0,
    frame = 0;
  const clips = [],
    chapters = [];
  function append(chapter, kind, seconds, text, extra = {}) {
    const duration = Math.max(1, Math.round(seconds * FPS));
    const c = {
      index: clips.length,
      turn: chapter.index,
      start: frame,
      duration,
      kind,
      label: names[kind],
      text,
      steps,
      face,
      w,
      met,
      ...extra,
    };
    clips.push(c);
    frame += duration;
    return c;
  }
  for (const t of agent.turns) {
    const chapter = { index: chapters.length, start: frame, before: w };
    chapters.push(chapter);
    function lines(kind, text) {
      if (!text) return;
      const lines = pages(text);
      lines.forEach((line, page) =>
        append(chapter, kind, Math.max(1.7, 0.84 + line.length * 0.032), line, {
          page,
          pages: lines.length,
          full: text,
        }),
      );
    }
    lines("question", t.question);
    if (t.advice && t.advice !== t.answer) lines("plan", t.advice);
    // Resolve each committed batch once. Intermediate tile snapshots are display
    // frames only. The following turn always starts from the server's batch result.
    if (t.actions.length) {
      const result = simulate(w, w.revision, t.actions);
      const revision = w.revision;
      for (const action of t.actions) {
        const actions =
          action.verb === "GOTO"
            ? route(w, action).map((direction) => ({ verb: "MOVE", direction }))
            : [action];
        for (const part of actions) {
          const single = simulate(w, revision, [part]);
          const event = single.events[0];
          const moved = event.outcome === "MOVED";
          const fromFace = face;
          if (part.direction === "EAST") face = 1;
          if (part.direction === "WEST") face = -1;
          const after = single.world;
          after.revision = revision;
          append(
            chapter,
            "event",
            moved ? 0.4 : event.outcome === "COLLISION" ? 0.82 : 1.06,
            event.message,
            { event, after, fromFace, part },
          );
          if (moved) steps++;
          w = after;
        }
      }
      w = result.world;
    }
    lines("answer", t.answer);
    if (t.passed) met++;
    chapter.after = w;
    chapter.verdict = frame;
    append(
      chapter,
      "verdict",
      t.passed ? 1.5 : Math.max(3.4, 1 + t.reason.length * 0.033),
      t.passed ? t.goal : t.reason,
    );
    chapter.end = frame - 1;
  }
  const movie = { agent, clips, chapters, length: frame };
  // Store only the inexpensive follow-camera and companion filters per frame.
  // A seek during a walk should retain the same camera lag as normal playback.
  const follow = [];
  let x = 0,
    z = 0,
    gx = 0,
    gz = 0,
    side = 1,
    fog = 0,
    door = 0;
  const pan = 1 - Math.exp(-9 / FPS),
    trail = 1 - Math.exp(-5.5 / FPS);
  for (let i = 0; i < frame; i++) {
    const { pose, w, face } = sample(movie, i);
    x += (pose.x - x) * pan;
    z += (pose.z - z) * pan;
    gx += (pose.x - gx) * trail;
    gz += (pose.z - gz) * trail;
    side += (face - side) * trail;
    fog += (((w.weather === "FOG" ? 1 : 0) - fog) * 2) / FPS;
    door +=
      ((w.entities.find((e) => e.kind === "GATE")?.active ? -2.2 : 0) - door) *
      (1 - Math.exp(-6 / FPS));
    follow.push({ x, z, gx, gz, side, fog, door });
  }
  movie.follow = follow;
  return movie;
}

export function sample(movie, at) {
  const frame = Math.max(0, Math.min(movie.length - 1, Math.floor(at)));
  let lo = 0,
    hi = movie.clips.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (movie.clips[mid].start <= frame) lo = mid;
    else hi = mid;
  }
  const c = movie.clips[lo],
    t = movie.agent.turns[c.turn];
  const u = (frame - c.start) / Math.max(1, c.duration - 1);
  const done = c.kind === "verdict";
  const walking = c.event?.outcome === "MOVED";
  const contact = c.event?.outcome === "COLLISION";
  const impact = done && !t.passed;
  const switched = c.after && u >= (walking ? 1 : 0.44);
  const w = switched ? c.after : c.w;
  const pose = {
    x: X(c.w.actor.x),
    z: Z(c.w.actor.y),
    walking,
    air: 0,
    progress: u,
    action: "idle",
    mood: done ? (t.passed ? "win" : "miss") : "idle",
    target: marker(t.number).tile,
  };
  if (walking) {
    pose.action = "walk";
    pose.x += (X(c.after.actor.x) - pose.x) * u;
    pose.z += (Z(c.after.actor.y) - pose.z) * u;
  } else if (contact) {
    const d = c.part.direction,
      v = Math.sin(u * Math.PI);
    pose.x += v * (d === "EAST" ? 0.41 : d === "WEST" ? -0.41 : 0);
    pose.z += v * (d === "SOUTH" ? 0.41 : d === "NORTH" ? -0.41 : 0);
    pose.action = "bump";
    pose.air = 0.15 * v;
  } else if (impact) {
    pose.action = "fail";
    pose.progress = Math.min(1, (u * c.duration) / (FPS * 1.35));
    pose.air = 0;
  } else if (done || (c.event && c.event.outcome !== "UPDATED")) {
    pose.action = c.event?.outcome === "PICKED_UP" ? "pickup" : "cheer";
    pose.air = pose.action === "cheer" ? 0.21 * Math.sin(Math.PI * u) : 0;
  }
  pose.tracking = movie.follow?.[frame];
  pose.stride = (c.steps + (walking ? u : 0)) * 6.4;
  pose.reverse = c.fromFace && c.fromFace !== c.face ? Math.min(1, (frame - c.start) / 5) : 1;
  return {
    frame,
    clip: c,
    entry: t,
    progress: u,
    pose,
    w,
    steps: c.steps + Number(!!(walking && switched)),
    face: c.face,
    met: c.met,
    missed: c.turn + Number(done) - c.met,
  };
}
