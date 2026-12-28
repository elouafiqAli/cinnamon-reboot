"""Replay only Cascade 3's original reporting calls. No actor, actions or retries."""
import argparse
import asyncio
import hashlib
import json
import os
from pathlib import Path
import sys


SOURCE_SHA256 = "58201043227b4145603c4230b322f22074223540a844f6c7a36f89e675ceb57a"
ANSWER_TURNS = (2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 20)
ENV = {"GRID_PROTOCOL": "cascade-v2", "GRID_MODEL": "cascade-3", "GRID_THINKING": "on"}


def frozen_calls(path):
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCE_SHA256:
        raise ValueError("Expected the original Cascade 3 execution log. SHA-256 mismatch.")
    calls = []
    for event in map(json.loads, raw.splitlines()):
        data = event["data"]
        if event["event"] == "turn.start":
            number = data["number"]
        elif event["event"] == "advisor.request":
            obs = data["observation"]
        elif event["event"] == "advisor.response":
            response = data
        elif event["event"] == "actor.answer" and obs["stage"] == "answer":
            calls.append((number, obs, response, data))
    if tuple(call[0] for call in calls) != ANSWER_TURNS:
        raise ValueError("Expected exactly the twelve original reporting calls.")
    return calls


def public_reply(response):
    visible = response.get("visible")
    proposal = response.get("proposal") or {}
    usage = response.get("usage", {})
    if visible and proposal.get("advice") and not proposal.get("code") and not response.get("error"):
        status = "ok"
    elif visible:
        status = "invalid"
    elif usage.get("completion_tokens") is not None:
        status = "empty"
    else:
        status = "error"
    return dict(status=status, visible=visible, error=response.get("error"),
                model=response.get("model"), usage=usage,
                finish_reason=response.get("finish_reason", usage.get("finish_reason")))


async def replay(source, target):
    calls = frozen_calls(source)
    for key, value in ENV.items():
        if os.getenv(key) != value:
            raise ValueError(f"Set {key}={value} for the frozen reporting test.")

    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from advisor.nooa_agent import advise

    with target.open("x", encoding="utf-8") as output:
        for number, obs, original, actor in calls:
            # Only the saved observation goes to Nooa. Baseline answers and grades stay out.
            response = await advise({"observation": obs}, capture=True)
            row = dict(number=number, sourceSha256=SOURCE_SHA256, protocol=ENV["GRID_PROTOCOL"],
                       question=obs["question"], feedback=obs["feedback"],
                       original=dict(**public_reply(original), source=actor["source"],
                                     displayed=actor["answer"]),
                       new=public_reply(response))
            print(json.dumps(row, ensure_ascii=False), file=output, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    asyncio.run(replay(args.source, args.target))


if __name__ == "__main__":
    main()
