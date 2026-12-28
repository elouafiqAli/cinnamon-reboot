import type { GridClient } from "./client.ts";
import type { Memory } from "./cell.ts";
import type { Exchange } from "./advisor.ts";
import type { Kind } from "./generated.ts";

// Retrieval hints are independent of the campaign. An explicit ID can name any type.
const hints: [RegExp, Kind[]][] = [
  [/\b(keys?|locks?|unlock|gates?|pass|cross|route back)\b/i, ["KEY", "GATE"]],
  [/\b(beacons?|light|lit|signal)\b/i, ["BEACON"]],
  [/\b(items?|cache|pick ?up|fetch|wick|medicine|parcel|delivery|deliver|supplies)\b/i, ["ITEM"]],
];
export async function context(
  grid: GridClient,
  question: string,
  notes: Memory,
  history: Exchange[],
) {
  const recent = history.slice(-2);
  const text = [question, ...recent.map((h) => h.question)].join(" ");
  const ids = Array.from(new Set(text.toLowerCase().match(/[a-z][a-z0-9-]{0,30}/g))).slice(0, 64);
  const kinds = Array.from(
    new Set(hints.flatMap(([regex, types]) => (regex.test(text) ? types : []))),
  );
  const { fieldGuide, gridWorld: w, focus } = await grid.brief(ids, kinds);
  // Session notes can contain whole maps or long outputs. Only pass small facts.
  const memory = Object.fromEntries(
    Object.entries(notes)
      .filter(([k, v]) => k.length <= 40 && JSON.stringify(v).length <= 96 && !Array.isArray(v))
      .slice(0, 8),
  );
  const readOnly =
    (/^\s*(?:actually,?\s*)?wait[,.!?]/i.test(question) ||
      /\b(before (?:we|i) (?:move|leave)|hold position|stay put|without moving|don[’']t move|do not move|check (?:the )?route)\b/i.test(
        question,
      )) &&
    !/\b(?:then|after that) (?:move|go|walk|take)\b/i.test(question);
  const rules: string[] = [];
  if (readOnly) rules.push("Read only. Use print or checkRoute. No actions.");
  if (/\bwick\b/i.test(question))
    rules.push(
      "Fuel is ITEM with exact ID wick. A supply cache is the item itself. No container or aliases.",
    );
  if (/\bcross\b/i.test(question))
    rules.push("cross(gateId) steps through an open gate and stops beyond it.");
  if (/\b(?:parcel|deliver|delivery)\b/i.test(question)) {
    const pickup = recent
      .flatMap((h) => Array.from(h.summary.matchAll(/Picked up ([a-z0-9-]+)\./g), (m) => m[1]))
      .at(-1);
    if (pickup) rules.push("Most recent pickup: " + pickup);
  }
  return {
    fieldGuide,
    readOnly,
    rules,
    world: {
      name: w.name,
      revision: w.revision,
      size: [w.width, w.height],
      at: [w.actor.x, w.actor.y],
      pack: w.actor.inventory.map((i) => [i.id, i.kind]),
      weather: w.weather,
      objective: w.objective,
      objects: focus.map((e) => [
        e.id,
        e.kind,
        e.x,
        e.y,
        ...(["BEACON", "GATE"].includes(e.kind) ? [e.active] : []),
      ]),
    },
    memory,
    recent: recent.map((h) => ({
      player: h.question.slice(0, 160),
      plan: h.plan,
      result: h.summary,
      answer: h.answer,
    })),
    question,
  };
}
export type Observation = Awaited<ReturnType<typeof context>> & {
  stage?: "plan" | "continue" | "answer";
  feedback?: Feedback[];
  inspection?: string;
  finalCell?: boolean;
  retry?: boolean;
  displayMap?: boolean;
  deliveryRecord?: string;
};

export type Feedback = {
  plan: string;
  code: string;
  status: "rejected" | "observed" | "committed";
  evidence: string;
};
