"""Offline export of public requests. Never contacts a model or uses a live key.

Old runs retain the observation consumed by NOOA. Render it again using the
corresponding strategy and intercept the request with httpx.MockTransport.
For new runs require a byte-for-byte match with every captured role and
content string. Do not synthesize or import any private model output.
"""
import asyncio
import json
import os
from pathlib import Path
from unittest.mock import patch

import httpx

from .nooa_agent import advise


def requests(path):
    turns = []
    settings = current = None
    completed = 0
    last_error = None
    for line in path.read_text().splitlines():
        row = json.loads(line)
        kind, data = row["event"], row["data"]
        if kind == "live.settings":
            settings = data
        if kind == "turn.start":
            assert data["number"] == len(turns) + 1 and current is None
            turns.append([])
        if kind == "advisor.request":
            assert data["mode"] == settings["backend"] and current is None
            current = data["observation"]
        if kind == "advisor.response":
            assert current is not None
            turns[-1].append((current, data.get("messages")))
            current = None
        if kind == "turn.error":
            last_error = data
        if kind == "turn.end":
            assert turns[-1] and current is None and data["verified"]
            completed += 1
    assert current is None and settings
    if len(turns) == completed + 1:
        # Keep an interrupted HTTP request in execution.jsonl, outside graded turns.
        assert last_error and last_error["number"] == len(turns) and 0 < completed < 20
        return settings, turns[:-1]
    assert len(turns) == completed == 20
    return settings, turns


async def export(path):
    settings, turns = requests(path)
    direct = settings.get("protocol", "").startswith("inkling-")
    env = dict(GRID_MODEL=settings["backend"], GRID_THINKING=settings["thinking"],
               GRID_PROTOCOL=settings.get("protocol", ""), THINKER_API_KEY="offline")
    sent = []

    def capture(request):
        body = json.loads(request.content)
        sent.append(body["messages"])
        return httpx.Response(200, json={"model": body["model"], "choices": [
            {"finish_reason": "stop", "message": {"content": "Offline."}}]})

    prompts = []
    with patch.dict(os.environ, env):
        for turn in turns:
            calls = []
            for observation, original in turn:
                sent.clear()
                await advise({"observation": observation}, httpx.MockTransport(capture))
                assert len(sent) == 1
                messages = sent[0]
                if direct or original is not None:
                    assert original == messages, (path, len(prompts) + 1, len(calls) + 1)
                    messages = original
                calls.append(dict(stage=observation["stage"], messages=messages))
            prompts.append(calls)
    output = path.with_name("prompts.json")
    text = json.dumps(prompts, ensure_ascii=False, indent=2) + "\n"
    # Never silently replace archived prompts after a template change.
    if output.exists() and output.read_text() != text:
        raise ValueError(f"Prompt drift in {output}. Check the recorded adapter first.")
    if not output.exists():
        output.write_text(text)
    print(output, sum(map(len, prompts)), "captured" if direct else "reconstructed", flush=True)


async def main():
    for suite in ("inkling-revised", "gpu-revised", "cascade-revised", "cascade-v2",
                  "cascade-v3", "inkling-v3", "inkling-v4"):
        for path in sorted((Path("runs") / suite).glob("*/execution.jsonl")):
            await export(path)


if __name__ == "__main__":
    asyncio.run(main())
