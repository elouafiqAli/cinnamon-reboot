# RunPod records

[Final status and hardware](status.json) · [Run results](../README.md)

The account listed zero running pods after shutdown. The four pods created for this experiment all reported EXITED with no active runtime. The earlier Gridworld pod was already stopped. A stop removes the ephemeral container. The retained RunPod log streams show the system events including removal. CUDA versions in the status file are host capabilities. The application image used CUDA 12.8.1.

| Pod role | Records | Outcome |
| --- | --- | --- |
| First A100 host | [System log](dory-a100-startup/system.json) | CUDA initialization returned 802. The readiness check refused CPU execution. No campaign ran. |
| Replacement A100 | [System log](dory-a100/system.json) | Dory 4 and 3 loops, thinking on then off. 80 turns archived before stop. |
| Neutrino A40 | [System log](neutrino-a40/system.json) | Thinking on then off. 40 turns archived before stop. |
| Separate Dory A40 | [System log](dory-a40-stopped/system.json) · [Bootstrap](dory-a40-stopped/bootstrap.log) · [Build](dory-a40-stopped/compile.log) · [Setup](dory-a40-stopped/project.log) · [GraphQL generation](dory-a40-stopped/2026-12-28T12-17-09.526Z-d2544da4.jsonl) | Stopped during compilation on request. No two-loop turn ran. |

The six completed campaign folders preserve all terminal logs, turn JSONL, model settings, transcripts and grades. The individual build logs and raw model-server stdout from the three hosts already stopped before the final archival request were on their ephemeral disks. Those files were unavailable after shutdown. The retained RunPod log snapshots for those hosts contained system events only. Model weights, environment secrets and dependency caches are excluded.
