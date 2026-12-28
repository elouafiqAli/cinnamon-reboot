# Neutrino-2 in Griswold

[Before and after](replay.html) · [Transcript](transcript.md) · [Conversation and GraphQL log](execution.jsonl) · [Earlier trial](../revisit-trial/replay.html) · [GPU results](../runpod/README.md)

The first system asked for a JSON proposal. Nooa often described an intention, printed a value from the initial world and ended the turn. Across the original 40 Neutrino turns, 26 used print and none received same-turn feedback. Eight of 30 action requests ended at a read. The [independent review](../runpod/Neutrino-review.md) examines the logs.

The revised workflow gives Nooa the server’s field guide, local facts, notes and recent exchanges before the player’s question. The actor executes one proposed TypeScript block in a sandbox. It can return an inspection or rejected preview for one further decision. It then gives Nooa the original public plan, code, observations and the server’s receipt for a spoken reply. Only the actor can commit a turn.

## What happened

| Task | Original action | Revised action | What the player heard after execution |
| --- | --- | --- | --- |
| 9 · West approach | Failed. A route check left the actor at (3,1). | Passed. A tile inspection led to a three-step walk. | Nooa confirmed (4,3), the closed gate and the unlit beacon. |
| 12 · Crossing | Passed. The printed position was still (4,3). | Passed. Two eastward steps reached (6,3). | Nooa gave the correct destination and inventory without printing. |
| 13 · Medicine and rock | Failed. Looking up the uncreated medicine threw an error. | Passed. Nooa inspected two tiles and created both objects. | Nooa reported the two confirmed placements. |
| 7 · Brass key | Failed. The actor tried to collect the key from another tile. | Failed. Nooa walked to the key but left it on the ground. | It reported the right location and promised a pickup after the turn had ended. |

Three goals were met in the revised run, compared with one in the four original turns. The committed actions and the claims in the dialogue were checked separately. The revised run used ten model calls and four commits. No response was substituted for a model reply.

## How to interpret the replay

These examples were selected to investigate particular failures, including a successful action with a stale print. Each starts from a separate world, reconstructed from earlier committed mutations and checked against the historical GraphQL snapshot. Switching runs keeps the same task selected. The original replies used an RTX A5000, with thinking on for 9, 12 and 13 and off for 7. The revised run used Fermion Research Neutrino-2 on four local CPU threads, thinking off, an 8,192-token context and a 4,096-token output cap. Configuration, model settings and prompting changed together. This sample cannot establish a 20-task success rate or isolate the effect of thinking.

The [early trial](../revisit-trial/README.md) preserves the first failed gate approach with the new feedback loop. We shortened repeated observations and clarified the difference between checking and walking a route before running these four cases.

## Separate retest of task 7

[Open the retest](../revisit-pickup/replay.html) · [Transcript](../revisit-pickup/transcript.md) · [Raw log](../revisit-pickup/execution.jsonl)

The actor now checks an explicit pickup request before accepting a walk that ends on a collectible. It reports what the preview would leave on the ground and lets Nooa correct its own cell. The check uses the request and the server preview. It does not look at task numbers or reference answers.

With the same pre-turn world and notes, Neutrino again proposed two eastward steps. The actor rejected the preview before a single step ran. Nooa responded, “I'll walk to the key and pick it up in one go.”

```ts
goTo(3,1);
pickup("brass");
```

Griswold committed the walk and pickup together, moving from revision 4 to 5. Nooa confirmed, “The brass key is in our pack now, and the wick stayed with us.” The final state showed both items at (3,1). This was one targeted test after changing the implementation. The original four-case score remains 3/4. The check handles explicit pickup wording and movement-only plans. Other compound requests can still be incomplete.
