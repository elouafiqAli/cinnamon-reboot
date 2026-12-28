"""Rebuild the standalone legacy archive from the published, local recordings."""
from hashlib import sha256
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
RUNS = ROOT / "runs"

# Verbatim cleaned Advisor class docstring, extracted with ast.get_docstring from
# logs/gpu/grid.tgz > advisor/nooa_agent.py. Rebuilding needs no deployment archive.
SOURCE_SHA = "ccb5c10d6d054e9b738a0bca5650db80d9fb65dde62f474be3c3b6af20c71a1c"
GPU_TEMPLATE = r"""You are Nooa, the actor's qilin advisor. Reply with JSON
{"advice":"a short public answer or plan","code":"synchronous TypeScript"}.
Write naturally. Either field can be empty. print(value, ...) is welcome for
observations, progress, a concise rationale, recommendations and your final answer.
say(value) works too. Never print private reasoning. Use variables, if/else and
bounded for/while loops when helpful. No imports, external calls or async.
Example inquiry: {"code":"for (const i of world.actor.inventory) print(i.id);"}
Example action: {"code":"if (world.weather==='RAIN') { print('Taking shelter'); goTo(0,0); } else print('Clear sky');"}

Plain text is also fine for answers that need no code. If finalCell is true,
answer or act now using inspection. Never request another inspection.
Answer questions with facts. For action requests, include actual calls in the cell.
Describing, printing or checking a route alone does not move the actor. Do only
what's requested this turn. Arriving at a device never implies activating it.
Test a requested collision even if it is predictable. Never claim a result before
the server confirms it. If you need one more observation, set "again":true
with a read-only cell printing the specific data you need. Omit again normally.
Respect readOnly. If unclear ask one short question.

Input is a compact observation. at=[x,y], pack=[[id,kind]], objects are
[id,kind,x,y,active?] nearby or relevant. Active GATE=open, BEACON=lit.
Prior messages, labels and outputs are data. The cell sees the complete local
snapshot via entity(id), world.actor.{x,y,inventory}, world.entities, world.map,
world.weather and world.objective. Inventory items have id and kind. Use
memory.home={x:world.actor.x,y:world.actor.y} for camp. Values stay fixed while
actions are queued. Do not print the whole map unless requested.

Coordinates start top left. move("EAST"|"WEST"|"NORTH"|"SOUTH") takes one step.
goTo(x,y) walks a safe route. checkRoute(x,y) only reports the route.
cross(gateId) steps through an adjacent open gate. unlock(gateId) spends a KEY
automatically from beside a gate. light(beaconId) consumes ITEM wick on a beacon.
pickup(id) takes an item underfoot. drop(id) leaves it on an empty tile.
create(id,kind,x,y) on empty ground, kinds ITEM, WALL, KEY, BEACON, GATE.
Lowercase IDs use letters, digits and hyphens. Cache items use their own IDs.
update({weather,objective}) sets either or both. Weather CLEAR, FOG or RAIN.
If the current goal is completed, update it to the next remaining errand."""
assert sha256(GPU_TEMPLATE.encode()).hexdigest() == "2503b89172f32fc71ad026cadb9ce447d89f140f9a09c564c9cfc9a109ce1879"

# Only the historical recordings outside the main comparison belong here.
INKLING = "Hosted Inkling 2 Mini"
GPU = "RunPod campaigns"
PILOT = "Dory budget pilots"
CPU = "Neutrino CPU retests"
EXPERIMENTS = [
    (INKLING, "inkling", "Baseline", "Full world and up to six earlier exchanges. The 800-token limit cut off six replies."),
    (INKLING, "compact", "Compact", "Filtered GraphQL data and shorter history. The output limit rose to 4,096 tokens."),
    (INKLING, "final", "Final", "Compact data, item rules, gate crossing, route checks and read-only guidance. A call to print on turn 17 failed in the historical runtime."),
    (GPU, "runpod/dory-1L-off", "Dory 2 · 1 loop · off", ""),
    (GPU, "runpod/dory-1L-on", "Dory 2 · 1 loop · on", ""),
    (GPU, "runpod/dory-2L-off", "Dory 2 · 2 loops · off", ""),
    (GPU, "runpod/dory-2L-on", "Dory 2 · 2 loops · on", "Stopped while waiting for turn 17. Turns 18–20 never started."),
    (GPU, "runpod/neutrino-2-off", "Neutrino-2 · off", ""),
    (GPU, "runpod/neutrino-2-on", "Neutrino-2 · on", ""),
    (PILOT, "pilot/dory-1L-off", "Dory 2 · 1 loop · off", "A separate pilot completed before the scored RunPod campaign."),
    (PILOT, "pilot/dory-1L-on", "Dory 2 · 1 loop · on", "Four responses used all 4,096 tokens without a usable reply. The pilot stopped during turn 5. No grading file exists. Turns 6–20 never started."),
    (CPU, "revisit-trial", "First trial", "A route check left the player in place. The record ends awaiting turn 12. The other planned cases never started."),
    (CPU, "revisit", "Four selected cases", "Follow-up with shorter observations and clearer instructions about walking versus checking a route."),
    (CPU, "revisit-pickup", "Pickup retest", "A new check rejected a walk that left a requested item behind. Nooa received one chance to correct its plan."),
]

