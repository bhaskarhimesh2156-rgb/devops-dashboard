"""
Abstract AI provider interface.

Every concrete provider (OpenAI, Gemini, OpenRouter) implements this
interface so the rest of the app (log summarization, RCA, error
classification services) never depends on a specific vendor SDK.
"""
from abc import ABC, abstractmethod
from typing import Optional


class AIProvider(ABC):
    @abstractmethod
    async def complete(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        max_tokens: int = 1024,
        temperature: float = 0.3,
    ) -> str:
        """Send a prompt to the LLM and return the raw text completion."""
        raise NotImplementedError
