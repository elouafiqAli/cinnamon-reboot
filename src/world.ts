import { z } from "zod";
import type { Direction, Kind, Outcome, ReceiptFragment, StateFragment } from "./generated.ts";

export type World = StateFragment;
export type Turn = ReceiptFragment;
type Entity = World["entities"][number];
type Point = { x: number; y: number };

const id = z.string().regex(/^[a-z][a-z0-9-]{0,30}$/);
const xy = { x: z.int(), y: z.int() };
export const actionsSchema = z
  .array(
    z.discriminatedUnion("verb", [
      z.strictObject({
        verb: z.literal("MOVE"),
        direction: z.enum(["NORTH", "EAST", "SOUTH", "WEST"]),
      }),
      z.strictObject({ verb: z.literal("GOTO"), ...xy }),
      z.strictObject({ verb: z.enum(["PICKUP", "DROP", "UNLOCK", "LIGHT"]), id }),
      z.strictObject({
        verb: z.literal("CREATE"),
        id,
        kind: z.enum(["WALL", "ITEM", "KEY", "GATE", "BEACON"]),
        ...xy,
      }),
      z
        .strictObject({
          verb: z.literal("UPDATE"),
          weather: z.enum(["CLEAR", "FOG", "RAIN"]).optional(),
          objective: z
            .string()
            .trim()
            .min(1)
            .max(100)
            .regex(/^[^\p{C}]+$/u)
            .optional(),
        })
        .refine((a) => a.weather || a.objective, "Specify weather or objective"),
    ]),
  )
  .max(32);

const offsets: Record<Direction, [number, number]> = {
  NORTH: [0, -1],
  EAST: [1, 0],
  SOUTH: [0, 1],
  WEST: [-1, 0],
};
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inside = (w: World, p: Point) => p.x >= 0 && p.x < w.width && p.y >= 0 && p.y < w.height;
const at = (w: World, p: Point) => w.entities.find((e) => same(e, p));
const blocked = (e?: Entity) => e?.kind === "WALL" || (e?.kind === "GATE" && !e.active);
const neighbor = (p: Point, d: Direction) => ({ x: p.x + offsets[d][0], y: p.y + offsets[d][1] });

function render(w: World) {
  const symbols: Record<Kind, string> = { WALL: "#", GATE: "+", ITEM: "*", KEY: "k", BEACON: "b" };
  return Array.from({ length: w.height }, (_, y) =>
    Array.from({ length: w.width }, (_, x) => {
      if (same(w.actor, { x, y })) return "@";
      const e = at(w, { x, y });
      if (!e) return ".";
      if (e.active) return e.kind === "GATE" ? "/" : "B";
      return symbols[e.kind];
    }).join(""),
  );
}

export function griswold(): World {
  const entities: Entity[] = [];
  function put(id: string, kind: Kind, x: number, y: number) {
    entities.push({ id, kind, x, y, active: false });
  }
  for (const y of [2, 3, 4]) put("rock-" + y, "WALL", 2, y);
  for (const y of [0, 1, 2, 4, 5, 6]) put("ridge-" + y, "WALL", 5, y);
  put("pass", "GATE", 5, 3);
  put("brass", "KEY", 3, 1);
  put("north", "BEACON", 9, 1);
  put("crag", "WALL", 7, 2);
  put("bluff", "WALL", 7, 3);
  const world: World = {
    name: "Griswold",
    width: 11,
    height: 7,
    revision: 0,
    weather: "CLEAR",
    objective: "Find the mountain pass",
    actor: { x: 1, y: 3, inventory: [] },
    entities,
    map: [],
  };
  world.map = render(world);
  return world;
}

export function focus(w: World, ids: string[], kinds: Kind[]) {
  const named = new Set(ids);
  const rank = (e: Entity) =>
    named.has(e.id) ? 0 : distance(w.actor, e) <= 1 ? 1 : kinds.includes(e.kind) ? 2 : 3;
  return w.entities
    .filter((e) => rank(e) < 3)
    .sort((a, b) => rank(a) - rank(b) || distance(w.actor, a) - distance(w.actor, b))
    .slice(0, 10);
}

