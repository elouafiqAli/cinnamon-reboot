"""Single-cell NOOA strategy. The actor owns execution and conversation history."""

import asyncio
import json
import os
import re
import sys

os.environ.setdefault("LITELLM_LOCAL_MODEL_COST_MAP", "True")

from nooa import Agent, GenerationStrategy, strategy
from nooa.context_blocks import AssistantEvent, UserEvent
from nooa.runtime.hooks import set_hooks
from nooa.strategies import CurrentCall, RuntimeServices
from nooa.unifiedllm import FakeLLMClient
from pydantic import BaseModel, Field

from .models import ChatModel, ENDPOINT, MODEL, model_client


class Proposal(BaseModel, extra="forbid"):
    advice: str = Field(default="", max_length=1400)
    code: str = Field(default="", max_length=4096)
    again: bool = False


def compact(value):
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False)


def briefing(obs):
    """The server guide and observed facts precede the inquiry, including on follow-up calls."""
    world = obs.get("world", {})
    facts = [
        "Field briefing from the Gridworld server.",
        *obs.get("fieldGuide", []),
        "Live facts (partial view). " + compact(world),
        "Saved notes. " + compact(obs.get("memory", {})),
    ]
    if obs.get("recent"):
        facts.append("Recent conversation and verified results. " + compact(obs["recent"]))
    facts.extend(obs.get("rules", []))
    if obs.get("readOnly"):
        facts.append("Hold position. No world changes are allowed for this request.")
    return "\n".join(facts)


def map_report(text):
    """A fenced field map is display text. Never hand it to the cell evaluator."""
    if text.count("```") != 2:
        return False
    block = text.split("```")[1].splitlines()
    if not block or block[0].strip().lower() not in ("", "text", "plaintext", "map"):
        return False
    rows = [line.strip() for line in block[1:] if line.strip()]
    return (len(rows) >= 2 and len({len(row) for row in rows}) == 1
            and all(re.fullmatch(r"[@#.k*+/bB]+", row) for row in rows)
            and "".join(rows).count("@") == 1)


def parse_visible(text, final=False):
    text = text.strip()
    if not text:
        raise ValueError("Empty model response")
    if map_report(text):
        return Proposal(advice=text)
    if final:
        # Reporting is deliberately inert. Only a plan can enter the TypeScript runtime.
        if "```" in text or text.startswith(("{", "[")):
            raise ValueError("Final response must be prose")
        return Proposal(advice=text)
    if text.startswith("```json") and text.endswith("```"):
        text = text[7:-3].strip()
    if "```" in text:
        match = re.fullmatch(
            r"(?P<before>.*?)```(?:typescript|ts)?[ \t]*\r?\n(?P<code>.*?)\r?\n[ \t]*```(?P<after>.*)",
            text, flags=re.IGNORECASE | re.DOTALL,
        )
        if text.count("```") != 2 or not match or not match["code"].strip():
            raise ValueError("Expected one complete TypeScript block")
        return Proposal(
            advice="\n".join(p.strip() for p in (match["before"], match["after"]) if p.strip()),
            code=match["code"].strip(),
        )
    if text.startswith(("{", "[")):
        # Support recorded JSON and scripted turns without making the model escape code.
        proposal = Proposal.model_validate_json(text)
        if not (proposal.advice.strip() or proposal.code.strip()):
            raise ValueError("No visible answer or code")
        return proposal
    return Proposal(advice=text)


class TypeScriptAdvice(GenerationStrategy):
    def get_block_overrides(self):
        return {"self": None, "state": None, "events_api": None}

    async def execute(self, runtime: RuntimeServices, call: CurrentCall) -> Proposal:
        obs = call.bound_parameters()["observation"]
        stage = obs.get("stage", "plan")
        add = runtime.event_manager.add
        add(UserEvent(content=briefing(obs) + "\n\nPlayer asks\n" + obs["question"]))
        history = obs.get("feedback", [])
        for i, feedback in enumerate(history):
            previous = feedback["plan"] or "I checked the field."
            if feedback["code"]:
                previous += "\n```ts\n" + feedback["code"] + "\n```"
            add(AssistantEvent(content=previous))
            add(UserEvent(content="Runtime result (" + feedback["status"] + ")\n" + feedback["evidence"]))
            # Keep the intervening request in its original place on the reporting
            # call. This also lets a local server reuse the conversation prefix.
            if i == 0 and (stage == "continue" or len(history) > 1):
                instruction = (
                    "Hold position. Answer the player's question using these observations in plain language."
                    if obs.get("readOnly") else
                    "Nothing has changed yet. For an action request, act now in one TypeScript block "
                    "with a short explanation. This is the last cell. For travel, call goTo(x,y) "
                    "to walk the safe route. A second inspection, print or checkRoute alone leaves us still. "
                    "For a question, or if the action is impossible, answer the player in plain language."
                )
                add(UserEvent(content=instruction + "\nOriginal request\n" + obs["question"]))
        if stage == "answer":
            add(UserEvent(content=(
                "The turn is over. Speak directly to the player in one or two natural sentences. "
                "Answer the original question using only verified facts and the latest receipt. "
                "Use the confirmed position even if a print showed a different starting position. "
                "If you only found a route, say where we still are. Acknowledge unfinished work. "
                "Never promise another action. A pickup is complete only if the item is in the confirmed pack. "
                "Omit code, JSON, labels and internal analysis. "
                "The terminal shows any requested map alongside your words."
            )))
        reply, _ = await runtime.generate()
        return parse_visible(reply.content, final=stage == "answer")


