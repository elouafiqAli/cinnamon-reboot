import json
import os
from pathlib import Path
import unittest
from unittest.mock import patch

import httpx

from advisor.nooa_agent import advise, ENDPOINT
from advisor.models import SMALL_MODEL


@patch.dict(os.environ, dict(GRID_MODEL="inkling-small", GRID_PROTOCOL="inkling-v4",
                            THINKER_API_KEY="mock-transport-only"))
class SmallTest(unittest.IsolatedAsyncioTestCase):
    observ = next(r["data"]["observation"] for r in map(json.loads, (
        Path(__file__).parents[1] / "runs/inkling-revised/small/execution.jsonl"
    ).read_text().splitlines()) if r["event"] == "advisor.request")

    async def request(self, observation, reply):
        sent = []
        def capture(request):
            self.assertEqual(str(request.url), ENDPOINT)
            body = json.loads(request.content)
            self.assertEqual(body["model"], SMALL_MODEL)
            self.assertEqual(body["temperature"], 0)
            self.assertEqual(body["reasoning_effort"], "minimal")
            self.assertEqual(body["max_completion_tokens"], 4096)
            sent.append(body["messages"])
            return httpx.Response(200, json={"model": SMALL_MODEL,"choices":[{
                "message":{"content":reply,"reasoning":"internal-placeholder"},"finish_reason":"stop"}]})
        result = await advise({"observation":observation}, httpx.MockTransport(capture), capture=True)
        self.assertEqual(sent, [result["messages"]])
        self.assertNotIn("mock-transport-only", str(result))
        self.assertNotIn("internal-placeholder", str(result))
        return result

    async def test_prompt_shapes_and_public_capture(self):
        result = await self.request(self.observ, "I’ll go west.\n```ts\nmove('WEST')\n```")
        self.assertIn("occupant === null", result["messages"][0]["content"])
        self.assertIn("```ts", result["messages"][0]["content"])
        self.assertEqual(result["proposal"]["code"], "move('WEST')")
        answer = dict(self.observ, stage="answer", feedback=[
            dict(status="committed",plan="Heading west",evidence="Confirmed (0,3)")])
        result = await self.request(answer, "We reached (0,3).")
        self.assertIn("Confirmed (0,3)", str(result["messages"]))
        self.assertNotIn("TypeScript",str(result["messages"]))
        self.assertEqual(result["proposal"]["code"], "")

    async def test_special_tokens_stay_in_log_and_never_become_an_action(self):
        for token in ("<|content_model_end_sampling|>","<|content_invoke_tool_json|>"):
            result = await self.request(self.observ, token+"\n```ts\nmove('WEST')\n```")
            self.assertNotIn("proposal", result)
            self.assertTrue(result["repairable"])
            self.assertIn(token, result["visible"])
