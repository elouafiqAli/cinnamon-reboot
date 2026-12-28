# Inkling 2 Mini and Small in Griswold

[Compare the two hosted runs](replay.html) · [All models](../compare.html) · [Campaigns](campaigns.csv) · [Tasks](tasks.csv) · [Calls](calls.csv) · [Summary](summary.json)

**Mini met 18 goals and Small met 11.** Both delivered the medicine to camp. Only Mini lit the beacon. Small created an item named `cache`, which could not fuel the beacon, and carried that item to the end.

| Run | Action goals | Inquiries | Total | Model calls | Committed turns | Input tokens | Output tokens | Elapsed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Inkling 2 Mini](mini/transcript.md) | 14/15 | 4/5 | 18/20 | 45 | 15 | 75,862 | 5,709 | 43.61 s |
| [Inkling 2 Small](small/transcript.md) | 9/15 | 2/5 | 11/20 | 40 | 14 | 65,654 | 5,237 | 46.74 s |

[Diagnosing Small’s nine misses](diagnosis.md) includes two offline experiments with the recorded code.

## Where the results diverged

* **Task 4** asked for a supply cache containing a wick. In this world the item itself must have ID `wick`. Mini created the correct item. Small created `cache`. The mistake also affected later goals requiring the wick, including the two-item inventory and keeping the wick after opening the gate.
* **Task 15** required both lighting the beacon and updating the objective. Mini lit it and spent the wick, but left the objective unchanged. Small correctly identified the missing fuel but could not light the beacon.
* **Task 20** exposed an error in Nooa. Both models supplied accurate maps inside unlabeled Markdown fences. The recorded parser treated each map as TypeScript and rejected it. Both runs were graded as failed on that turn. The later spoken answers accurately described the worlds. Small also missed the light and empty-pack requirements. The updated parser recognizes a rectangular map with a single actor as display text. The offline regression test feeds both recorded replies through the parser and compares every row to the corresponding server snapshot. The scores and original errors are retained. No post-fix live result is claimed.

## Method

Thinking Machines served `thinkingmachines/Inkling-2-Mini:peft:262144:serving` and `thinkingmachines/Inkling-2-Small:peft:262144:serving`. The adapter checked the returned model name on every call. Both used temperature zero, minimal reasoning effort, a 4,096-token completion cap and identical advisor instructions. Each started in a new world and received the same [20 linked requests](../../MISSIONS.md) in order. A turn could use an inspection or correction and a separate final reply. The run logs contain the public responses, cells, execution feedback and GraphQL receipts. Credentials and private reasoning are omitted.

The five inquiries were reviewed against the published goals and recorded state. The other fifteen checks used committed events and state changes. A correct description of a missed goal can still fail that task. These are single campaign observations. Errors carry forward and latency includes code generation, startup, remote inference and local execution. The two short availability probes preceded the campaigns and are excluded from the results.

[Mini execution log](mini/execution.jsonl) · [Small execution log](small/execution.jsonl) · [Mini review](mini/review.json) · [Small review](small/review.json)

Run `npm run report:all` from the project root to rebuild the revised recordings offline. The command `npm run bench:inkling` starts a new metered experiment in a fresh timestamped folder. Its console output gives the command to export that recording.
