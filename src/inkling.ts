import type { Observation } from "./context.ts";
import type { World, Turn } from "./world.ts";

function point(value: unknown): value is { x: number; y: number } {
  return (
    !!value &&
    typeof value === "object" &&
    "x" in value &&
    "y" in value &&
    Number.isInteger(value.x) &&
    Number.isInteger(value.y)
  );
}

// Only receipts accepted in this session can establish a drop. The goal text,
// another model reply, or a newly created parcel cannot supply that evidence.
export class DropRecords {
  private records = new Map<string, { x: number; y: number; revision: number }>();

  accept({ world, events }: Turn) {
    for (const [id, pos] of this.records) {
      if (!world.entities.some((e) => e.id === id && e.x === pos.x && e.y === pos.y))
        this.records.delete(id);
    }
    for (const { id, x, y, kind } of world.entities) {
      if (
        kind === "ITEM" &&
        events.some((e) => e.outcome === "DROPPED" && e.message === `Left ${id} at (${x},${y}).`)
      )
        this.records.set(id, { x, y, revision: world.revision });
    }
  }

  atCamp(home: unknown, world: World) {
    if (!point(home)) return;
    const parcel = world.entities.find(
      (e) => e.kind === "ITEM" && e.x === home.x && e.y === home.y,
    );
    const drop = parcel && this.records.get(parcel.id);
    if (parcel && drop && drop.x === home.x && drop.y === home.y)
      return `Receipt r${drop.revision}: ${parcel.id} was dropped at saved camp (${home.x},${home.y}) and is still there.`;
  }
}

export function briefSmall(
  obs: Observation,
  before: World,
  drops: DropRecords,
  measureHome: boolean,
) {
  obs.rules.push(
    "The objective is a goal, never proof of progress. Check the actual inventory, positions and active flags. Mention only facts supported by the latest evidence.",
  );
  if (/\b(?:deliver(?:ed|y)?|parcel|hand[- ]?off)\b/i.test(obs.question)) {
    obs.rules.push(
      "For a camp delivery, compare the dropped item's location with the saved camp. An empty pack alone proves nothing.",
    );
    obs.deliveryRecord = drops.atCamp(obs.memory.home, before);
    if (obs.deliveryRecord) obs.rules.push(obs.deliveryRecord);
  }
  if (measureHome && obs.readOnly && point(obs.memory.home)) {
    obs.rules.push(
      "Measure the requested return route with checkRoute in a ts block before answering. Report its destination, distance or blockage, and the state of any crossing on the way. Stay put.",
    );
    return true;
  }
  return false;
}

export function smallReceipt(world: World, receipt: Turn) {
  // Distinguish the goal from physical state even when an UPDATE only changes weather.
  return [
    "Weather " + world.weather,
    ...receipt.events.map((e) =>
      e.outcome === "UPDATED"
        ? "UPDATED · Weather " + world.weather + " · Goal text (unverified): " + world.objective
        : e.outcome + " · " + e.message,
    ),
  ];
}
