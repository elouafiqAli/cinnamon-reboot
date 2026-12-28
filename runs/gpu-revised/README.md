# Nooa in Griswold · revised GPU runs

[Open the replay](replay.html) · [Campaigns](campaigns.csv) · [Tasks](tasks.csv) · [Model calls](calls.csv) · [JSON summary](summary.json) · [Pod logs and shutdown](operations/README.md)

**Dory 2 at four loops with thinking on met 18 of 20 goals.** It completed all 15 action goals, including lighting the beacon and delivering the medicine. Both misses were questions. On task 16 it checked the route to the medicine instead of camp. On task 20 it printed a map of empty tiles and said the delivered parcel still needed collection.

Six runs completed the same [20 requests](../../MISSIONS.md). Across 120 turns, Nooa met 65 goals and missed 55. The separate **Dory 2 two-loop, thinking-on attempt was stopped during CUDA compilation on an A40**. It produced no turns and has no score. Two loops with thinking off and both one-loop settings were excluded from this campaign. The [earlier GPU archive](../runpod/README.md) uses a different advisor protocol.

## Recorded results

Each run name opens its transcript. In the replay, switch runs to compare a task, then select **Inspect trace** for the briefing, public plan, TypeScript, runtime feedback and GraphQL records.

| Run | Goals met | Actions | Inquiries | Model calls | Campaign time |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Dory 2 · 4 loops · on](dory-4L-on/transcript.md) | 18/20 | 15/15 | 3/5 | 40 | 1,696.34 s |
| [Dory 2 · 4 loops · off](dory-4L-off/transcript.md) | 10/20 | 8/15 | 2/5 | 48 | 72.96 s |
| [Dory 2 · 3 loops · on](dory-3L-on/transcript.md) | 8/20 | 7/15 | 1/5 | 39 | 1,422.16 s |
| [Dory 2 · 3 loops · off](dory-3L-off/transcript.md) | 5/20 | 3/15 | 2/5 | 50 | 71.45 s |
| [Neutrino-2 · on](neutrino-2-on/transcript.md) | 13/20 | 9/15 | 4/5 | 39 | 149.85 s |
| [Neutrino-2 · off](neutrino-2-off/transcript.md) | 11/20 | 9/15 | 2/5 | 45 | 40.63 s |

Each run began at camp. Changes and missed steps carried into later tasks. For example, a missing wick could cost credit for pickup, the inventory check and lighting the beacon. The 261 model calls comprised 120 initial responses, 51 follow-ups after an inspection or rejected preview, and 90 final reporting calls. The actor committed 71 turns. One reporting call failed on Dory 2 at three loops with thinking off, so the actor displayed the server receipt.

## How to read the grades

The score measures mission goals. Some passing turns still contained inaccurate statements.

* The [action checks](../../src/outcome.ts) use the events and resulting world. The only manual change to an action verdict was [Neutrino-2 with thinking on, task 10](neutrino-2-on/review.json). It walked the three steps missed on task 9, then hit the locked gate while keeping both items. The review credited the requested collision. Requiring exactly one event would give this run 12/20. Task 9 stayed failed.
* The review checked tasks 1, 6, 8, 16 and 20 against the conversation, saved notes, printed output and required state. On task 1 both Dory runs with thinking off saved the correct camp at (1,3) without moving, yet called it the top of the ridge. The published grades credit the marker. Requiring an accurate spoken location too would give 9/20 at four loops and 4/20 at three.
* On task 14 Neutrino-2 with thinking on reached the beacon but claimed medicine was waiting at (9,5) after its creation had failed. Dory at four loops with thinking on delivered the medicine on task 19, yet its objective still read “collect the medicine.” No run passed the final field report.

## Hardware and timing

Dory used a dedicated NVIDIA A100 SXM4 80 GB with BF16 weights, a per-loop KV cache and a 32,768-token context. Neutrino-2 used an NVIDIA A40 with an 8,192-token context. Each model served one request at a time at temperature zero. The per-call output limit was 4,096 tokens, including a requested thinking budget of 2,048 when enabled and zero when disabled. Output counts include reasoning tokens when reported. Private reasoning text is excluded.

Campaign time includes code generation, worker startup, inference and execution after the model server became ready. It excludes GPU provisioning, downloads, compilation and model loading. These are single runs on different devices and serving stacks with different tokenizers. The timings describe these runs and cannot isolate model speed or predict the GPU bill.

Each run folder contains `execution.jsonl`, `terminal.log`, `metadata.json`, `review.json` and `transcript.md`. From the project root, run `npm run report:revised` to rebuild the replay, transcripts, summary and CSV files offline from the saved records and verdicts. See the [GPU guide](../../gpu/README.md) for the configuration.
