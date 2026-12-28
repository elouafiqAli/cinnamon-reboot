#!/usr/bin/env bash
# Run inside an existing x86_64 CUDA development pod.
set -euo pipefail
umask 077
role=${1:-all}
case "$role" in dory|neutrino-2|all) ;; *) echo "Use dory, neutrino-2 or all" >&2; exit 2;; esac
export GRID_SETUP_ROLE="$role"
cd "$(dirname "$0")/.."
cache=$PWD/gpu/.cache
mkdir -p "$cache"
unset RUNPOD_API_KEY THINKER_API_KEY TINKER_API_KEY GRID_URL GRID_MODEL GRID_PYTHON
for utility in nvcc nvidia-smi cmake git uv node npm python3; do
  command -v "$utility" >/dev/null || { echo "Missing $utility (see gpu/README.md)" >&2; exit 1; }
done
node -e 'const [m,n]=process.versions.node.split(".").map(Number);if(m<24||m===24&&n<2)throw Error("Node 24.2+ required")'
arch=$(nvidia-smi --query-gpu=compute_cap --format=csv,noheader | tr -d '. ')
[[ $arch =~ ^[0-9]{2,3}$ ]] || { echo "Expose exactly one CUDA GPU." >&2; exit 1; }
nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv
# A card can appear in nvidia-smi even when the host driver cannot initialize it.
# Check before installing dependencies, downloading weights or building CUDA kernels.
python3 - <<'PY'
import ctypes
status = ctypes.CDLL("libcuda.so.1").cuInit(0)
if status:
    raise SystemExit(f"CUDA initialization failed (cuInit {status}). Check the pod host.")
PY
npm ci --no-audit --no-fund
if ! test -x .venv/bin/python; then uv venv --python 3.12 .venv; fi
uv pip install --python .venv/bin/python -r requirements.txt
npm run check
if [[ "$role" != dory ]]; then
  if ! test -x "$cache/fermion/bin/python"; then uv venv --python 3.12 "$cache/fermion"; fi
  uv pip install --python "$cache/fermion/bin/python" fermion-research==0.3.43
fi

if [[ "$role" != neutrino-2 && "${DORY_BUILD_SEPARATE:-0}" != 1 ]]; then
  repo=$cache/llama.cpp-dory
  rev=c7a2009584dce855eb7dece379010e89f1ceb521
  if [[ ! -d "$repo/.git" ]]; then
    git init "$repo"
    git -C "$repo" remote add origin https://github.com/shan18/llama.cpp.git
  fi
  git -C "$repo" fetch --depth=1 origin "$rev"
  git -C "$repo" checkout --detach "$rev"
  HF_UI_VERSION=b12110 cmake -S "$repo" -B "$repo/build-cuda" \
    -DCMAKE_BUILD_TYPE=Release -DCMAKE_CUDA_ARCHITECTURES="$arch" \
    -DGGML_CUDA=ON -DGGML_CUDA_GRAPHS=ON -DGGML_NATIVE=OFF \
    -DLLAMA_BUILD_SERVER=ON -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF \
    -DLLAMA_BUILD_APP=OFF -DLLAMA_BUILD_UI=OFF -DLLAMA_USE_PREBUILT_UI=ON
  cmake --build "$repo/build-cuda" --target llama-server --parallel "${BUILD_JOBS:-4}"
  "$repo/build-cuda/bin/llama-server" --list-devices
fi

# Both repositories are public. Use the exact published revisions.
HF_HUB_DISABLE_IMPLICIT_TOKEN=1 .venv/bin/python - <<'PY'
import os
from huggingface_hub import hf_hub_download
for repo, rev, name in [
    ("nvidia/NVIDIA-Nemotron-Labs-Dory2.0-4B-GGUF", "a08b6fd522cfca5b2a5d63cb075073da944125c9",
     "NVIDIA-Nemotron-Labs-Dory2.0-4B-BF16.gguf"),
    ("FermionResearch/Neutrino-2", "1c3d929300a9c4629a469b33ca6c247f81939990",
     "neutrino-2-server.weights"),
]:
    role = os.environ["GRID_SETUP_ROLE"]
    if role != "all" and (role == "dory") != name.endswith(".gguf"):
        continue
    print(hf_hub_download(repo, name, revision=rev, local_dir="gpu/.cache", token=False))
PY
echo "Setup finished. Use .venv/bin/python gpu/matrix.py to run."
