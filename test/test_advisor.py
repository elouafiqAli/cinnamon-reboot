import json
import os
import unittest
from unittest.mock import patch

import httpx

from advisor.nooa_agent import ENDPOINT, MODEL, advise


class AdvisorTest(unittest.IsolatedAsyncioTestCase):
    observation = {"question": "Where am I?", "world": {"name": "Griswold"}}

    @patch.dict(os.environ, {"THINKER_API_KEY": "test-only"})
    async def test_inkling_through_nooa(self):
        proposal = {"advice": "Read the name.", "code": "say(world.name)"}

        def respond(request):
            self.assertEqual(str(request.url), ENDPOINT)
            self.assertEqual(request.headers["authorization"], "Bearer test-only")
            body = json.loads(request.content)
            self.assertEqual(body["model"], MODEL)
            self.assertEqual(body["max_completion_tokens"], 4096)
            self.assertIn("Griswold", body["messages"][-1]["content"])
            self.assertIn("TypeScript", body["messages"][0]["content"])
            return httpx.Response(200, json={
                "model": MODEL,
                "usage": {"total_tokens": 123},
                "choices": [{"finish_reason": "stop", "message": {
                    "content": json.dumps(proposal), "reasoning": "provider-private-marker-78d"
                }}],
            })

        answer = await advise({"observation": self.observation}, httpx.MockTransport(respond))
        self.assertEqual(answer["proposal"], proposal)
        self.assertEqual(answer["model"], MODEL)
        self.assertEqual(answer["usage"]["total_tokens"],123)
        self.assertGreaterEqual(answer["usage"]["inference_ms"],0)
        self.assertNotIn("provider-private-marker-78d",str(answer))
        self.assertEqual(answer["visible"],json.dumps(proposal))

    @patch.dict(os.environ, {"GRID_MODEL": "inkling-small","THINKER_API_KEY":"test-only"})
    async def test_small_uses_approved_provider_and_rejects_a_model_switch(self):
        def respond(request):
            self.assertEqual(str(request.url), ENDPOINT)
            body=json.loads(request.content)
            self.assertEqual(body["model"], "thinkingmachines/Inkling-2-Small:peft:262144:serving")
            self.assertEqual(body["reasoning_effort"], "minimal")
            self.assertEqual(body["max_completion_tokens"], 4096)
            return httpx.Response(200,json={"model":MODEL})

        with self.assertRaisesRegex(RuntimeError, "Unexpected Inkling model"):
            await advise({"observation":self.observation},httpx.MockTransport(respond))

    @patch.dict(os.environ, {"THINKER_API_KEY": "test-only"})
    async def test_provider_error_does_not_use_scripts_or_echo_secrets(self):
        def reject(request):
            return httpx.Response(403, text="test-only")

        with self.assertRaisesRegex(RuntimeError, "^Inkling HTTP 403$"):
            await advise({"observation": self.observation}, httpx.MockTransport(reject))

    async def test_reject_bad_proposals(self):
        with self.assertRaises(ValueError):
            await advise({"observation": self.observation, "script": {"invalid":"extra field"}})

    @patch.dict(os.environ, {"THINKER_API_KEY": "must-never-be-sent"})
    async def test_local_inference_modes_and_public_prints(self):
        for model in ("dory", "neutrino-2", "cascade-3"):
            expected = "nvidia/Nemotron-Labs-Cascade-3-30B-A3B" if model == "cascade-3" else model
            for thinking in ("on", "off"):
                enabled = thinking == "on"
                with self.subTest(model=model, thinking=thinking), patch.dict(
                    os.environ, {"GRID_MODEL": model, "GRID_THINKING": thinking}
                ):
                    def serve(request):
                        self.assertEqual(str(request.url), "http://127.0.0.1:8991/v1/chat/completions")
                        self.assertNotIn("authorization", request.headers)
                        body = json.loads(request.content)
                        self.assertEqual(body["model"], expected)
                        self.assertEqual(body["max_tokens"], 4096)
                        system = body["messages"][0]["content"]
                        for hint in ("print(", "if/else", "loops", "final answer"):
                            self.assertIn(hint, system)
                        if model in ("dory", "cascade-3"):
                            self.assertEqual(body["chat_template_kwargs"]["enable_thinking"], enabled)
                            self.assertEqual(body["reasoning_budget_tokens"], 2048 if enabled else 0)
                        else:
                            self.assertEqual(body["enable_thinking"], enabled)
                            self.assertEqual(body["reasoning_effort"], "medium" if enabled else "none")
                            self.assertEqual(body["thinking_budget"], 2048 if enabled else 0)
                        return httpx.Response(200, json={"model": expected, "choices": [
                            {"finish_reason": "stop", "message": {
                                "reasoning_content": "hidden",
                                "content": "<think>hidden</think>" + json.dumps({"code": "print(world.name)"})
                            }}]})
                    result = await advise({"observation": self.observation}, httpx.MockTransport(serve))
                    self.assertNotIn("hidden", str(result))
                    self.assertEqual(result["proposal"], {"code": "print(world.name)", "advice": ""})

    @patch.dict(os.environ, {"GRID_MODEL": "dory", "GRID_THINKING": "off"})
    async def test_visible_only_and_partial_results(self):
        for content, expected in [
            ("Camp is in Griswold.", {"advice": "Camp is in Griswold.", "code": ""}),
            ("```ts\nprint(world.name)\n```", {"advice": "", "code": "print(world.name)"}),
            ('{"code":"print(1)","again":true}', {"advice": "", "code": "print(1)", "again": True}),
            ("<think>hidden", None),
            ('{"code":"move(', None),
        ]:
            def serve(request):
                return httpx.Response(200, json={"model": "dory", "choices": [
                    {"finish_reason": "stop", "message": {"content": content}}]})
            result = await advise({"observation": self.observation}, httpx.MockTransport(serve), capture=True)
            self.assertNotIn("hidden", str(result))
            self.assertEqual(result.get("proposal"), expected)

    @patch.dict(os.environ, {"GRID_MODEL": "neutrino-2", "GRID_THINKING": "off"})
    async def test_brief_plan_code_feedback_and_natural_final(self):
        observation = {**self.observation, "fieldGuide":["The ridge has a gate."], "stage":"plan"}
        messages_seen = []
        def reply(request):
            messages = json.loads(request.content)["messages"]
            messages_seen.append(messages)
            content = ("The trail is clear, so I'll walk north.\n```typescript\nmove('NORTH');\n```"
                       if len(messages_seen)==1 else "We reached (1,2) safely.")
            return httpx.Response(200,json={"model":"neutrino-2", "choices":[{"finish_reason":"stop","message":{"content":content,"reasoning_content":"do not retain"}}]})
        proposal = (await advise({"observation":observation}, httpx.MockTransport(reply)))["proposal"]
        self.assertEqual(proposal["code"],"move('NORTH');")
        self.assertIn("trail",proposal["advice"])
        first = messages_seen[0][-1]["content"]
        self.assertLess(first.index("The ridge has a gate."),first.index("Where am I?"))
        observation.update(stage="answer",feedback=[{"plan":proposal["advice"],"code":proposal["code"],"status":"committed","evidence":"NORTH to (1,2)."}])
        answer = await advise({"observation":observation},httpx.MockTransport(reply))
        self.assertTrue(any(m["role"]=="assistant" and "trail" in m["content"] and "move('NORTH')" in m["content"] for m in messages_seen[-1]))
        self.assertIn("NORTH to (1,2)",str(messages_seen[-1]))
        self.assertNotIn("do not retain",str(messages_seen))
        self.assertEqual(answer["proposal"],{"code":"","advice":"We reached (1,2) safely."})

    def test_no_code_in_final_or_multiple_fences(self):
        from advisor.nooa_agent import parse_visible
        block="I can walk north.\n```ts\nmove('NORTH')\n```"
        with self.assertRaises(ValueError):
            parse_visible(block,final=True)
        with self.assertRaises(ValueError):
            parse_visible(block+"\n"+block)

    @patch.dict(os.environ, {"GRID_MODEL": "neutrino-2", "GRID_THINKING": "off"})
    async def test_two_cells_preserve_the_exchange_before_final_speech(self):
        messages = []
        def respond(request):
            messages.append(json.loads(request.content)["messages"])
            return httpx.Response(200, json={
                "model": "neutrino-2",
                "choices": [{"finish_reason": "stop", "message": {"content": "We are at camp."}}],
            })
        inspection = dict(plan="I’ll look first.", code="tile(1,2)", status="observed",
                          evidence="The trail is clear.")
        action = dict(plan="I’ll take one step.", code='move("NORTH")', status="committed",
                      evidence="Confirmed at (1,2).")
        for stage, feedback in [("continue", [inspection]), ("answer", [inspection, action])]:
            await advise({"observation": {**self.observation, "question": "Walk north.",
                                          "stage": stage, "feedback": feedback}},
                         httpx.MockTransport(respond))
        self.assertEqual(messages[1][:len(messages[0])], messages[0])
        self.assertIn("last cell", str(messages[0]))
        self.assertIn("Confirmed at (1,2).", str(messages[1]))
        self.assertEqual([m["role"] for m in messages[1]].count("assistant"), 2)

    def test_recorded_field_reports_are_text_and_match_the_server_map(self):
        from pathlib import Path
        from advisor.nooa_agent import parse_visible
        root = Path(__file__).resolve().parents[1] / "runs/inkling-revised"
        for size in ("mini", "small"):
            records = [json.loads(line) for line in (root / size / "execution.jsonl").read_text().splitlines()]
            start = next(i for i,r in enumerate(records)
                         if r["event"] == "turn.start" and r["data"]["number"] == 20)
            turn = records[start:]
            replies = [r["data"]["visible"] for r in turn if r["event"] == "advisor.response"]
            world = next(r["data"]["world"] for r in turn if r["event"] == "turn.end")
            self.assertIn("world.map", parse_visible(replies[0]).code)
            original = replies[1]
            for final in (False, True):
                report = parse_visible(original, final=final)
                self.assertEqual(report.code, "")
                self.assertEqual(report.advice, original)
                rows = [s.strip() for s in report.advice.split("```")[1].splitlines() if s.strip()]
                self.assertEqual(rows, world["map"])
        with self.assertRaises(ValueError):
            parse_visible("Go.\n```\nmove('EAST')\n```", final=True)
