"""Shared single-request turns for Cascade and Inkling Small. Only Nooa's public proposals cross stages."""
import json
import re

from nooa import Agent, GenerationStrategy, strategy
from nooa.context_blocks import UserEvent
from nooa.strategies import CurrentCall, RuntimeServices


def compact(obj):
    return json.dumps(obj, separators=(",", ":"), ensure_ascii=False)


def snapshot(world):
    """Expand compact transport data into the same object shapes as TypeScript."""
    x, y = world["at"]
    entities = []
    for id_, kind, ex, ey, *flags in world["objects"]:
        entity = dict(id=id_, kind=kind, x=ex, y=ey)
        if flags:
            entity["active"] = flags[0]
        entities.append(entity)
    return dict(name=world["name"], width=world["size"][0], height=world["size"][1],
                revision=world["revision"], weather=world["weather"], objective=world["objective"],
                actor=dict(x=x, y=y, inventory=[dict(id=i, kind=k) for i,k in world["pack"]]),
                entities=entities)


def plan_request(obs):
    parts = [
        "Field guide", *obs["fieldGuide"],
        "Live world (only relevant entities shown)", compact(snapshot(obs["world"])),
        "Saved memory", compact(obs["memory"]),
    ]
    for turn in obs.get("recent", []):
        parts += ["Earlier request: " + turn["player"], "Recorded outcome: " + turn["result"]]
    parts.extend(obs.get("rules", []))
    if obs.get("readOnly"):
        parts.append("Read only. Answer directly from the facts, or inspect without actions.")
    if obs.get("displayMap"):
        parts.append("The terminal displays the exact server map. Give the status in words only. Never draw a map.")
    for previous in obs.get("feedback", []):
        if previous["plan"]:
            parts.append("Earlier proposal: " + previous["plan"])
        if previous["code"]:
            parts.append("Earlier cell:\n" + previous["code"])
        parts.append("Runtime " + previous["status"] + ": " + previous["evidence"])
        if previous["status"] == "rejected":
            parts.append("Nothing ran. Correct the error, remove unrequested work and submit a single replacement.")
        else:
            parts.append("Use these observations. Give a direct answer or submit the complete requested action now.")
    parts += ["Player's current request", obs["question"]]
    return "\n".join(parts)


def report_request(obs):
    # The reporting model never receives the action API, conversation template or stale snapshot.
    last = obs["feedback"][-1]
    facts = last["evidence"].split("\nCell observations before execution\n")[0]
    lines = ["Griswold field record", "Player asked: " + obs["question"]]
    if not obs.get("retry"):
        if last["plan"]:
            lines.append("Earlier intent (unconfirmed): " + last["plan"])
        if last["status"] == "observed":
            for entry in obs["feedback"][:-1]:
                if entry["status"] == "observed":
                    lines.append("Inspection: " + entry["evidence"])
            facts = last["evidence"]
    lines.extend(["Verified outcome (" + last["status"] + ")", facts])
    if obs.get("deliveryRecord"):
        lines.append(obs["deliveryRecord"])
    if obs.get("displayMap"):
        lines.append("The map is displayed separately.")
    lines.append("What do you tell the player now?" if not obs.get("retry") else
                 "Write a short spoken update describing the result. Use ordinary words.")
    return "\n".join(lines)


class OneRequest(GenerationStrategy):
    def get_block_overrides(self):
        return {"self": None, "state": None, "events_api": None}

    async def execute(self, runtime: RuntimeServices, call: CurrentCall) -> str:
        obs = call.bound_parameters()["observation"]
        text = report_request(obs) if obs["stage"] == "answer" else plan_request(obs)
        runtime.event_manager.add(UserEvent(content=text))
        response, _ = await runtime.generate()
        return response.content


