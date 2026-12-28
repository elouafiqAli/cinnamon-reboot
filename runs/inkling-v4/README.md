# Inkling 2 Small on Tinker Serving

[Compare agents](../compare.html) · [Inkling only](../inkling-compare.html) · [Full replay](replay.html) · [Transcript](small-v4/transcript.md) · [Recorded prompts](small-v4/prompts.json) · [Campaign CSV](../comparison.csv)

**Small with Nooa v4 reached all 20 mission goals.** The actor lit the beacon, delivered medicine at the camp saved in turn 1, stepped west and emptied its pack. The final field report matched the server map. The original Small run reached 11 goals. Both used the same model ID and generation settings.

| Agent | Goals | Actions | Inquiries | Calls | Input tokens | Output tokens | Elapsed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Mini with original Nooa](../inkling-revised/mini/transcript.md) | 18/20 | 14/15 | 4/5 | 45 | 75,862 | 5,709 | 43.61 s |
| [Small with original Nooa](../inkling-revised/small/transcript.md) | 11/20 | 9/15 | 2/5 | 40 | 65,654 | 5,237 | 46.74 s |
| [Small v3, interrupted](../inkling-v3/README.md) | 6/14 | 4/11 | 2/3 | 32 | 31,700 | 5,044 | 44.61 s |
| [Small v4](small-v4/review.json) | **20/20** | **15/15** | **5/5** | 41 | 40,222 | 6,539 | 53.33 s |

The v3 time includes the unsuccessful HTTP request on turn 15. Its metrics cover only completed turns. Compared with the original Small run, v4 used 38.7% fewer input tokens and took 6.59 seconds longer. Both stages used the same hosted model. Provider latency can vary.

## What the agent sees

1. **Read.** The actor asks GraphQL for the field guide, actor, inventory, objective and up to ten nearby or relevant objects. Nooa sees the guide first, saved notes and two recent results, then the player’s request. The actor retains a full snapshot for local execution and verification.
2. **Plan.** The [Small planner](../../advisor/inkling.py) can answer a question directly or give a short explanation followed by a TypeScript block. The worked example demonstrates the output format using an unrelated walk. The prompt describes the actual inventory objects and the nullable occupant of a tile.
3. **Preview.** The [actor](../../src/actor.ts) evaluates the cell in QuickJS. It validates requested scope and checks the proposed changes through GraphQL. A read-only inspection or a rejected proposal can return the previous public plan, code and execution evidence for one more decision. A speech-only reply cannot stand in for an explicitly requested route measurement when camp is known.
4. **Commit and speak.** One accepted batch can change the world. A separate reporter sees the outcome in a short request without action tools. A malformed report can be retried once. The actor preserves a receipt fallback. [Drop records](../../src/inkling.ts) match a confirmed drop with the current parcel position and the saved camp. A map comes from the server.

The [41 requests](calls.csv) break down into 20 plans, five follow-ups and 16 reporting calls. Four follow-ups used inspections. The fifth corrected a rejected preview. All 16 reporting calls produced spoken replies, with no receipt fallback. All 41 provider responses returned the requested Small ID and a stop finish reason.

## Where the result changed

- **Turn 4.** The [original](../inkling-revised/diagnosis.md) created an item named cache, which could never fuel the beacon. V3 tested a nonexistent tile property and skipped creation. V4 created the exact fuel item at (1,1). That change carried through the later inventory and lighting checks.
- **Turns 12 and 15.** The actor crossed correctly, although the reply described revision r9 as a location. On turn 15 the first preview omitted the objective update. The model corrected the proposal, and the server lit the beacon exactly once. The goal text became “Complete” before the medicine errand. The existing check requires a changed objective and does not judge its quality.
- **Turn 16.** A real route query yielded 14 steps to camp. The answer reported the open pass and active beacon without moving.
- **Turns 19 and 20.** The delivery reply unnecessarily qualified the goal text. The final report correctly identified the medicine at camp (1,3), a lit beacon and an empty pack. The actor stood at (0,3) in clear weather.

## What the comparison establishes

Each version ran once from a fresh world. The 20 tasks are linked, so a single error can affect many later grades. The redesign used earlier failures on this same campaign. Several changes were made together. This is evidence for this agent and benchmark, with no independent estimate of generalization or reliability.

The [original action rubric](../../src/outcome.ts) grades the 15 world actions. Five inquiries were reviewed against the requested outcomes, logs, notes and resulting state. Grading credits the pass gate identification on turn 6, where Nooa correctly located the key and gate and described their relationship as likely. Imperfect phrasing can coexist with a passing mission grade. The live advisor receives no scripted solutions or grading criteria.

## Read or reproduce

The [metadata](small-v4/metadata.json) records temperature zero, minimal reasoning, a 262,144-token context and a 4,096-token output limit. The provider ID was `thinkingmachines/Inkling-2-Small:peft:262144:serving`. No RunPod GPU was needed. The [terminal](small-v4/terminal.log), [event log](small-v4/execution.jsonl), [task results](tasks.csv) and [review](small-v4/review.json) preserve the evidence.

Use `npm run report:all` to rebuild the comparisons offline. Use `npm run report:prompts` to recheck the message arrays with a mock HTTP transport and the pinned NOOA library. It refuses to overwrite a mismatched archive. The two Small redesigns captured the actual public role and content strings sent to Tinker. The original eleven runs retained observations and feedback. Their 463 calls were reconstructed offline from those inputs and the matching prompt templates. No archived completions were regenerated.

For a fresh metered run, configure the Thinking Machines credential as described in the [setup guide](../../README.md) and use `npm run bench:small`. The command prints a new run folder and an export command. Export once for provisional action checks, review the inquiries in the transcript, then add a review file and export again. Keep the originals separate.
