"""Run a single Cascade 3 thinking campaign on an existing CUDA GPU."""
import argparse
import json
import os
import re
import socket
import sys
import time
from pathlib import Path
from matrix import CACHE, ROOT, LOCAL, PORT, campaign, environment, gpu, process, wait_ready

PROVIDER = "nvidia/Nemotron-Labs-Cascade-3-30B-A3B"
CHECKPOINT = "bartowski/Nemotron-Labs-Cascade-3-30B-A3B-GGUF"
REVISION = "c7f1d2f6a84bee199e8f31f2d7ae92b308beb1f5"
DIGEST = "82900b52e767786fe6511b198df0c92202a45fbec642801479dcbc16b4f69537"


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", nargs="?", type=Path, default=ROOT / "logs" / ("cascade-" + str(int(time.time()))))
    parser.add_argument("--original", action="store_true", help="Run the original advisor instead of v3")
    parser.add_argument("--v2", action="store_true", help="Run the first redesign without v3 corrections")
    parser.add_argument("--receipts", type=Path, help="Run a separate speech test using the original log")
    opts = parser.parse_args()
    if opts.original and opts.v2:
        parser.error("Select only one protocol.")
    if opts.receipts and not opts.v2:
        parser.error("The frozen reporting test requires v2.")
    target = opts.target
    folder = target / "cascade-3"
    name = gpu("name")
    if len(name.splitlines()) != 1:
        raise RuntimeError("Expose one GPU")
    with socket.socket() as probe:
        probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        probe.bind((LOCAL, PORT))
    folder.mkdir(parents=True, exist_ok=False)
    server = CACHE / "llama/bin/llama-server"
    config = dict(
        model="cascade-3", providerModel=PROVIDER, loops=None, thinking="on",
        name="Cascade 3 · 30B-A3B Q8_0 · thinking on",
        context=16384, temperature=0, outputLimit=4096, thinkingBudget=2048,
        gpu=name, driver=gpu("driver_version"), checkpoint=CHECKPOINT, revision=REVISION,
        sha256=DIGEST, runtime="llama.cpp b13749", quantization="Q8_0",
    )
    if not opts.original:
        version = "v2" if opts.v2 else "v3"
        config.update(protocol=f"cascade-{version}", name=f"Cascade 3 · Nooa {version} · Q8_0 · thinking on")
    args = [str(server), "-m", str(CACHE / "cascade.gguf"), "--alias", PROVIDER, "-lv", "4",
            "--host", LOCAL, "--port", str(PORT), "--parallel", "1", "-ngl", "999",
            "--ctx-size", str(config["context"]), "--flash-attn", "on", "--no-context-shift",
            "--jinja", "--reasoning", "on", "--reasoning-format", "deepseek", "--log-colors", "off"]
    env = environment()
    env["LD_LIBRARY_PATH"] = str(server.parent) + os.pathsep + env.get("LD_LIBRARY_PATH", "")
    log = folder / "server.log"
    baseline = int(gpu("memory.used"))
    deadline = time.monotonic() + 18 * 60
    with process(args, env, log) as worker:
        used = wait_ready(worker, PROVIDER, log, deadline, baseline)
        offload = re.search(r"offloaded (\d+)/(\d+) layers to GPU", log.read_text(errors="replace"))
        if not offload or offload[1] != offload[2] or used < 30000:
            raise RuntimeError("Full GPU offload could not be verified.")
        config.update(allocatedMiB=used, offloadedLayers=int(offload[1]))
        path = folder / "metadata.json"
        path.write_text(json.dumps(config, indent=2) + "\n")
        print("Starting", PROVIDER, name, used, "MiB", flush=True)
        config["seconds"] = campaign(folder, config, deadline)
        path.write_text(json.dumps(config, indent=2) + "\n")
        print("Campaign", config["seconds"], "seconds", flush=True)
        if opts.receipts:
            import subprocess
            env.update(GRID_MODEL=config["model"], GRID_THINKING=config["thinking"],
                       GRID_PROTOCOL=config["protocol"])
            subprocess.run([sys.executable, str(ROOT / "gpu/cascade_receipts.py"),
                            str(opts.receipts), str(folder / "frozen.jsonl")],
                           check=True, env=env, timeout=max(1, deadline-time.monotonic()))
        print("Finished", flush=True)


if __name__ == "__main__":
    main()
