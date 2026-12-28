# NVIDIA Nemotron Labs Cascade 3 in Griswold

[Replay Cascade 3](replay.html) · [Compare nine runs](../compare.html) · [Conversation and code](cascade-3/transcript.md) · [Per-turn results](tasks.csv) · [Individual requests](calls.csv) · [Campaign metrics](campaigns.csv)

**Cascade 3 met 9 of 20 goals in 157.45 seconds.** It opened the gate, crossed the ridge and reached the beacon. The wick never entered the pack, the beacon stayed dark, and the medicine stayed at (9,5). The final world was foggy with the player at (9,1).

| Run | Actions | Inquiries | Mission score | Model calls | Time |
| --- | ---: | ---: | ---: | ---: | ---: |
| Inkling 2 Mini, minimal reasoning | 14/15 | 4/5 | 18/20 | 45 | 43.61 s |
| Inkling 2 Small, minimal reasoning | 9/15 | 2/5 | 11/20 | 40 | 46.74 s |
| Cascade 3 Q8_0, thinking on | 7/15 | 2/5 | 9/20 | 36 | 157.45 s |

### What went wrong

* **Turn 5** changed the rest of the expedition. The player asked to pick up the wick. Cascade proposed the correct walk and pickup, then added a trip to the beacon and tried to light it before the gate was open. It repeated that plan after receiving the error. Each preview failed as a unit, so the wick stayed on the ground. Picking up brass, colliding with the gate and unlocking it all worked locally. Each still missed a requirement to carry the wick.
* **Turn 16** accurately reported that the beacon was dark. To check the route back to camp, Cascade called `checkRoute(9,1)`, its current position. The saved home was (1,3).
* **Turns 17–19** contained multiple fenced blocks including invented JSON results. The one-cell parser rejected them before execution. The first proposed TypeScript block on turn 17 had the right walk and pickup. The rejected responses remain visible under **Inspect trace** in the replay.
* **Turn 20** described the missing delivery, unlit beacon and empty pack correctly. Its map had labeled rows, inconsistent widths and missing walls. Nooa treated it as code and the retry used a TypeScript fence. Both failed. The parser fix for rectangular maps from the [Inkling runs](../inkling-revised/diagnosis.md) did not cover this format.
* **Eight of twelve final-answer calls** returned only one token and no usable message. On turns 2, 3, 4, 5, 7, 10, 11 and 20 the replay shows **Server receipt** in place of generated speech. It preserves the recorded error and never repeats a committed action. We have no evidence isolating the cause of these empty answers.

### What the comparison measures

Each setting started the same [20 linked requests](../../MISSIONS.md) in a new world. All twenty Cascade turns matched the server after execution or rejection. The [review](cascade-3/review.json) preserves all action checks and uses the same inquiry criteria as the earlier campaigns. The home marker and coordinates passed on turn 1, despite an inaccurate description of (1,3) as a corner. Goal completion does not measure every detail of spoken accuracy.

The runs use different providers, hardware, model representations and thinking settings. The map parser was repaired after Inkling. The results measure these particular configurations and the Nooa integration. They provide one observation per configuration. Times include agent startup and campaign execution, excluding model setup. Earlier scores are unchanged.

### Reproduction and GPU records

The GPU ran [NVIDIA’s 30B-A3B model](https://huggingface.co/nvidia/Nemotron-Labs-Cascade-3-30B-A3B) using [bartowski’s Q8_0 conversion](https://huggingface.co/bartowski/Nemotron-Labs-Cascade-3-30B-A3B-GGUF/tree/c7f1d2f6a84bee199e8f31f2d7ae92b308beb1f5) and llama.cpp b13749. The [settings](cascade-3/metadata.json) record the weight digest, 16,384-token context, temperature zero, 4,096-token output limit and 2,048-token thinking budget. This uses the campaign’s decoding settings. NVIDIA documents temperature 1.0 and top-p 0.95 for its own agent benchmarks.

A dedicated 48 GB RTX A6000 loaded all 53 layers. The first readiness check stopped because the default log level lacked offload details. After a port rebind retry, verbose startup confirmed full GPU loading. Only the successful launch ran the campaign. The pod shut down after the logs were copied and checked. The archive omits credentials, private reasoning, binaries and the weight file.

[Raw campaign](cascade-3/execution.jsonl) · [Terminal](cascade-3/terminal.log) · [Code generation](cascade-3/codegen.jsonl) · [Setup](cascade-3/setup.log) · [First readiness check](cascade-3/preflight.log) · [Model server](cascade-3/server.log) · [RunPod events](cascade-3/system.json) · [Stopped pod](cascade-3/status.json)

Run `npm run report:all` from the project root to rebuild the offline replays. For a fresh metered experiment, use the [GPU instructions](../../gpu/README.md). The historical review is bound to its original recording.
