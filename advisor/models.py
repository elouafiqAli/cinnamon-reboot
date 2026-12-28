"""NOOA adapters for hosted Inkling and local GPU servers. Never forward one provider's key to another."""

import os
from time import monotonic

import httpx
from nooa.unifiedllm import LLMResponse, UnifiedLLM

ENDPOINT = "https://serving.thinkingmachines.dev/prod/oai/api/v1/chat/completions"
MODEL = "thinkingmachines/Inkling-2-Mini:peft:262144:serving"
SMALL_MODEL = "thinkingmachines/Inkling-2-Small:peft:262144:serving"
HOSTED = {"inkling": MODEL, "inkling-small": SMALL_MODEL}
CASCADE = "nvidia/Nemotron-Labs-Cascade-3-30B-A3B"
OUTPUT_LIMIT = 4096


def visible_text(text):
    """Keep only final content. Native servers normally split reasoning already."""
    if not isinstance(text, str):
        return ""
    if "</think>" in text:
        text = text.rsplit("</think>", 1)[1]
    if "<think>" in text or "<|channel|>analysis" in text:
        return ""
    return text.strip()


class ChatModel(UnifiedLLM):
    def __init__(self, model, transport=None):
        super().__init__(model=model, context_window=262144 if model in HOSTED.values() else 16384 if model == CASCADE else 8192)
        self.transport = transport
        self.usage = {}
        self.visible = None
        self.finish = None
        self.messages = []

    def count_tokens(self, text):
        return len(text.encode())

    def _call_once(self, *args, **kwargs):
        raise NotImplementedError("Use the async client")

    async def _acall_once(self, messages, tools=None, output_model=None, **kwargs):
        endpoint, headers, params = self.settings()
        payload = dict(model=self.model, stream=False, messages=[
            {"role": m["role"], "content": m["content"]} for m in messages
        ], **params)
        # Record only the public role/content pairs submitted to the model, never headers.
        self.messages = payload["messages"]
        # A cold CPU prefill can take several minutes, even for a short reply.
        timeout = 600 if self.model == "neutrino-2" else 240
        async with httpx.AsyncClient(
            transport=self.transport, follow_redirects=False, timeout=timeout,
            trust_env=self.model in HOSTED.values(),
        ) as client:
            started = monotonic()
            response = await client.post(endpoint, json=payload, headers=headers)
            elapsed = monotonic() - started
        if response.status_code != 200:
            raise RuntimeError(f"{self.label} HTTP {response.status_code}")
        data = response.json()
        if data.get("model") != self.model:
            raise RuntimeError(f"Unexpected {self.label} model")
        self.usage = {k: v for k, v in (data.get("usage") or {}).items() if isinstance(v, int)}
        choice = data["choices"][0]
        message = choice["message"]
        self.finish = choice["finish_reason"]
        # Track mode and timing without retaining the reasoning stream.
        self.usage["inference_ms"] = round(elapsed*1000)
        self.usage["reasoning_observed"] = int(bool(
            message.get("reasoning_content") or message.get("reasoning")
            or "<think>" in (message.get("content") or "")
        ))
        self.visible = visible_text(message.get("content")) or None
        if self.model == CASCADE and self.finish != "stop":
            # A length-truncated generation may never reach the normal final-answer boundary.
            self.visible = None
        if choice["finish_reason"] != "stop" or not self.visible:
            raise RuntimeError(f"Incomplete {self.label} response")
        return LLMResponse(content=self.visible, finish_reason="stop")


class Inkling(ChatModel):
    label = "Inkling"

    def __init__(self, transport=None):
        super().__init__(HOSTED[os.getenv("GRID_MODEL", "inkling")], transport)

    def settings(self):
        key = os.getenv("THINKER_API_KEY") or os.getenv("TINKER_API_KEY")
        if not key:
            raise RuntimeError("Set THINKER_API_KEY or TINKER_API_KEY for live Inkling.")
        return ENDPOINT, {"Authorization": "Bearer " + key}, dict(
            temperature=0, reasoning_effort="minimal", max_completion_tokens=OUTPUT_LIMIT
        )


class LocalGPU(ChatModel):
    """Dory runs at a fixed recurrence count per llama-server process."""

    def __init__(self, model, thinking, transport=None):
        if model not in ("dory", "neutrino-2", "cascade-3") or thinking not in ("on", "off"):
            raise ValueError("Invalid GPU model or thinking mode")
        super().__init__(CASCADE if model == "cascade-3" else model, transport)
        self.label = model
        self.thinking = thinking == "on"

    def settings(self):
        params = dict(max_tokens=OUTPUT_LIMIT, temperature=0)
        if self.model in ("dory", CASCADE):
            params.update(chat_template_kwargs={"enable_thinking": self.thinking},
                          reasoning_budget_tokens=2048 if self.thinking else 0)
        else:
            params.update(reasoning_effort="medium" if self.thinking else "none",
                          enable_thinking=self.thinking, thinking_budget=2048 if self.thinking else 0)
        return "http://127.0.0.1:8991/v1/chat/completions", {}, params


def model_client(transport=None):
    backend = os.getenv("GRID_MODEL", "inkling")
    if backend in HOSTED:
        return Inkling(transport)
    return LocalGPU(backend, os.getenv("GRID_THINKING"), transport)
