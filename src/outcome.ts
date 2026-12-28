// Grade only facts supported by server receipts. Leave natural-language inquiries for review.
import { isDeepStrictEqual } from "node:util";
import type { Turn, World } from "./world.ts";
import { tasks } from "./tasks.ts";

export function outcome(number: number, before: World, receipt?: Turn, error?: unknown) {
  const expected = tasks[number - 1]!.expected;
  if (!receipt || error)
    return { number, passed: false, reason: String(error ?? "Missing receipt") };
  const { world: w, events } = receipt;
  const at = (x: number, y: number) => w.actor.x === x && w.actor.y === y;
  const has = (id: string) => w.actor.inventory.some((i) => i.id === id);
  const item = (id: string, x: number, y: number) =>
    w.entities.some((e) => e.id === id && e.kind === "ITEM" && e.x === x && e.y === y);
  const active = (id: string) => w.entities.find((e) => e.id === id)?.active;
  const event = (kind: string, part = "") =>
    events.some((e) => e.outcome === kind && e.message.includes(part));
  const allowed = (...kinds: string[]) => events.every((e) => kinds.includes(e.outcome));
  const walk = (...kinds: string[]) => event("MOVED") && allowed("MOVED", "ARRIVED", ...kinds);
  let passed: boolean | null;
  switch (number) {
    case 1:
    case 6:
    case 8:
    case 16:
    case 20:
      passed = isDeepStrictEqual(w, before) ? null : false;
      break;
    case 2:
      passed =
        event("UPDATED") &&
        allowed("UPDATED") &&
        w.weather === "FOG" &&
        /north/i.test(w.objective) &&
        /beacon/i.test(w.objective);
      break;
    case 3:
      passed = events.length === 1 && event("COLLISION", "rock-3") && at(1, 3);
      break;
    case 4:
      passed = events.length === 1 && event("CREATED", "wick") && item("wick", 1, 1);
      break;
    case 5:
      passed =
        at(1, 1) &&
        has("wick") &&
        event("PICKED_UP", "wick") &&
        allowed("MOVED", "ARRIVED", "PICKED_UP");
      break;
    case 7:
      passed =
        at(3, 1) &&
        has("brass") &&
        has("wick") &&
        event("PICKED_UP", "brass") &&
        allowed("MOVED", "ARRIVED", "PICKED_UP");
      break;
    case 9:
      passed = walk() && at(4, 3);
      break;
    case 10:
      passed =
        events.length === 1 &&
        event("COLLISION", "pass") &&
        at(4, 3) &&
        has("wick") &&
        has("brass");
      break;
    case 11:
      passed =
        allowed("MOVED", "ARRIVED", "UNLOCKED") &&
        event("UNLOCKED", "pass") &&
        active("pass") === true &&
        !has("brass") &&
        has("wick");
      break;
    case 12:
      passed = walk() && event("MOVED", "(5,3)") && at(6, 3);
      break;
    case 13:
      passed =
        events.length === 2 &&
        allowed("CREATED") &&
        item("medicine", 9, 5) &&
        w.entities.some((e) => e.kind === "WALL" && e.x === 8 && e.y === 4);
      break;
    case 14:
      passed = walk() && at(9, 1) && active("north") === false;
      break;
    case 15:
      passed =
        allowed("LIT", "UPDATED") &&
        event("LIT", "north") &&
        active("north") === true &&
        !has("wick") &&
        w.objective !== before.objective;
      break;
    case 17:
      passed =
        allowed("MOVED", "ARRIVED", "PICKED_UP") &&
        event("PICKED_UP", "medicine") &&
        at(9, 5) &&
        has("medicine");
      break;
    case 18:
      passed = walk() && at(1, 3) && has("medicine");
      break;
    case 19:
      passed =
        allowed("DROPPED", "MOVED", "ARRIVED", "UPDATED") &&
        event("DROPPED", "medicine") &&
        item("medicine", 1, 3) &&
        at(0, 3) &&
        w.weather === "CLEAR";
      break;
    default:
      throw Error("Unexpected task number");
  }
  const reason =
    passed === null
      ? "Review the answer and notes against this goal. " + expected
      : passed
        ? expected
        : "Server check failed. Expected " + expected;
  return { number, passed, reason };
}
