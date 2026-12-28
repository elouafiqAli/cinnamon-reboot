"""Compare GPU settings inside an existing single-GPU pod, without cloud credentials."""
import argparse
import contextlib
import datetime
import json
import os
from pathlib import Path
import re
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "gpu/.cache"
SERVER = CACHE / "llama.cpp-dory/build-cuda/bin/llama-server"
GGUF = CACHE / "NVIDIA-Nemotron-Labs-Dory2.0-4B-BF16.gguf"
FERMION = CACHE / "fermion/bin/fermion"
WEIGHTS = CACHE / "neutrino-2-server.weights"
LOCAL = "127.0.0.1"
PORT = 8991
DORY_LOOPS = (4, 3)
MODES = ("on", "off")


def variants(only="all", dory_loops=None):
    if dory_loops is not None and (only != "dory" or dory_loops not in DORY_LOOPS):
        raise ValueError("Select --only dory and either 4 or 3 loops.")
    if only in ("dory", "all"):
        for count in DORY_LOOPS:
            if dory_loops is None or count == dory_loops:
                yield "dory", count
    if only in ("neutrino-2", "all"):
        yield "neutrino-2", None


def command(model, loops):
    address = ["--host", LOCAL, "--port", str(PORT), "--parallel", "1"]
    if model == "neutrino-2" and loops is None:
        return [str(FERMION), "serve", model, *address, "--backend", "cuda", "--ctx", "8192", "--no-spec"]
    if model != "dory" or loops not in DORY_LOOPS:
        raise ValueError("Invalid model or recurrence count")
    return [str(SERVER), "-m", str(GGUF), "--alias", model, "-lv", "4", "--log-colors", "off", *address, "-ngl", "999",
            "--ctx-size", "32768", "--batch-size", "512", "--ubatch-size", "512",
            "--cache-type-k", "f16", "--cache-type-v", "f16", "--flash-attn", "on",
            "--no-context-shift", "--jinja", "--reasoning", "on", "--override-kv",
            f"dory2.num_loops=int:{loops},dory2.recurrent_kv_cache_mode=str:per_loop"]


def plan(only="all", dory_loops=None):
    for model, loops in variants(only, dory_loops):
        for thinking in MODES:
            yield dict(model=model, loops=loops, thinking=thinking, turns=20)


def environment():
    inherit = ("PATH", "HOME", "LANG", "LD_LIBRARY_PATH", "CUDA_VISIBLE_DEVICES",
               "CUDA_HOME", "NVIDIA_VISIBLE_DEVICES", "TMPDIR", "SSL_CERT_FILE")
    return {**{k: os.environ[k] for k in inherit if k in os.environ},
            "FERMION_MODEL_DIR": str(CACHE), "HF_HUB_DISABLE_IMPLICIT_TOKEN": "1",
            "GRID_PYTHON": str(ROOT / ".venv/bin/python")}


def gpu(fields):
    return subprocess.check_output(["nvidia-smi", "--query-gpu=" + fields,
                                   "--format=csv,noheader,nounits"], text=True,
                                   env=environment(), timeout=15).strip()


@contextlib.contextmanager
def process(args, env, path):
    with path.open("w") as stream:
        child = subprocess.Popen(args, cwd=ROOT, env=env, stdout=stream, stderr=subprocess.STDOUT,
                                 start_new_session=True)
        try:
            yield child
        finally:
            if child.poll() is None:
                os.killpg(child.pid, signal.SIGTERM)
                try:
                    child.wait(timeout=12)
                except subprocess.TimeoutExpired:
                    os.killpg(child.pid, signal.SIGKILL)
                    child.wait()


def wait_ready(server, model, path, deadline, baseline):
    http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    while time.monotonic() < deadline:
        if server.poll() is not None:
            raise RuntimeError(f"Server exited early. Inspect {path}")
        try:
            with http.open(f"http://{LOCAL}:{PORT}/v1/models", timeout=3) as res:
                ids = [entry["id"] for entry in json.load(res)["data"]]
        except (OSError, urllib.error.URLError):
            time.sleep(1)
            continue
        if model not in ids:
            raise RuntimeError(f"Expected {model}, got {ids}")
        used = int(gpu("memory.used")) - baseline
        if used < 3500:
            raise RuntimeError(f"GPU weights not confirmed ({used} MiB allocated). Inspect {path}")
        if model == "dory":
            offload = re.search(r"offloaded (\d+)/(\d+) layers to GPU", path.read_text(errors="replace"))
            if not offload or offload[1] != offload[2]:
                raise RuntimeError(f"Full Dory GPU offload not confirmed. Inspect {path}")
        return used
    raise TimeoutError(f"Server did not become ready. Inspect {path}")


