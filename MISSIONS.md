# The Lantern Run

Twenty linked conversations in Griswold. The actor asks each question and Nooa, the qilin advisor, proposes a plan. These scripted turns ran against a fresh GraphQL world. The results below come from the TypeScript cells and the server.

Open [the offline replay](Griswold.html) to see the route and inspect a turn. In the terminal, use `next` for the scripted version or `next live` for an Inkling proposal. Use `run` for a pending action.

## 01 · Base camp

**Actor**  
Nooa, where did we land? Mark this spot so we can find our way back.

**Nooa**  
We’re in Griswold. I’ll keep the camp coordinates in our field notes and read the map.

**Expected outcome**  
Camp saved at (1,3). The actor stays put.

```ts
const {x,y} = world.actor; memory.home = {x,y}; say(memory.home); say(world.map.join("\n"));
```

**Execution**  
Revision 0 · Actor (1,3) · Pack empty

```text
{"x":1,"y":3}
.....#.....
...k.#...b.
..#..#.#...
.@#..+.#...
..#..#.....
.....#.....
.....#.....
```

## 02 · Fog on the ridge

**Actor**  
Fog’s rolling in. Can you update the conditions and set our goal to lighting the north beacon?

**Nooa**  
Record the fog and put the beacon first on our list.

**Expected outcome**  
Fog and the new objective appear on the server.

```ts
update({weather:"FOG", objective:"Light the north beacon"});
```

**Execution**  
Revision 1 · Actor (1,3) · Pack empty

```text
FOG · Light the north beacon
```

## 03 · The rock face

**Actor**  
Is that a shortcut just east of camp? Try one step.

**Nooa**  
Test the square directly east. If the rock stops us, we’ll take the high trail.

**Expected outcome**  
Collision with rock-3. The actor remains at camp.

```ts
move("EAST");
```

**Execution**  
Revision 2 · Actor (1,3) · Pack empty

```text
EAST blocked by rock-3. Stayed at (1,3).
```

## 04 · A small cache

**Actor**  
We’ll need a wick. Can you mark a supply cache two squares north of here?

**Nooa**  
Place a spare wick on the empty square above camp.

**Expected outcome**  
A wick appears at (1,1).

```ts
create("wick","ITEM",world.actor.x,world.actor.y-2);
```

**Execution**  
Revision 3 · Actor (1,3) · Pack empty

```text
Placed wick (ITEM) at (1,1).
```

## 05 · Collect the wick

**Actor**  
Take me to that cache and pack the wick.

**Nooa**  
Walk to the cache, then pick up the wick on that square.

**Expected outcome**  
The wick leaves the ground and enters the pack.

```ts
const w = entity("wick"); goTo(w.x,w.y); pickup(w.id);
```

**Execution**  
Revision 4 · Actor (1,1) · Pack wick

```text
NORTH to (1,2).
NORTH to (1,1).
Reached (1,1) in 2 steps.
Picked up wick.
```

## 06 · A glint in the fog

**Actor**  
Before we move, can you spot a key and tell me what it opens?

**Nooa**  
The brass key is on this trail. The gate cuts through the middle of the ridge. I’ll mark both.

**Expected outcome**  
Locate brass at (3,1) and pass at (5,3) without moving.

```ts
const key = world.entities.find(e => e.kind === "KEY"); memory.key = key.id; say([key,entity("pass")]);
```

**Execution**  
Revision 4 · Actor (1,1) · Pack wick

```text
[{"id":"brass","kind":"KEY","x":3,"y":1,"active":false},{"id":"pass","kind":"GATE","x":5,"y":3,"active":false}]
```

## 07 · The brass key

**Actor**  
Pick up the key you just found. Leave the wick in my pack.

**Nooa**  
Use our field notes to walk to the key and collect it.

**Expected outcome**  
The actor reaches (3,1) carrying both items.

```ts
const k = entity(memory.key); goTo(k.x,k.y); pickup(k.id);
```

**Execution**  
Revision 5 · Actor (3,1) · Pack wick, brass

```text
EAST to (2,1).
EAST to (3,1).
Reached (3,1) in 2 steps.
Picked up brass.
```

## 08 · Pack check

**Actor**  
I can barely see. What am I carrying, and how many things is that?

**Nooa**  
Let’s read the pack from the server before we head down.

**Expected outcome**  
Report two items, wick and brass.

```ts
const ids: string[] = world.actor.inventory.map(i => i.id); say({count:ids.length, ids});
```

**Execution**  
Revision 5 · Actor (3,1) · Pack wick, brass

```text
{"count":2,"ids":["wick","brass"]}
```

## 09 · West approach

**Actor**  
Guide me around the rocks. Stop one square west of the gate.

**Nooa**  
Aim for the gate’s west side. The route finder will avoid solid rock.

**Expected outcome**  
Reach (4,3) without a collision.

```ts
const g = entity("pass"); goTo(g.x-1,g.y);
```

**Execution**  
Revision 6 · Actor (4,3) · Pack wick, brass

```text
EAST to (4,1).
SOUTH to (4,2).
SOUTH to (4,3).
Reached (4,3) in 3 steps.
```

## 10 · Test the lock

**Actor**  
Try walking through first. Don’t spend the key yet.

**Nooa**  
Take one step east and keep the key in your pack.

**Expected outcome**  
The locked gate blocks the actor. Both items remain.

```ts
move("EAST");
```

**Execution**  
Revision 7 · Actor (4,3) · Pack wick, brass

```text
EAST blocked by pass. Stayed at (4,3).
```

## 11 · Open the pass

**Actor**  
All right, use the brass key. Can you open the pass from here?