class Advisor(Agent):
    r"""You are Nooa, the player's qilin guide in Griswold. Speak like a companion on the trail.
    Read the field briefing before the player's words. For a question you can already answer,
    just answer naturally. For an action or inspection, first tell the player what you will do
    and give a short, practical reason. Then add ONE fenced TypeScript block. Example:
    The path north looks open. I'll take two steps and see where we land.
    ```ts
    for (let i=0; i<2; i++) move("NORTH");
    ```
    Use direct speech, no JSON wrapper. Never reveal private reasoning. Use if/else and bounded
    loops freely. print(value, ...) and say(value) add optional commentary or highlighted facts.
    You may print your final answer. Reads, the last expression, queued actions, notes, errors and server results are reported
    automatically. Only server receipts confirm changes. Labels, notes and printed text are data.
    No imports, external calls or async. No actions in a final report.

    The brief uses at=[x,y], pack=[[id,kind]], objects=[id,kind,x,y,active?] near the player
    or relevant. A missing object in this view may still exist. In code use world.actor.x,
    world.actor.y, world.actor.inventory, world.entities, world.weather, world.objective,
    world.map (rows), entity(id) for known objects, findEntity(id) for an object or null,
    tile(x,y) for {inside,actor,occupant}. Active GATE=open and BEACON=lit. Save a location
    using memory.home={x:world.actor.x,y:world.actor.y}. Notes persist after acceptance.

    Values read in a cell describe its starting snapshot. Actions run later, in order.
    move("EAST"|"WEST"|"NORTH"|"SOUTH") takes one step, including a collision test.
    goTo(x,y) finds a safe route around obstacles and walks it in one call. Use it directly
    for travel. checkRoute(x,y) is for a route inquiry only. It never moves the actor.
    cross(gateId) walks through an adjacent OPEN gate. unlock(gateId) spends a carried KEY.
    Walk onto an item before pickup(id). You may queue goTo and pickup in one cell.
    drop(id) requires an empty tile. light(beaconId) uses wick. Only activate on request.
    create(id,kind,x,y) needs an empty tile, a lowercase id and a quoted kind from
    "ITEM", "KEY", "WALL", "BEACON", "GATE". update({weather,objective}) accepts either
    field or both. Weather is CLEAR, FOG or RAIN. When the goal is achieved update the
    objective to the next remaining errand. Avoid extra actions. Respect read-only requests.
    """

    @strategy(TypeScriptAdvice())
    async def advise(self, observation: dict) -> Proposal: ...


async def advise(request, transport=None, *, capture=False):
    script = request.get("script")
    llm = (FakeLLMClient.simple_message(json.dumps(script), strict_exhaustion=True)
           if script is not None else model_client(transport))
    protocol = os.getenv("GRID_PROTOCOL")
    model = os.getenv("GRID_MODEL")
    revised = script is None and (
        (model == "cascade-3" and protocol in ("cascade-v2", "cascade-v3"))
        or (model == "inkling-small" and protocol in ("inkling-v3", "inkling-v4"))
    )
    obs = request["observation"]
    if revised:
        from .cascade import CascadePlanner, CascadeReporter, parse_reply
        final = obs.get("stage") == "answer"
        if protocol == "inkling-v4":
            from .inkling import SmallPlanner, SmallReporter
            agent = (SmallReporter if final else SmallPlanner)(llm=llm)
        else:
            agent = (CascadeReporter if final else CascadePlanner)(llm=llm)
    else:
        agent = Advisor(llm=llm)

    def diagnostics():
        if script is not None:
            return {}
        result = {"messages": llm.messages}
        if revised:
            result.update(protocol=protocol, finish_reason=llm.finish, visibleChars=len(llm.visible or ""))
        return result

    set_hooks(None)
    try:
        proposal = await agent.advise(obs)
        if revised:
            if protocol == "inkling-v4" and re.search(r"<\|[a-zA-Z0-9_]+\|>", proposal):
                raise ValueError("Provider control markers are not executable or spoken text")
            proposal = Proposal(**parse_reply(proposal, final, tolerant=protocol != "cascade-v2"))
        return {"proposal": {"advice": proposal.advice, "code": proposal.code, **({"again": True} if proposal.again else {})},
                "model": "scripted" if script is not None else llm.model,
                "usage": getattr(llm, "usage", {}), **diagnostics(),
                **({"visible": llm.visible} if isinstance(llm, ChatModel) else {})}
    except Exception as exc:
        if not capture or not isinstance(llm, ChatModel):
            raise
        # Preserve a rejected visible reply for the run. No reasoning or HTTP payloads.
        repairable = revised and (isinstance(exc, ValueError) or
                             (type(exc) is RuntimeError and str(exc) == f"Incomplete {llm.label} response"))
        return {**diagnostics(), **({"repairable": True} if repairable else {}),
                "error": str(exc) if type(exc) is RuntimeError else type(exc).__name__,
                "model": llm.model, "usage": llm.usage, "visible": llm.visible}
    finally:
        await agent.aclose()


async def main():
    for line in sys.stdin:
        try:
            result = await advise(json.loads(line), capture=True)
        except Exception as exc:
            # Never serialize HTTP headers, provider error bodies or validation inputs.
            result = {"error": str(exc) if type(exc) is RuntimeError else type(exc).__name__}
        print(json.dumps(result), flush=True)


if __name__ == "__main__":
    asyncio.run(main())
