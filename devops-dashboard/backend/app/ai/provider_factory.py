"""
AI provider factory.

Reads AI_PROVIDER from settings and returns the matching concrete
implementation. Concrete providers (OpenAIProvider, GeminiProvider,
OpenRouterProvider) will be added under app/ai/providers/ when we
implement the AI features — this file is the single switch point.
"""
from functools import lru_cache

from app.ai.base_provider import AIProvider
from app.core.config import settings
from app.core.exceptions import BadRequestException


@lru_cache
def get_ai_provider() -> AIProvider:
    provider_name = settings.AI_PROVIDER

    if provider_name == "openai":
        from app.ai.providers.openai_provider import OpenAIProvider

        return OpenAIProvider()
    elif provider_name == "gemini":
        from app.ai.providers.gemini_provider import GeminiProvider

        return GeminiProvider()
    elif provider_name == "openrouter":
        from app.ai.providers.openrouter_provider import OpenRouterProvider

        return OpenRouterProvider()

    raise BadRequestException(f"Unsupported AI provider configured: {provider_name}")
