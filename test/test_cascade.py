"""The revised advisor uses one request per phase. Fixtures never call a GPU."""
import json
import os
from pathlib import Path
import unittest
from unittest.mock import patch

import httpx

from advisor.nooa_agent import advise
from advisor.cascade import parse_reply, plan_request
from advisor.models import CASCADE
from gpu.cascade_receipts import ENV, frozen_calls

BASELINE = Path(__file__).resolve().parents[1] / "runs/cascade-revised/cascade-3/execution.jsonl"


@patch.dict(os.environ, ENV)
class CascadeTest(unittest.IsolatedAsyncioTestCase):
    async def test_reporting_is_a_separate_request(self):
        calls = frozen_calls(BASELINE)
        self.assertEqual(len(calls), 12)
        obs = calls[0][1]
        seen = []

        def respond(request):
            self.assertNotIn("authorization", request.headers)
            body = json.loads(request.content)
            self.assertEqual(body["model"], CASCADE)
            self.assertEqual(body["reasoning_budget_tokens"], 2048)
            self.assertEqual(body["max_tokens"], 4096)
            self.assertEqual(body["temperature"], 0)
            self.assertTrue(body["chat_template_kwargs"]["enable_thinking"])
            seen.append(body["messages"])
            return httpx.Response(200, json={"model": CASCADE, "choices": [
                {"finish_reason": "stop", "message": {"content": "Fog has rolled in."}}]})

        for stage in ("plan", "answer"):
            result = await advise({"observation": dict(obs, stage=stage)}, httpx.MockTransport(respond))
            self.assertEqual(result["protocol"], "cascade-v2")
            self.assertEqual(result["finish_reason"], "stop")
            self.assertEqual(result["proposal"]["advice"], "Fog has rolled in.")
        self.assertEqual(len(seen), 2)
        for messages in seen:
            self.assertEqual([m["role"] for m in messages], ["system", "user"])
        self.assertIn("TypeScript", seen[0][0]["content"])
        report = " ".join(m["content"] for m in seen[1])
        self.assertIn("Verified outcome", report)
        self.assertIn("FOG", report)
        self.assertNotIn("TypeScript", report)
        self.assertNotIn("Live world", report)
        self.assertNotIn("update({", report)

    def test_uses_runtime_shape_and_omits_unverified_past_answers(self):
        obs = frozen_calls(BASELINE)[4][1]
        world = {**obs["world"], "pack": [["apple", "ITEM"]]}
        text = plan_request(dict(obs, world=world, recent=[
            dict(player="Get an apple", plan="x", result="Picked up apple.", answer="invented")
        ]))
        self.assertIn('"inventory":[{"id":"apple","kind":"ITEM"}]', text)
        self.assertLess(text.index("Live world"), text.index("Player's current request"))
        self.assertIn("Picked up apple.", text)
        self.assertNotIn("invented", text)

    def test_only_one_explicit_ts_cell_for_planning_and_none_for_reporting(self):
        code = "I’ll take a step.\n```typescript\nmove('NORTH');\n```"
        self.assertEqual(parse_reply(code, False)["code"], "move('NORTH');")
        with self.assertRaises(ValueError):
            parse_reply(code, True)
        for invalid in (code + '\n```json\n{}\n```', code + code, "```\n@.\n..\n```", "{}"):
            with self.assertRaises(ValueError):
                parse_reply(invalid, False)

    async def test_early_stop_is_logged_as_repairable(self):
        def empty(request):
            return httpx.Response(200, json={"model":CASCADE, "usage":{"completion_tokens":1},
                "choices":[{"finish_reason":"stop","message":{"content":None}}]})
        reply = await advise({"observation":frozen_calls(BASELINE)[0][1]},
                             httpx.MockTransport(empty), capture=True)
        self.assertTrue(reply["repairable"])
        self.assertEqual(reply["finish_reason"], "stop")
        self.assertEqual(reply["visibleChars"], 0)
        self.assertNotIn("proposal", reply)

    def test_v3_replays_literal_calls_but_keeps_maps_and_ambiguous_cells_inert(self):
        for fence in ("\n```\ngoTo(4,3)\n```", "\n```ts\ngoTo(4,3)\n```\n```"):
            with self.assertRaises(ValueError):
                parse_reply(fence, False)
            self.assertEqual(parse_reply(fence, False, tolerant=True)["code"], "goTo(4,3)")
            with self.assertRaises(ValueError):
                parse_reply(fence, True, tolerant=True)
        for body in ("y=0: @...", "let x = 1;", "goTo(1,2); more()", "goTo(1,2)\n```\n```ts\nmove('EAST')"):
            with self.assertRaises(ValueError):
                parse_reply("```\n" + body + "\n```", False, tolerant=True)

    async def test_no_truncated_cascade_output_is_exposed_as_public(self):
        def stop(request):
            return httpx.Response(200, json={"model":CASCADE, "usage":{"completion_tokens":4096},
                "choices":[{"finish_reason":"length","message":{"content":"partial output"}}]})
        result = await advise({"observation":frozen_calls(BASELINE)[0][1]},
                              httpx.MockTransport(stop), capture=True)
        self.assertIsNone(result["visible"])
        self.assertEqual(result["finish_reason"],"length")
        self.assertNotIn("proposal",result)