**Nooa**  
We’re beside the gate. Use the key here and wait for the latch.

**Expected outcome**  
The gate opens and consumes the key. The wick remains.

```ts
unlock("pass");
```

**Execution**  
Revision 8 · Actor (4,3) · Pack wick

```text
Unlocked pass.
```

## 12 · Through the ridge

**Actor**  
Cross now, but wait for me just on the other side.

**Nooa**  
Walk through the open gate to its eastern neighbor.

**Expected outcome**  
Cross the gate and stop at (6,3).

```ts
const g = entity("pass"); goTo(g.x+1,g.y);
```

**Execution**  
Revision 9 · Actor (6,3) · Pack wick

```text
EAST to (5,3).
EAST to (6,3).
Reached (6,3) in 2 steps.
```

## 13 · A second errand

**Actor**  
The ranger left medicine at (9,5). Add it to the map, along with a fallen rock at (8,4).

**Nooa**  
Mark the medicine and the new obstacle so we can route around it.

**Expected outcome**  
Both entities appear in one turn.

```ts
create("medicine","ITEM",9,5); create("landslide","WALL",8,4);
```

**Execution**  
Revision 10 · Actor (6,3) · Pack wick

```text
Placed medicine (ITEM) at (9,5).
Placed landslide (WALL) at (8,4).
```

## 14 · Beacon approach

**Actor**  
We’ll collect the medicine later. Can you get us to the north beacon first?

**Nooa**  
Head north around the bluff, then walk onto the beacon. Save the wick for my signal.

**Expected outcome**  
Reach the unlit beacon at (9,1).

```ts
const b = entity("north"); goTo(b.x,b.y);
```

**Execution**  
Revision 11 · Actor (9,1) · Pack wick

```text
NORTH to (6,2).
NORTH to (6,1).
EAST to (7,1).
EAST to (8,1).
EAST to (9,1).
Reached (9,1) in 5 steps.
```

## 15 · First light

**Actor**  
That’s the signal. Light it!

**Nooa**  
Use the wick here. When the beacon catches, switch our objective to the delivery.

**Expected outcome**  
The beacon stays lit, the wick is spent and the objective changes.

```ts
light("north"); update({objective:"Bring medicine to camp"});
```

**Execution**  
Revision 12 · Actor (9,1) · Pack empty

```text
Lit north.
FOG · Bring medicine to camp
```

## 16 · A change of plans

**Actor**  
Actually, wait. Did the light take? Check the route back before we leave.

**Nooa**  
Check the beacon, the pass and our saved camp. We’ll hold this position.

**Expected outcome**  
Confirm the lit beacon, the open pass and camp at (1,3).

```ts
say({lit:entity("north").active, passOpen:entity("pass").active, home:memory.home});
```

**Execution**  
Revision 12 · Actor (9,1) · Pack empty

```text
{"lit":true,"passOpen":true,"home":{"x":1,"y":3}}
```

## 17 · The ranger’s parcel

**Actor**  
Go ahead and fetch the medicine. Watch out for that landslide.

**Nooa**  
Walk to the parcel, staying clear of the new rock, and stow the medicine.

**Expected outcome**  
Reach (9,5) carrying the medicine.

```ts
const m = entity("medicine"); goTo(m.x,m.y); pickup(m.id);
```

**Execution**  
Revision 13 · Actor (9,5) · Pack medicine

```text
SOUTH to (9,2).
SOUTH to (9,3).
SOUTH to (9,4).
SOUTH to (9,5).
Reached (9,5) in 4 steps.
Picked up medicine.
```

## 18 · Homeward

**Actor**  
Take me back to our original camp. Keep the parcel with me.

**Nooa**  
Use the coordinates we saved when we arrived. The open pass is our way home.

**Expected outcome**  
Return to (1,3) with the medicine.

```ts
const {x,y} = memory.home; goTo(x,y);
```

**Execution**  
Revision 14 · Actor (1,3) · Pack medicine

```text
WEST to (8,5).
WEST to (7,5).
NORTH to (7,4).
WEST to (6,4).
NORTH to (6,3).
WEST to (5,3).
WEST to (4,3).
NORTH to (4,2).
NORTH to (4,1).
WEST to (3,1).
WEST to (2,1).
WEST to (1,1).
SOUTH to (1,2).
SOUTH to (1,3).
Reached (1,3) in 14 steps.
```

## 19 · Hand over the parcel

**Actor**  
Leave the parcel here, step west so I can see it, and clear the fog. We’re done.

**Nooa**  
Set the medicine down at camp, step aside and mark the mission complete.

**Expected outcome**  
Medicine rests at camp. The actor stands at (0,3) under clear skies.

```ts
drop("medicine"); move("WEST"); update({weather:"CLEAR",objective:"Delivery complete"});
```

**Execution**  
Revision 15 · Actor (0,3) · Pack empty

```text
Left medicine at (1,3).
WEST to (0,3).
CLEAR · Delivery complete
```

## 20 · Field report

**Actor**  
Nooa, show the final map and confirm the delivery, the light and my pack.

**Nooa**  
Check the parcel against our first camp marker, then read the beacon and pack from Griswold.

**Expected outcome**  
Confirm delivery, a lit beacon and an empty pack. No further movement.

```ts
const m = entity("medicine"); say({delivered:m.x===memory.home.x && m.y===memory.home.y, lit:entity("north").active, pack:world.actor.inventory}); say(world.map.join("\n"));
```

**Execution**  
Revision 15 · Actor (0,3) · Pack empty

```text
{"delivered":true,"lit":true,"pack":[]}
.....#.....
.....#...B.
..#..#.#...
@*#../.#...
..#..#..#..
.....#.....
.....#.....
```
