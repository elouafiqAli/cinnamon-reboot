# Revised Nooa on RunPod

[Revised GPU results](../runs/gpu-revised/README.md) and [the original partial comparison](../runs/runpod/README.md) use different agent protocols. The original archive preserves the earlier one-loop and two-loop results. The current driver accepts only four or three loops for Dory.

## What runs

[The configuration list](plan.json) contains six campaigns, each using the same 20 actor requests in a fresh Griswold world for 120 turns in total. Use a separate single-GPU pod for each model. Settings for a given model run serially. Dory starts at four loops with thinking on, then off, and repeats at three loops. Neutrino runs with thinking on, then off. A failed task leaves the next task facing the actual world. There is no scripted fallback.

| Model | Recurrence | Thinking off | Thinking on |
| --- | --- | --- | --- |
| [NVIDIA Nemotron Labs Dory 2.0 4B](https://huggingface.co/nvidia/NVIDIA-Nemotron-Labs-Dory2.0-4B-GGUF) | 4 and 3 loops, per-loop KV cache | 4 and 3 | 4 and 3 |
| [Fermion Research Neutrino-2](https://huggingface.co/FermionResearch/Neutrino-2) | Model default | 1 campaign | 1 campaign |

Neutrino-2 is Fermion’s compressed Inkling-2-Mini. Its serving API exposes effort and thinking controls. It does not expose Dory’s adjustable recurrence. Dory uses a 32,768-token context, and Neutrino uses an 8,192-token context. Both use temperature zero, a single session at a time and up to 4,096 completion tokens per call. Dory uses the BF16 weights and the NVIDIA-recommended llama.cpp fork and a boolean `chat_template_kwargs.enable_thinking`. Neutrino-2 pairs `enable_thinking` with effort `medium` and a 2,048-token thinking budget when on, or `none` and zero when off. Settings record the requested mode. The logs exclude private reasoning.

A Dory loop is an internal model pass. A TypeScript loop runs in the sandbox. In the revised agent a turn uses at most three calls. A second call can continue from an inspection or a rejected preview. A final prose call reports what the server actually did. The earlier GPU campaigns used the original JSON protocol and no automatic feedback.

## Run inside existing pods

Both revised GPU runs used the RunPod image `runpod/pytorch:1.0.3-cu1281-torch291-ubuntu2404` with CUDA 12.8.1 on Ubuntu 24.04. The campaign metadata records the following devices and driver versions.

| Model | Dedicated GPU | CUDA compute capability | Driver |
| --- | --- | --- | --- |
| Dory 2.0 | NVIDIA A100-SXM4-80GB | 8.0 | 595.112.07 |
| Neutrino-2 | NVIDIA A40 | 8.6 | 595.112.13 |

Use an x86-64 Linux CUDA development image with a compatible driver, `nvcc`, C/C++ toolchain, Git, CMake, OpenSSL development headers, Node 24.2+ with npm, and [uv](https://docs.astral.sh/uv/). Setup checks that CUDA initializes and selects the visible GPU’s compute capability for the Dory build. Allow about 40 GB of free disk space for weights, source, build products and Python packages. Review the model terms linked above before downloading.

Unpack the project on the pod. Run these commands from its root. No RunPod, Inkling or Hugging Face API key is required on the pod. Leave port 8991 unexposed.

```sh
python3 gpu/matrix.py --plan
# On the Dory pod
bash gpu/setup.sh dory
.venv/bin/python gpu/matrix.py --only dory --minutes 120

# On the Neutrino pod
bash gpu/setup.sh neutrino-2
.venv/bin/python gpu/matrix.py --only neutrino-2 --minutes 20
```

Setup installs the application and the selected server, then fetches the pinned public weights into `gpu/.cache/`. Use `BUILD_JOBS=2 bash gpu/setup.sh dory` when system RAM is limited. Setup and model downloads are outside the workload time limit.

To run one Dory stage in isolation, use `--only dory --dory-loops 4` or `--only dory --dory-loops 3`. Each stage runs thinking on, then off. With `--skip-report`, keep the raw folders and export the combined report offline. Copy campaign folders into one new directory and run `node src/matrix-report.ts <directory> --revised` and `python gpu/metrics.py <directory>`. The driver binds inference to loopback, checks the advertised model and GPU memory allocation, verifies the Dory offload log and stops its own server processes between models. Authentication failures, unexpected models or unavailable hardware halt the batch. It never switches to Inkling.

**Billing** starts when a pod is rented. The time limit stops local workloads. This script has no cloud credentials and cannot rent, stop or delete a pod. Set an automatic stop in RunPod before starting work, save the results locally and pause each pod after verification. Check billing even if setup or a campaign fails.

## Read the evidence

The driver prints the new `logs/gpu-<UTC time>/` path. Each completed setting adds the following files.

* `replay.html` switches between completed runs at the same turn and shows visible conversation, printed output, TypeScript, queries, receipts and logs.
* `summary.json` lists pass, fail and review counts, calls, reported usage, elapsed campaign time, and the GPU and driver. Elapsed time includes code generation and the NOOA worker startup. Allocated memory is measured at startup.
* Each setting has `execution.jsonl`, `terminal.log`, `metadata.json` and `transcript.md`. Sibling server logs record model startup and offload. A partial campaign can be previewed from a snapshot of the live log with its metadata. Only completed turns are included.

The scorer checks the 15 action tasks against committed events and resulting world state. For the five open inquiries (1, 6, 8, 16 and 20), successful read-only turns stay **Review** until their answers and notes have been checked by a reader. Rejected turns and unintended writes fail. A print can fully answer an inquiry. An action request needs evidence of the action.

To regenerate a comparison offline, use `node src/matrix-report.ts logs/gpu-<UTC time>` with the actual folder name. The exporter checks matching settings, responses, receipts and world continuity. The time for unfinished campaigns ends at the last verified result. The earlier Inkling replays remain separate.

## Cascade 3

[Run notes and recorded evidence](../runs/cascade-revised/README.md) · [Replay](../runs/cascade-revised/replay.html)

This separate driver defaults to the Nooa v3 workflow and runs one linked campaign using NVIDIA Nemotron Labs Cascade 3 30B-A3B with thinking enabled. It downloads a pinned public Q8_0 GGUF and a pinned CUDA llama.cpp build, verifies both digests during setup and requires full GPU offload before asking the player’s questions. The application sends requests only to the process on 127.0.0.1:8991. No cloud credentials are required inside the pod.

To repeat the live campaign in an existing Ubuntu 24.04 CUDA 12.8.1 container, use one 48 GB GPU with 52 GB disk, Node 24.2 or later, npm, uv, Python 3.12 and curl. Set a stop time for the pod. The campaign driver stops the inference process when finished but does not control RunPod billing.

```sh
bash gpu/setup-cascade.sh
.venv/bin/python gpu/cascade.py logs/new-cascade
node src/cascade-report.ts logs/new-cascade
python3 gpu/metrics.py logs/new-cascade
```

The default uses a dedicated planning prompt and a separate reporting prompt. The original run and the stricter first redesign remain available. To reproduce the first redesign plus the twelve reporting calls on the original saved evidence, or run the original advisor alone, start each in a separate output directory.

```sh
.venv/bin/python gpu/cascade.py logs/first-redesign --v2 --receipts runs/cascade-revised/cascade-3/execution.jsonl
.venv/bin/python gpu/cascade.py logs/original-protocol --original
```

The reporting test starts **after** the first redesign's live world has finished. It verifies the original log digest, sends only each saved reporting observation to the model and permits no actions or retries. The v2 and v3 reporter is identical. The observer records the stop reason and excludes unfinished output. The original benchmark supplies no plan, solution or reference cell to the new campaign.

Use a fresh output directory for each run. The standalone report marks open inquiries for review. Check those answers against the recorded world and goal. Use the recording’s own first turn timestamp and verdicts in `cascade-3/review.json`. Rebuild the report and copy all logs off the pod before stopping it.