// Uniform-cost steps. A breadth-first search also distinguishes an empty route from no route.
export function route(w: World, goal: Point) {
  const queue: { pos: Point; path: Direction[] }[] = [{ pos: w.actor, path: [] }];
  const seen = new Set<number>();
  for (const { pos, path } of queue) {
    if (same(pos, goal)) return path;
    const key = pos.y * w.width + pos.x;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const d of Object.keys(offsets) as Direction[]) {
      const next = neighbor(pos, d);
      if (inside(w, next) && !blocked(at(w, next))) queue.push({ pos: next, path: [...path, d] });
    }
  }
  throw Error(`No walkable route to (${goal.x},${goal.y}).`);
}

export function simulate(current: World, revision: number, input: unknown): Turn {
  if (current.revision !== revision) throw Error("Stale plan. Observe Griswold and plan again.");
  const actions = actionsSchema.parse(input);
  if (!actions.length) throw Error("A turn needs at least one action.");
  const w = structuredClone(current);
  const a = w.actor;
  const events: Turn["events"] = [];
  function emit(outcome: Outcome, message: string) {
    events.push({ outcome, message, x: a.x, y: a.y });
  }
  function step(d: Direction) {
    const next = neighbor(a, d);
    const e = at(w, next);
    if (!inside(w, next) || blocked(e)) {
      emit("COLLISION", `${d} blocked by ${e?.id ?? "the map edge"}. Stayed at (${a.x},${a.y}).`);
      return;
    }
    Object.assign(a, next);
    emit("MOVED", `${d} to (${a.x},${a.y}).`);
  }
  for (const action of actions) {
    switch (action.verb) {
      case "MOVE":
        step(action.direction);
        break;
      case "GOTO": {
        const path = route(w, action);
        for (const d of path) step(d);
        emit("ARRIVED", `Reached (${a.x},${a.y}) in ${path.length} steps.`);
        break;
      }
      case "UPDATE":
        if (action.weather) w.weather = action.weather;
        if (action.objective) w.objective = action.objective;
        emit("UPDATED", `${w.weather} · ${w.objective}`);
        break;
      case "CREATE": {
        const { id, kind, x, y } = action;
        if ([...w.entities, ...a.inventory].some((e) => e.id === id))
          throw Error("ID already in use.");
        if (!inside(w, action) || at(w, action) || same(a, action))
          throw Error("Choose an empty square inside the map.");
        w.entities.push({ id, kind, x, y, active: false });
        emit("CREATED", `Placed ${id} (${kind}) at (${x},${y}).`);
        break;
      }
      case "PICKUP": {
        const e = at(w, a);
        if (!e || e.id !== action.id || !["KEY", "ITEM"].includes(e.kind))
          throw Error(`No collectible ${action.id} here.`);
        w.entities.splice(w.entities.indexOf(e), 1);
        a.inventory.push({ id: e.id, kind: e.kind });
        emit("PICKED_UP", `Picked up ${e.id}.`);
        break;
      }
      case "DROP": {
        const item = a.inventory.find((e) => e.id === action.id);
        if (!item || at(w, a)) throw Error("Carry the item to an empty square first.");
        a.inventory.splice(a.inventory.indexOf(item), 1);
        w.entities.push({ ...item, x: a.x, y: a.y, active: false });
        emit("DROPPED", `Left ${item.id} at (${a.x},${a.y}).`);
        break;
      }
      case "UNLOCK":
      case "LIGHT": {
        const gate = action.verb === "UNLOCK";
        const target = w.entities.find((e) => e.id === action.id);
        if (!target || target.kind !== (gate ? "GATE" : "BEACON")) {
          throw Error(
            gate
              ? "unlock requires the gate ID. The key is spent automatically."
              : "light requires the beacon ID. The wick is spent automatically.",
          );
        }
        if (target.active || distance(a, target) !== (gate ? 1 : 0)) {
          throw Error(gate ? "Stand next to the locked gate." : "Stand on the unlit beacon.");
        }
        const cost = a.inventory.findIndex((i) =>
          gate ? i.kind === "KEY" : i.id === "wick" && i.kind === "ITEM",
        );
        if (cost < 0) throw Error(gate ? "A key is required." : "A wick is required.");
        a.inventory.splice(cost, 1);
        target.active = true;
        emit(gate ? "UNLOCKED" : "LIT", `${gate ? "Unlocked" : "Lit"} ${target.id}.`);
        break;
      }
    }
  }
  w.revision++;
  w.map = render(w);
  return { world: w, events };
}
