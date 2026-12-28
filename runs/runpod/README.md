# RunPod field test

[Open the replay](replay.html) · [Campaign metrics](campaigns.csv) · [Per-turn results](tasks.csv) · [Neutrino review](Neutrino-review.md)

The first Nooa implementation ran on a single NVIDIA RTX A5000. These recordings predate the change to natural plans, automatic runtime feedback and post-execution speech. The one-loop pilot is in [a separate folder](../pilot/README.md). Dory was stopped on request during turn 17 of the two-loop thinking run. Its last verified turn was 16. The table excludes the interrupted turn and all unstarted turns.

| Recorded run | Goals met | Time | Transcript |
| --- | ---: | ---: | --- |
| Neutrino-2 · off | 7/20 | 31.48 s | [View](neutrino-2-off/transcript.md) |
| Neutrino-2 · on | 10/20 | 76.30 s | [View](neutrino-2-on/transcript.md) |
| Dory 2 · one loop · off | 1/20 | 21.07 s | [View](dory-1L-off/transcript.md) |
| Dory 2 · one loop · on | 3/20 | 651.18 s | [View](dory-1L-on/transcript.md) |
| Dory 2 · two loops · off | 3/20 | 41.50 s | [View](dory-2L-off/transcript.md) |
| Dory 2 · two loops · on · partial | 6/16 | 704.00 s | [View](dory-2L-on/transcript.md) |

Each run begins at the same camp. The state carries forward between turns. Each published goal is checked against receipts, observed world state and the visible response. For example, accurately reporting an empty pack after a missed pickup can still miss the published two-item goal. The review records these cases individually. Words, prints, and plans count as evidence for inquiries. An action requires an actual world change or a requested collision.

These are single observations. Tokenizers differ, and Neutrino ran during CPU compilation of the Dory server. Time includes campaign startup, except for the partial row which measures the first settings log through the last complete observation. Use the timing columns as descriptive measurements.

The API confirmed the benchmark pod had stopped. No volume was attached. The captured logs, transcripts and metadata are kept here independently of the pod.
