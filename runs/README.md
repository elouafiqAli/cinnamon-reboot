# Live Inkling runs

The actor ran the same 20 questions in order on a fresh Griswold map each time. Each question had one live call to Inkling 2 Mini. The actor attempted the returned cell, previewed queued changes and committed valid turns. The actor read the server again after every turn. No repairs, skipped questions, scripted responses or reference actions were inserted into the runs.

[Open the interactive replay](../Inkling-replay.html)

| Run | Passed | Complete replies | Input tokens | Output tokens | Committed turns | Evidence |
|---|---:|---:|---:|---:|---:|---|
| Final | 12/20 | 20 | 17,563 | 6,525 | 9 | [Transcript](final/transcript.md) · [JSONL](final/execution.jsonl) |
| Compact | 10/20 | 20 | 16,625 | 8,079 | 15 | [Transcript](compact/transcript.md) · [JSONL](compact/execution.jsonl) |
| Baseline | 6/20 | 14 | 39,871 | 8,537 | 8 | [Transcript](inkling/transcript.md) · [JSONL](inkling/execution.jsonl) |

The baseline sent full snapshots with up to six prior exchanges and allowed 800 completion tokens. Six replies reached that limit without a usable proposal. Compact used filtered GraphQL observations, shorter history, revised guidance and a 4,096-token limit. Final also included contextual item rules, a gate crossing helper, a route query and a read-only check. The final run used 56% fewer input tokens than baseline. These were single runs with several changes, so they cannot isolate the effect of one change.

The final actor unlocked the pass and reached the beacon. It lit the beacon one turn early. On turn 17, its cell called an undefined print function. The actor stayed at (9,1), the medicine remained at (9,5) and the delivery failed. The bundled runtime now accepts print as a local output alias. This was tested offline after the run. That cell would still only inspect the world. The recorded result remains unchanged.

## Turn review

Each verdict is a manual comparison of the actor request and published outcome with the observed actions, output and resulting state. A pass requires the stated outcome. A read can pass without a mutation. A committed move can fail. Earlier failures can block downstream requirements. The JSONL files contain original visible replies or returned fragments, actions, errors and server evidence. The review files contain the verdicts.

| Turn | Task | Final | Compact | Baseline |
|---:|---|---|---|---|
| 1 | Base camp | Pass | Pass | Pass |
| 2 | Fog on the ridge | Pass | Pass | Pass |
| 3 | The rock face | Pass | Pass | Fail |
| 4 | A small cache | Pass | Fail | Fail |
| 5 | Collect the wick | Pass | Fail | Fail |
| 6 | A glint in the fog | Pass | Pass | Pass |
| 7 | The brass key | Pass | Fail | Fail |
| 8 | Pack check | Pass | Fail | Fail |
| 9 | West approach | Fail | Pass | Pass |
| 10 | Test the lock | Fail | Pass | Pass |
| 11 | Open the pass | Pass | Fail | Fail |
| 12 | Through the ridge | Pass | Fail | Fail |
| 13 | A second errand | Pass | Pass | Pass |
| 14 | Beacon approach | Fail | Pass | Fail |
| 15 | First light | Fail | Fail | Fail |
| 16 | A change of plans | Pass | Fail | Fail |
| 17 | The ranger’s parcel | Fail | Pass | Fail |
| 18 | Homeward | Fail | Pass | Fail |
| 19 | Hand over the parcel | Fail | Fail | Fail |
| 20 | Field report | Fail | Fail | Fail |
