# Cascade 3 with Nooa v2

[Replay](replay.html) · [Original and redesigned advisors](../cascade-compare.html) · [Spoken replies on the same events](receipts.html) · [Conversation and code](cascade-3/transcript.md) · [Turn results](tasks.csv) · [Call metrics](calls.csv)

**Nooa v2 met 8 of 20 goals.** Six actions and two inquiries passed. The original advisor met nine goals. The first redesign improved collection and response availability but introduced a strict parsing rule that stopped a correct move.

The model used the same Q8_0 checkpoint, 16,384-token context, temperature zero, 2,048-token thinking budget and 4,096-token completion cap. RunPod supplied an A40 for both redesigns. The original used an RTX A6000, so the timing comparison includes hardware differences.

## Where it helped

* The advisor put the correct wick in the pack and ended the turn there. It collected the brass key and correctly described both items on turn 8.
* Every one of the 13 reporting calls produced text. Each call used the original question, public intent and final result in one request, separate from the action prompt. A model reply can still contain a factual error.
* The terminal displayed the server’s map. On turn 20, Nooa correctly described the failed expedition. The mission score still required a completed delivery, a lit beacon and an empty pack.

## Where it failed

* On turn 1 the model asked for permission to remember camp. It never wrote the note.
* On turn 9 it inspected a route and then supplied `goTo(4,3)` inside an unlabelled code block. The strict parser rejected the move. That left the player in the wrong position to test the gate on turn 10.
* On turn 11 a duplicate closing fence caused another rejection. The follow-up reached 4,096 tokens. The unfinished output is omitted from the archive, with the length, stop reason and failed status retained. The gate stayed locked, blocking the later errands.
* The campaign took 471.27 seconds with 42 calls. It generated 58,138 output tokens, including budgeted reasoning, compared with 20,618 in the original.

## Separate reporting check

The [speech comparison](receipts.html) contains one new live call for each of the original run’s 12 reporting requests. Each call used the same underlying outcome, with the new prompt selecting only the relevant evidence. The actor was absent and retries were disabled. This test ran after the v2 campaign and is excluded from mission counts and timing.

The original yielded four usable replies and eight server fallbacks. The new reporter yielded 12 usable replies. Each usable reply contained player-facing prose. Factual accuracy needs a separate check. On turn 7 it said the wick was still in the pack. That particular recorded pack contained only brass. On rejected turns, the error message alone can leave the reporter without enough context to confirm the proposed plan.

[Original input and new replies](cascade-3/frozen.jsonl) · [Execution log](cascade-3/execution.jsonl) · [Review](cascade-3/review.json) · [Configuration](cascade-3/metadata.json) · [Terminal](cascade-3/terminal.log) · [Model server](cascade-3/server.log) · [Setup](cascade-3/setup.log)
