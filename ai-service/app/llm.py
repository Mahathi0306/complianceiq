import os

DEFAULT_MODEL = "claude-sonnet-5-5"


class Llm:
    def __init__(self) -> None:
        self.model = os.getenv("AI_MODEL", DEFAULT_MODEL)
        key = os.getenv("ANTHROPIC_API_KEY")
        self._client = None
        if key:
            from anthropic import Anthropic

            self._client = Anthropic(api_key=key, timeout=float(os.getenv("LLM_TIMEOUT", "30")))

    @property
    def enabled(self) -> bool:
        return self._client is not None

    def complete(self, system: str, content: str, max_tokens: int = 1200) -> str:
        message = self._client.messages.create(
            model=self.model,
            max_tokens=max_tokens,
            system=system,
            messages=[{"role": "user", "content": content}],
        )
        return "".join(block.text for block in message.content if block.type == "text").strip()