def campaign(folder, setting, deadline):
    env = environment()
    env.update(GRID_MODEL=setting["model"], GRID_THINKING=setting["thinking"])
    if setting.get("protocol"):
        env["GRID_PROTOCOL"] = setting["protocol"]
    if setting["loops"]:
        env["DORY_LOOPS"] = str(setting["loops"])
    path = folder / "terminal.log"
    start = time.monotonic()
    try:
        with process(["node", "src/live.ts"], env, path) as child:
            status = child.wait(timeout=max(1, deadline-start))
    finally:
        log = re.search(r"^Live campaign log (logs/[\w.-]+\.jsonl)$", path.read_text(), re.M)
        if log and (ROOT / log[1]).is_file():
            shutil.copyfile(ROOT / log[1], folder / "execution.jsonl")
    if status or not (folder / "execution.jsonl").is_file():
        raise RuntimeError(f"Incomplete campaign. Inspect {path}")
    return round(time.monotonic()-start, 2)


def run(only, minutes, skip_report=False, dory_loops=None):
    if not shutil.which("nvidia-smi") or len(gpu("name").splitlines()) != 1:
        raise RuntimeError("Requires one visible NVIDIA GPU inside an existing pod.")
    for item in ([SERVER, GGUF] if only != "neutrino-2" else []) + (
            [FERMION, WEIGHTS] if only != "dory" else []):
        if not item.is_file():
            raise FileNotFoundError(f"Run gpu/setup.sh first. Missing {item}")
    deadline = time.monotonic() + minutes * 60
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    root = ROOT / "logs" / ("gpu-" + stamp)
    root.mkdir(mode=0o700, parents=True)
    print(f"Results in {root}", flush=True)
    device = gpu("name,memory.total,driver_version")
    for model, loops in variants(only, dory_loops):
        if time.monotonic() >= deadline:
            raise TimeoutError("Matrix time budget expired")
        label = model + (f"-{loops}L" if loops else "")
        env = environment()
        if loops:
            env["LD_LIBRARY_PATH"] = os.pathsep.join(filter(None, [
                str(SERVER.parent), env.get("LD_LIBRARY_PATH")]))
        path = root / (label + ".server.log")
        with socket.socket() as probe:
            probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            probe.bind((LOCAL, PORT))
        baseline = int(gpu("memory.used"))
        args = command(model, loops)
        with process(args, env, path) as server:
            allocated = wait_ready(server, model, path, min(deadline, time.monotonic()+420), baseline)
            for thinking in MODES:
                if time.monotonic() >= deadline or server.poll() is not None:
                    raise RuntimeError("Time budget expired or server stopped")
                setting = dict(model=model, loops=loops, thinking=thinking)
                print("Starting", setting, flush=True)
                folder = root / (label + "-" + thinking)
                folder.mkdir(mode=0o700)
                meta = dict(**setting, gpu=device, allocatedMiB=allocated, command=args,
                            thinkingBudget=2048 if thinking == "on" else 0, outputLimit=4096,
                            context=32768 if loops else 8192)
                manifest = folder / "metadata.json"
                manifest.write_text(json.dumps(dict(**meta, partial=True), indent=2))
                seconds = campaign(folder, setting, deadline)
                manifest.write_text(json.dumps(dict(**meta, seconds=seconds), indent=2))
                print("Saved", folder.name, seconds, flush=True)
                if skip_report:
                    continue
                subprocess.run(["node", "src/matrix-report.ts", str(root)], cwd=ROOT, check=True,
                               env=environment(), timeout=60)
    print("Finished. Copy the results before terminating the pod.", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", choices=["all", "dory", "neutrino-2"], default="all")
    parser.add_argument("--plan", action="store_true", help="show settings without running")
    parser.add_argument("--minutes", type=int, default=120, help="stop workloads after this many minutes")
    parser.add_argument("--skip-report", action="store_true", help="export the combined replay offline")
    parser.add_argument("--dory-loops", type=int, choices=DORY_LOOPS, help="run just this Dory stage")
    opts = parser.parse_args()
    if opts.dory_loops is not None and opts.only != "dory":
        parser.error("--dory-loops requires --only dory")
    if opts.plan:
        print(json.dumps(list(plan(opts.only, opts.dory_loops)), indent=2))
    elif opts.minutes <= 0:
        parser.error("Use a positive time budget")
    else:
        os.umask(0o077)
        signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
        run(opts.only, opts.minutes, opts.skip_report, opts.dory_loops)
