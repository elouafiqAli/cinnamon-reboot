# Small v3 on Tinker Serving, interrupted

[Partial replay](replay.html) · [Compare Inkling versions](../inkling-compare.html) · [Corrected run](../inkling-v4/README.md)

Tinker returned HTTP 422 on the first request for turn 15. The log records the status without a provider response body, so the specific cause is unknown. **Six of 14 completed turns passed**. Four of eleven action goals and two of three inquiry goals succeeded. Turns 15 through 20 have no verdicts. The recorded 44.61 seconds include the interrupted request. The [32 calls](calls.csv) cover only the completed turns.

This experiment transferred Cascade’s split planner and reporter to Small. It also checked route evidence, distinguished goal text from physical facts and tracked drops at saved camp. Twelve responses contained provider control markers. On turn 3 the advisor promised a step without executing one. On turn 4 it checked `tile.kind`, which the runtime does not provide. The actor skipped creation and could not collect fuel.

V4 began at camp in a fresh session. It added a complete Markdown TypeScript example, specified `tile().occupant`, rejected control markers before evaluation and focused the reporter on the current request. The v4 runner can record one isolated HTTP 422 as a failed turn and continue. No such error occurred in v4.

[Metadata](small-v3/metadata.json) · [Transcript](small-v3/transcript.md) · [Prompts](small-v3/prompts.json) · [All events including turn 15](small-v3/execution.jsonl) · [Review](small-v3/review.json) · [Tasks](tasks.csv)
