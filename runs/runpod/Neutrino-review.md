# Why Nooa sounded like a checklist

On turn 9 with thinking on, Nooa said, “I'll check the safe route to one square west of the gate (4,3), then move there.” It found a three-step route. **The actor stayed at (3,1).** The player saw a promise because the system displayed the plan before Nooa had a chance to learn what happened.

## What the first two Neutrino-2 runs show

| Recorded run | Goals met | Cells using `print()` | Action requests ending with a read alone | Same-turn follow-ups |
| --- | ---: | ---: | ---: | ---: |
| [Thinking off](neutrino-2-off/transcript.md) | 7/20 | 12/20 | 4/15 | 0 |
| [Thinking on](neutrino-2-on/transcript.md) | 10/20 | 14/20 | 4/15 | 0 |

Nooa already printed frequently. Each of the 40 turns received exactly one model response. The original prompt put a short plan and code in a JSON object, and the parser rejected prose followed by a fenced TypeScript block. The optional inspection depended on Nooa requesting another turn explicitly. The actor combined the proposal, printed lines and server events into the answer without asking the model to reconcile them.

The model did receive compact world facts and helper descriptions. It still confused what was visible, what the code could read and what had changed.

* **Turn 7, thinking off.** The actor was at (1,1), with brass at (3,1). Nooa issued `pickup('brass')` without walking to the key. The server rejected it. The later inventory report correctly counted one wick even though the mission required two items.
* **Turn 12, thinking on.** After queuing `cross('pass')`, Nooa printed the starting position (4,3). The server then confirmed two steps east to (6,3). Code reads a fixed snapshot while actions are queued.
* **Turn 13, thinking on.** Looking up a proposed medicine cache with `entity('medicine')` threw an error because it had yet to be created. The actor never placed the medicine or the rock. Later delivery requests inherited that failure.

## A better turn

1. **Brief Nooa before the question.** Give it the movement rules, inventory and gate mechanics, coordinate system, and the difference between a route check and a move. Follow with the current position, pack, objective, remembered landmarks and relevant objects. Explain which observations are partial. Offer a safe way to check whether a tile or entity exists.
2. **Let Nooa speak to the player.** Ask for a short plan with a reason in everyday language, followed by one TypeScript block when an action or inspection is needed. Keep the player’s question and the public plan together.
3. **Return evidence automatically.** Record reads, attempted actions, routes, rejections, committed events and changes to position, pack, objects and notes. Label optional prints as observations from the starting snapshot. Give Nooa the relevant evidence even when the cell prints nothing.
4. **Close the loop.** If an inspection leaves a requested action pending, allow one correction before any write. After a commit, feed back the public plan and actual result for a prose-only answer. Never let that answer repeat a mutation. Keep a verified receipt available if the last model call fails.

### Example of how turn 9 could sound

This illustration uses the recorded route. The original actor never took those steps.

**Nooa’s plan**  
“The gate is at (5,3). I’ll take the clear path around the rocks and stop one square west of it.”

```ts
const gate = entity("pass");
goTo(gate.x - 1, gate.y);
```

**If the server confirms arrival**  
“We’re at (4,3), just west of the gate. You still have the brass key and the wick.”

**If only the recorded route check ran**  
“We’re still at (3,1). I found a clear path east, south, then south again.”

For a rerun, compare mission completion and answer accuracy separately. Count promises left unfulfilled, incorrect position or inventory claims, and successful corrections. One run per mode illustrates concrete failures. It cannot establish that thinking alone caused the score difference.
