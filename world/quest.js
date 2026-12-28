import { griswold, simulate } from "../src/world.ts";

const camp = { x: 1, y: 3 };
const at = (a, b) => a?.x === b.x && a.y === b.y;

export function initial() {
  const world = griswold();
  return simulate(world, world.revision, [
    { verb: "CREATE", id: "wick", kind: "ITEM", x: 1, y: 1 },
    { verb: "CREATE", id: "medicine", kind: "ITEM", x: 9, y: 5 },
    { verb: "CREATE", id: "landslide", kind: "WALL", x: 8, y: 4 },
  ]).world;
}

// Derive progress from Griswold so returning to camp or spending an item never resets a goal.
function progress({ actor, entities }) {
  const find = (id) => entities.find((e) => e.id === id);
  const has = (id) => actor.inventory.some((item) => item.id === id);
  const gate = find("pass");
  const beacon = find("north");
  const delivered = beacon.active && at(find("medicine"), camp);
  return { find, has, gate, beacon, delivered };
}

export function goals(world) {
  const { find, has, gate, beacon, delivered } = progress(world);
  function goal(icon, name, done, { x, y }, hint) {
    return { icon, name, done, x, y, hint };
  }
  return [
    goal(
      "wick",
      "Find the lantern wick",
      has("wick") || beacon.active,
      find("wick") ?? { x: 1, y: 1 },
      "Pip, look two hops north of camp. That little spool will light our beacon!",
    ),
    goal(
      "key",
      "Find the brass key",
      has("brass") || gate.active,
      find("brass") ?? { x: 3, y: 1 },
      "See that glint just above the rocks near camp? Go scoop up the key!",
    ),
    goal(
      "gate",
      "Unlock the pass",
      gate.active,
      { x: gate.x - 1, y: gate.y },
      "Stand just west of the gate, Pip. Give that brass key a turn!",
    ),
    goal(
      "beacon",
      "Light the north beacon",
      beacon.active,
      beacon,
      "Head up the trail beyond the gate. Stand at the beacon and tuck the wick inside!",
    ),
    goal(
      "medicine",
      "Find the medicine",
      has("medicine") || delivered,
      find("medicine") ?? { x: 9, y: 5 },
      "Look south of the beacon, Pip. The medicine is just past that fallen rock!",
    ),
    goal(
      "camp",
      "Deliver the medicine",
      delivered,
      camp,
      "Back through the pass we go! Leave the medicine at our campsite.",
    ),
  ];
}

export function interaction(world) {
  const { actor } = world;
  const { find, has, gate, beacon, delivered } = progress(world);
  if (delivered) return null;
  for (const [id, icon, name] of [
    ["wick", "wick", "Take wick"],
    ["brass", "key", "Take key"],
    ["medicine", "medicine", "Take medicine"],
  ]) {
    if (at(find(id), actor)) return { name, icon, action: { verb: "PICKUP", id } };
  }
  if (!gate.active && Math.abs(actor.x - gate.x) + Math.abs(actor.y - gate.y) === 1) {
    const label = { name: "Unlock gate", icon: "gate" };
    return has("brass")
      ? { ...label, action: { verb: "UNLOCK", id: gate.id } }
      : {
          ...label,
          hint: "Locked tight! Look for the brass key just north of the rocks near camp.",
        };
  }
  if (!beacon.active && at(actor, beacon)) {
    const label = { name: "Light beacon", icon: "beacon" };
    return has("wick")
      ? { ...label, action: { verb: "LIGHT", id: beacon.id } }
      : { ...label, hint: "We need a wick, Pip. I spotted one two steps north of camp!" };
  }
  if (at(actor, camp) && has("medicine")) {
    const label = { name: "Deliver medicine", icon: "camp" };
    return beacon.active
      ? { ...label, action: { verb: "DROP", id: "medicine" } }
      : {
          ...label,
          hint: "Hold on to the parcel, Pip! Light the north beacon to signal the ranger first.",
        };
  }
  return null;
}
