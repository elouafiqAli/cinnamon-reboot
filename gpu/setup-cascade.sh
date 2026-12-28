#!/usr/bin/env bash
# Use in a CUDA 12.8.1 Ubuntu 24.04 container with curl, uv and Node 24 installed.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
unset RUNPOD_API_KEY THINKER_API_KEY TINKER_API_KEY GRID_PYTHON HF_TOKEN
export HF_HUB_DISABLE_IMPLICIT_TOKEN=1 HF_HUB_DISABLE_PROGRESS_BARS=1
mkdir -p gpu/.cache/llama/bin
python3 - <<'PY'
import ctypes
status = ctypes.CDLL("libcuda.so.1").cuInit(0)
if status:
    raise SystemExit(f"CUDA initialization failed ({status})")
PY
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv
(
  cd gpu/.cache
  if ! test -x llama/bin/llama-server; then
    curl -fsSL --retry 3 https://github.com/ggml-org/llama.cpp/releases/download/b13749/llama-b13749-bin-ubuntu-cuda-12.8-x64.tar.gz -o llama.tar.gz
    echo "c56cc6dcc5842164a74548576089136f23b8b0c3d2b637ece9cf9a588be41977  llama.tar.gz" | sha256sum -c -
    tar -xzf llama.tar.gz --strip-components=1 -C llama/bin
  fi
  LD_LIBRARY_PATH="$PWD/llama/bin:${LD_LIBRARY_PATH:-}" llama/bin/llama-server --list-devices
) &
bin=$!
(npm ci --no-audit --no-fund && npm run check) &
js=$!
if ! test -x .venv/bin/python; then uv venv --python 3.12 .venv; fi
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/python - <<'PY'
from huggingface_hub import hf_hub_download
import sys, hashlib
sys.path.insert(0, "gpu")
from cascade import CACHE, CHECKPOINT, REVISION, DIGEST
print("Downloading Q8_0", flush=True)
path = hf_hub_download(CHECKPOINT, "Nemotron-Labs-Cascade-3-30B-A3B-Q8_0.gguf",
                       revision=REVISION, cache_dir=CACHE / "hf", token=False)
with open(path, "rb") as stream:
    if hashlib.file_digest(stream, "sha256").hexdigest() != DIGEST:
        raise RuntimeError("Cascade 3 weight checksum mismatch")
link = CACHE / "cascade.gguf"
if not link.exists():
    link.symlink_to(path)
if not link.samefile(path):
    raise RuntimeError("Unexpected local Cascade file")
print("Verified", DIGEST)
PY
wait "$bin"
wait "$js"
