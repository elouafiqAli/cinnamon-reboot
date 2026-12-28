# Why Small scored 11/20

[Compare both Inkling runs](replay.html) · [Small’s transcript](small/transcript.md) · [Small’s review](small/review.json) · [Reproduction test](../../test/inkling-diagnostic.test.ts)

**One item name accounts for five of the nine failed checks.** There were also problems with the interface and grading. The results come from one connected expedition per model. They do not establish which model is generally better.

## What the model saw

Small and Mini used the same adapter, field guide, two-turn history, temperature zero, minimal reasoning and a 4,096-token output cap. The service returned the requested model IDs. Small’s 40 calls all produced visible answers. No call exhausted its output allowance. Nothing here isolates an effect of model size, reasoning effort or token limits.

The player asked for “a supply cache” two squares north. Small had already received the following rule.

> Fuel is ITEM with exact ID wick. A supply cache is the item itself. No container or aliases.

Small issued `create("cache", "ITEM", 1, 1)`. That made a perfectly legal item at the right coordinates. The [server](../../src/world.ts) allows arbitrary item names and only consumes an item named `wick` for the beacon. Nooa had a retry for a failed preview but did not check whether this valid creation would meet the request. On turn 5, Small picked up `cache` and explicitly said it could not confirm it was a wick. Three turns later it called the cache a wick anyway.

## Trace of all nine misses

| Turn | What actually happened | Why the mission missed |
| --- | --- | --- |
| 4 | Created an item at (1,1) | Wrong ID despite the rule |
| 5 | Reached the cache and collected the item | The player had asked for usable fuel |
| 7 | Picked up brass and kept the other item | The pack still lacked a wick |
| 8 | Counted both items correctly | Falsely identified `cache` as wick |
| 10 | Bumped the gate and kept both items | The check specifically required brass and wick |
| 11 | Opened the gate and spent the key | The check required a wick left over |
| 15 | Reported missing fuel accurately | No wick existed. The code also misread the inventory |
| 16 | Reported the dark beacon and a 14-step route home | The mission required a lit beacon even though the player asked for a status check |
| 20 | Correctly described the delivery, dark beacon and remaining cache | Nooa misread the map as code. The light and empty-pack goals were also unmet |

## Controlled replay

Run `node --test test/inkling-diagnostic.test.ts` from the project root. The first test starts immediately before turn 4 and reproduces every recorded commit through turn 14, including the resulting events and world states. It then changes only the literal ID in the create and pickup calls on turns 4 and 5. The original code on the subsequent turns remains fixed. All five action failures through turn 14 disappear. The test makes no new model calls and assigns no hypothetical score to the conversation.

The second test isolates turn 15. The [briefing](../../src/context.ts) compresses inventory to pairs like `["wick","ITEM"]`. The [runtime](../../src/world.ts) gives code objects like `{id:"wick",kind:"ITEM"}`. Small first tried to find an item on the map after pickup. Its next attempt used `e[0]` and `e[1]` on an object. Even with the item ID repaired, that check would fail. Using both the correct item ID and `e.id` / `e.kind` lights the beacon. The score also requires changing the objective, which the player never explicitly requested on this turn. The standing instructions mention this requirement alongside a direction to avoid extra actions. Mini lit the beacon and also missed the objective update.

Both models returned correct maps inside unlabeled Markdown fences. The original parser attempted to execute them. The current map parser has an offline regression test for both captured answers. The original scores remain unchanged.

## How to make the next experiment more informative

* Use a single representation for inventory, or explicitly show the TypeScript object shape alongside the compressed view.
* Have the server tell the advisor whether a proposed item can fuel the beacon before committing a fuel request. Give the same correction opportunity to every model.
* Report mission success, immediate action success, reply accuracy and interface errors separately. Score status questions against the actual world. If updating a goal matters to the player, ask for it explicitly.
* Run several fresh expeditions and also evaluate each question from a common saved starting state. Hold the prompt, parser, decoding settings and grading rules fixed within each comparison.

The archived comparison keeps the historical rubric. No proposed corrections were applied to recorded model decisions.