class CascadePlanner(Agent):
    r"""You are Nooa, the player's qilin companion in Griswold. Speak directly to the player.
    The current request alone authorizes actions. The objective and old requests are background.
    Do the smallest complete thing requested now, then stop. Never play future turns.
    For an inquiry, answer naturally from verified facts. For an action or lookup, write a
    short sentence explaining your plan, then exactly one fenced TypeScript block tagged ts.
    End at its closing fence. The runtime will report what happened. Never simulate results,
    generate JSON, or add a second block. No private reasoning.

    TypeScript reference
    world.actor.x, world.actor.y, world.actor.inventory (objects with .id and .kind).
    world.entities, entity(id), findEntity(id) (nullable), tile(x,y), world.weather,
    world.objective. Active means open for gates and lit for beacons.
    Remember camp with memory.home={x:world.actor.x,y:world.actor.y}. Use saved memory.home
    for a return to camp. A route back means a route to the saved position.
    print(...values) highlights facts. The runtime traces reads automatically.
    Use if/else and bounded loops as needed. No imports, external calls or async.

    move("NORTH"|"SOUTH"|"EAST"|"WEST") tries one step, including deliberate collisions.
    goTo(x,y) walks a safe route. checkRoute(x,y) only measures it, without moving.
    cross(gateId) walks past an adjacent open gate and stops just beyond it.
    To collect, queue goTo(x,y) then pickup(id) together and stop with the item in the pack.
    drop(id) leaves a carried item here. unlock(gateId) spends a key from an adjacent square.
    light(beaconId) consumes wick on the beacon tile. Only activate when directly asked.
    create(id,kind,x,y) places a lowercase ID on an empty tile. Kinds are quoted uppercase
    ITEM, KEY, WALL, GATE, BEACON. update({weather,objective}) accepts one field or both.
    Weather is FOG, CLEAR or RAIN. When completing the current objective, include an update
    to the next errand or mark it complete in the same cell. All reads see the starting state.
    Actions run together in order. If any action is invalid, the entire cell is rejected.
    """

    @strategy(OneRequest())
    async def advise(self, observation: dict) -> str: ...


class CascadeReporter(Agent):
    """You are Nooa, a trail companion in Griswold. Answer the player in one or two natural
    sentences. Use the verified outcome as your source of truth. Mention the important change
    or obstacle and any unfinished request. A rejected attempt changed nothing. Use the exact
    recorded positions. Return only the words you would say aloud, without headings, code,
    invented actions, promises or private reasoning."""

    @strategy(OneRequest())
    async def advise(self, observation: dict) -> str: ...


# A missing language tag is accepted only for complete, literal calls to the game API.
# This deliberately excludes expressions, maps, comments, property access and nested code.
_LITERAL = r"""(?:-?\d{1,6}|"[A-Za-z0-9_-]{1,32}"|'[A-Za-z0-9_-]{1,32}')"""
_SIMPLE = re.compile(
    rf"(?:move|goTo|pickup|drop|unlock|light|cross|checkRoute|create|entity|findEntity|tile)"
    rf"\s*\(\s*{_LITERAL}(?:\s*,\s*{_LITERAL}){{0,3}}\s*\)\s*;?"
)


def parse_reply(text, final, *, tolerant=False):
    """Parse one plan. Ambiguous blocks require a new proposal."""
    text = text.strip()
    if not text or text.startswith(("{", "[")):
        raise ValueError("Expected a natural reply")
    if "```" not in text:
        return dict(advice=text, code="")
    if tolerant and not final:
        # Some responses contain a duplicate closing delimiter only. A second
        # block containing any additional text is still rejected.
        text = re.sub(r"\n([ \t]*```)[ \t]*\n[ \t]*```$", r"\n\1", text)
        if text.count("```") == 2:
            untagged = re.fullmatch(r"(.*?)```[ \t]*\r?\n(.+?)\r?\n[ \t]*```", text, re.S)
            if untagged and untagged[2].strip():
                lines = untagged[2].strip().splitlines()
                if len(lines) <= 32 and all(_SIMPLE.fullmatch(line.strip()) for line in lines):
                    return dict(advice=untagged[1].strip(), code=untagged[2].strip())
    if final or text.count("```") != 2:
        raise ValueError("Unexpected fenced output")
    match = re.fullmatch(r"(.*?)```(?:ts|typescript)[ \t]*\r?\n(.+?)\r?\n[ \t]*```", text, re.I | re.S)
    if not match or not match[2].strip():
        raise ValueError("Expected an explicit, complete TypeScript cell")
    return dict(advice=match[1].strip(), code=match[2].strip())
