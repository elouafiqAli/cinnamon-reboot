# Cascade 3 and Nooa in Griswold

[Replay the three versions](../cascade-compare.html) · [Latest replay](replay.html) · [Compare all eleven configurations](../compare.html) · [Results CSV](../comparison.csv) · [Spoken replies on identical outcomes](../cascade-v2/receipts.html)

**Nooa v3 completed all 15 actions and answered three of five inquiries correctly.** The player opened the pass, spent the wick to light the beacon, delivered medicine to camp and cleared the fog. The two missed inquiries concerned the route home and the final delivery report. Both remain failed in the replay.

| Nooa version | Actions | Inquiries | Total | Usable reporting calls | Calls | Time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](../cascade-revised/README.md) | 7/15 | 2/5 | 9/20 | 4/12 | 36 | 157.45 s |
| [First redesign, v2](../cascade-v2/README.md) | 6/15 | 2/5 | 8/20 | 13/13 | 42 | 471.27 s |
| [Corrected redesign, v3](cascade-3/transcript.md) | 15/15 | 3/5 | 18/20 | 16/16 | 39 | 276.05 s |

A reporting call turns a receipt into spoken words. Direct answers to inquiries can bypass this step. The original used a server receipt in place of speech eight times. Both redesigns produced spoken text on every reporting call. Response availability and factual accuracy are separate measures.

## What changed

**Planning and speaking use separate prompts.** The [planner](../../advisor/cascade.py) gets the field guide, relevant objects, compact history, saved notes, previous public plan and runtime feedback. It sees inventory in the same object format that TypeScript uses. Only the current player request authorizes actions. The reporting prompt receives the player’s question and the outcome in a single message. It cannot issue commands. A malformed response can trigger one correction before execution or one speech retry after execution.

**The actor checks the scope before committing.** [Request checks](../../src/cascade.ts) can reject unsolicited actions, incorrect fuel identifiers and route checks to the wrong saved destination. They use wording and live state. They never receive a task number, the scripted cell or an expected answer. An inspection does not change the world. The terminal renders maps from the confirmed server snapshot.

**The final correction was tested in a separate expedition.** After v2 missed the camp marker and rejected a valid unlabelled walk, v3 checked that requested location notes actually contained the current coordinates. It accepted an unlabelled block only if every line was a direct game command with literal arguments. It also accepted an extra closing delimiter after a single completed block. Multiple programs and maps remain outside that exception. The [tests](../../test/test_cascade.py) replay both formatting failures. These changes were tested as a group, so this run cannot isolate the score contribution of each one.

## Turns worth inspecting

- **Turn 5** shows the actor collecting the wick and stopping at the cache. The original also tried to travel through a closed gate to light the beacon. That extra trip invalidated its pickup.
- **Turn 7** collected the key and retained the wick. The reply incorrectly described the beacon as burning. The server still showed it unlit. The existing rubric checks the pickup on this turn, so the action passed.
- **Turn 15** initially proposed only lighting the beacon. On receiving pre-commit feedback, Cascade added the next objective and lit the beacon in a single transaction. The wick was spent exactly once.
- **Turn 16** named the correct camp and described the lit beacon, then promised to check the way back. The runtime recorded no route check. The pass and route went unconfirmed.
- **Turn 18** first produced a spoken plan. After feedback it returned executable code and walked the 14 steps to camp carrying the medicine.
- **Turns 19–20** show why the final report failed. Medicine was dropped at (1,3), the player stepped west to (0,3), the pack emptied and the fog cleared. The objective still said “collect the medicine.” The final answer described the parcel as undelivered even though the server showed it at the saved camp. The goal text and actual world had diverged.

## Method and limits

Each campaign ran once from the same fresh world using the same [20 linked inquiries and actions](../../MISSIONS.md). Each turn faced the state left by earlier turns. The historical scores and original evidence are unchanged. The comparison is specific to this expedition, which also informed the redesign. The result does not establish performance on unseen tasks.

All three used NVIDIA Nemotron Labs Cascade 3 30B-A3B with the same Q8_0 weight digest, llama.cpp b13749, temperature zero, 16,384-token context, 4,096-token output limit and thinking enabled with a 2,048-token budget. The original ran on an RTX A6000. The new runs used one dedicated A40. All 53 layers were GPU-resident. The times cover the live expedition, excluding setup, the separate twelve-call speech test and archival work. Hardware and generated token counts differ.

The [reporting check](../cascade-v2/receipts.html) made one live call on each of twelve original outcomes. It ran independently of both new expeditions. The same reporter is used by v2 and v3. All twelve produced speech, up from four originally. On the old turn 7 the reporter incorrectly claimed the player still carried a wick. The original pack contained only brass. The test recorded the error alongside the other replies.

[Reproduce on an existing GPU](../../gpu/README.md) · [Configuration](cascade-3/metadata.json) · [Review](cascade-3/review.json) · [Terminal](cascade-3/terminal.log) · [Raw events](cascade-3/execution.jsonl) · [Model server](cascade-3/server.log) · [Tasks](tasks.csv) · [Calls](calls.csv) · [RunPod status](status.json) · [Shutdown events](system.json)