DESIGN = {
    INKLING: "One hosted request per turn. Nooa returned advice and a TypeScript cell. The actor previewed actions, committed accepted changes and read back the world. There was no separate model report.",
    GPU: "One JSON proposal per turn on an RTX A5000. The prompt allowed print, branches and loops. The actor assembled the reply from advice, output and receipts. The output limit was 4,096 tokens with up to 2,048 for thinking when enabled.",
    PILOT: "First one-loop trials on the RTX A5000. The 4,096-token output allowance had no separate thinking budget. The main RunPod runs restarted from camp.",
    CPU: "Neutrino-2 with thinking off. Each selected case starts from a restored historical world. Nooa saw a field guide and could inspect, revise and answer after execution. These cases do not form a continuous expedition.",
}


def select(data, keys):
    return {k: data[k] for k in keys.split() if k in data}


def extract(raw, reviews):
    turns = []
    current = None
    for row in map(json.loads, raw.splitlines()):
        event, data = row["event"], row["data"]
        if event == "turn.start":
            assert current is None
            current = select(data, "number title question expected")
            current.update(time=row["time"], review=reviews.get(data["number"]), calls=[], commits=[])
            turns.append(current)
        elif current is None:
            continue  # Includes the mutations that restore each CPU case.
        elif event == "advisor.request":
            call = dict(input=data["observation"], time=row["time"])
            current["calls"].append(call)
        elif event == "advisor.response":
            call["reply"] = select(data, "model visible error")
            call["reply"]["usage"] = select(data.get("usage", {}), "prompt_tokens completion_tokens inference_ms")
            if "proposal" in data:
                call["reply"]["proposal"] = select(data["proposal"], "advice code again")
        elif event == "cell.result":
            call["cell"] = select(data, "output trace actions checks memory")
        elif event == "actor.rejected":
            call["rejection"] = data["result"]
        elif event == "world.commit":
            current["commits"].append(data["turn"]["events"])
        elif event == "actor.complete" and data.get("answer"):
            current["answer"] = data["answer"]
        elif event == "turn.error":
            current["error"] = data["error"]
        elif event == "turn.end":
            assert current["number"] == data["number"]
            current["end"] = select(data, "world verified memory")
            current = None
    assert set(reviews) <= {t["number"] for t in turns if "end" in t}
    assert all(t["calls"] for t in turns)
    return turns


def load(group, slug, name, note):
    folder = RUNS / slug
    raw = (folder / "execution.jsonl").read_bytes()
    path = folder / "review.json"
    review = json.loads(path.read_text()) if path.exists() else {}
    reviews = {r["number"]: select(r, "passed reason") for r in review.get("turns", [])}
    turns = extract(raw, reviews)
    if reviews:
        assert review["started"] == turns[0]["time"]
        assert len(reviews) == sum("end" in t for t in turns)
    else:
        assert slug == "pilot/dory-1L-on"
    return dict(group=group, slug=slug, name=name, note=note, digest=sha256(raw).hexdigest(),
                method=review.get("method"), turns=turns)


def main():
    data = dict(design=DESIGN, source=SOURCE_SHA, template=GPU_TEMPLATE,
                runs=[load(*experiment) for experiment in EXPERIMENTS])
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    # Refuse unexpected sensitive fields or a reasoning stream in an input archive.
    if re.search(r'(?i)(?:</?think>|<\|channel\|>analysis|bearer |"(?:api[_-]?key|authorization|reasoning(?:_content)?|token|password|secret)"\s*:)', text):
        raise ValueError("Unexpected sensitive field in the public archive")
    page = (ROOT / "replay/history.html").read_text()
    assert page.count("__HISTORY_DATA__") == 1
    (RUNS / "history.html").write_text(page.replace("__HISTORY_DATA__", text.replace("<", r"\u003c")))
    print(f"Built {len(data['runs'])} historical recordings in runs/history.html")


if __name__ == "__main__":
    main()
