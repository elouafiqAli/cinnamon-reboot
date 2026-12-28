import type { Proposal } from "./advisor.ts";

export type Task = Proposal & { title: string; question: string; expected: string };
function task(
  title: string,
  question: string,
  advice: string,
  code: string,
  expected: string,
): Task {
  return { title, question, advice, code, expected };
}

// A connected expedition. Each scripted cell is run against the latest GraphQL observation.
export const tasks = [
  task(
    "Base camp",
    "Nooa, where did we land? Mark this spot so we can find our way back.",
    "We’re in Griswold. I’ll keep the camp coordinates in our field notes and read the map.",
    'const {x,y} = world.actor; memory.home = {x,y}; say(memory.home); say(world.map.join("\\n"));',
    "Camp saved at (1,3). The actor stays put.",
  ),
  task(
    "Fog on the ridge",
    "Fog’s rolling in. Can you update the conditions and set our goal to lighting the north beacon?",
    "Record the fog and put the beacon first on our list.",
    'update({weather:"FOG", objective:"Light the north beacon"});',
    "Fog and the new objective appear on the server.",
  ),
  task(
    "The rock face",
    "Is that a shortcut just east of camp? Try one step.",
    "Test the square directly east. If the rock stops us, we’ll take the high trail.",
    'move("EAST");',
    "Collision with rock-3. The actor remains at camp.",
  ),
  task(
    "A small cache",
    "We’ll need a wick. Can you mark a supply cache two squares north of here?",
    "Place a spare wick on the empty square above camp.",
    'create("wick","ITEM",world.actor.x,world.actor.y-2);',
    "A wick appears at (1,1).",
  ),
  task(
    "Collect the wick",
    "Take me to that cache and pack the wick.",
    "Walk to the cache, then pick up the wick on that square.",
    'const w = entity("wick"); goTo(w.x,w.y); pickup(w.id);',
    "The wick leaves the ground and enters the pack.",
  ),
  task(
    "A glint in the fog",
    "Before we move, can you spot a key and tell me what it opens?",
    "The brass key is on this trail. The gate cuts through the middle of the ridge. I’ll mark both.",
    'const key = world.entities.find(e => e.kind === "KEY"); memory.key = key.id; say([key,entity("pass")]);',
    "Locate brass at (3,1) and pass at (5,3) without moving.",
  ),
  task(
    "The brass key",
    "Pick up the key you just found. Leave the wick in my pack.",
    "Use our field notes to walk to the key and collect it.",
    "const k = entity(memory.key); goTo(k.x,k.y); pickup(k.id);",
    "The actor reaches (3,1) carrying both items.",
  ),
  task(
    "Pack check",
    "I can barely see. What am I carrying, and how many things is that?",
    "Let’s read the pack from the server before we head down.",
    "const ids: string[] = world.actor.inventory.map(i => i.id); say({count:ids.length, ids});",
    "Report two items, wick and brass.",
  ),
  task(
    "West approach",
    "Guide me around the rocks. Stop one square west of the gate.",
    "Aim for the gate’s west side. The route finder will avoid solid rock.",
    'const g = entity("pass"); goTo(g.x-1,g.y);',
    "Reach (4,3) without a collision.",
  ),
  task(
    "Test the lock",
    "Try walking through first. Don’t spend the key yet.",
    "Take one step east and keep the key in your pack.",
    'move("EAST");',
    "The locked gate blocks the actor. Both items remain.",
  ),
  task(
    "Open the pass",
    "All right, use the brass key. Can you open the pass from here?",
    "We’re beside the gate. Use the key here and wait for the latch.",
    'unlock("pass");',
    "The gate opens and consumes the key. The wick remains.",
  ),
  task(
    "Through the ridge",
    "Cross now, but wait for me just on the other side.",
    "Walk through the open gate to its eastern neighbor.",
    'const g = entity("pass"); goTo(g.x+1,g.y);',
    "Cross the gate and stop at (6,3).",
  ),
  task(
    "A second errand",
    "The ranger left medicine at (9,5). Add it to the map, along with a fallen rock at (8,4).",
    "Mark the medicine and the new obstacle so we can route around it.",
    'create("medicine","ITEM",9,5); create("landslide","WALL",8,4);',
    "Both entities appear in one turn.",
  ),
  task(
    "Beacon approach",
    "We’ll collect the medicine later. Can you get us to the north beacon first?",
    "Head north around the bluff, then walk onto the beacon. Save the wick for my signal.",
    'const b = entity("north"); goTo(b.x,b.y);',
    "Reach the unlit beacon at (9,1).",
  ),
  task(
    "First light",
    "That’s the signal. Light it!",
    "Use the wick here. When the beacon catches, switch our objective to the delivery.",
    'light("north"); update({objective:"Bring medicine to camp"});',
    "The beacon stays lit, the wick is spent and the objective changes.",
  ),
  task(
    "A change of plans",
    "Actually, wait. Did the light take? Check the route back before we leave.",
    "Check the beacon, the pass and our saved camp. We’ll hold this position.",
    'say({lit:entity("north").active, passOpen:entity("pass").active, home:memory.home});',
    "Confirm the lit beacon, the open pass and camp at (1,3).",
  ),
  task(
    "The ranger’s parcel",
    "Go ahead and fetch the medicine. Watch out for that landslide.",
    "Walk to the parcel, staying clear of the new rock, and stow the medicine.",
    'const m = entity("medicine"); goTo(m.x,m.y); pickup(m.id);',
    "Reach (9,5) carrying the medicine.",
  ),
  task(
    "Homeward",
    "Take me back to our original camp. Keep the parcel with me.",
    "Use the coordinates we saved when we arrived. The open pass is our way home.",
    "const {x,y} = memory.home; goTo(x,y);",
    "Return to (1,3) with the medicine.",
  ),
  task(
    "Hand over the parcel",
    "Leave the parcel here, step west so I can see it, and clear the fog. We’re done.",
    "Set the medicine down at camp, step aside and mark the mission complete.",
    'drop("medicine"); move("WEST"); update({weather:"CLEAR",objective:"Delivery complete"});',
    "Medicine rests at camp. The actor stands at (0,3) under clear skies.",
  ),
  task(
    "Field report",
    "Nooa, show the final map and confirm the delivery, the light and my pack.",
    "Check the parcel against our first camp marker, then read the beacon and pack from Griswold.",
    'const m = entity("medicine"); say({delivered:m.x===memory.home.x && m.y===memory.home.y, lit:entity("north").active, pack:world.actor.inventory}); say(world.map.join("\\n"));',
    "Confirm delivery, a lit beacon and an empty pack. No further movement.",
  ),
];
