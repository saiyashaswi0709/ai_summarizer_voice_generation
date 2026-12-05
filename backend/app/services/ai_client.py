import asyncio
import json
import logging
import re
from typing import Any, Dict, List, Optional, Tuple, Type, TypeVar

import httpx
from fastapi import HTTPException, status
from pydantic import BaseModel, ValidationError

from app.core.config import settings

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)


class OpenRouterClient:
    """Centralized async client for OpenRouter / NVIDIA Nemotron 3 Ultra."""

    def __init__(self):
        self.base_url = settings.OPENROUTER_BASE_URL.rstrip("/")
        self.default_model = settings.OPENROUTER_MODEL
        self.fallback_model = settings.OPENROUTER_FALLBACK_MODEL

    def _ensure_configured(self) -> None:
        if not settings.is_ai_configured():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "OpenRouter API key is not configured. "
                    "Set OPENROUTER_API_KEY in backend/.env to enable AI generation."
                ),
            )

    def _headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {settings.OPENROUTER_API_KEY.strip()}",
            "Content-Type": "application/json",
            "HTTP-Referer": settings.OPENROUTER_SITE_URL,
            "X-Title": settings.OPENROUTER_APP_NAME,
        }

    async def _post_chat(
        self,
        messages: List[Dict[str, str]],
        model: str,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        use_json_mode: bool = False,
    ) -> Tuple[str, str]:
        payload: Dict[str, Any] = {
            "model": model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if use_json_mode:
            payload["response_format"] = {"type": "json_object"}

        retryable_statuses = {429, 500, 502, 503, 504}
        last_error: Optional[str] = None

        async with httpx.AsyncClient(timeout=settings.AI_REQUEST_TIMEOUT_SECONDS) as client:
            for attempt in range(3):
                try:
                    resp = await client.post(
                        f"{self.base_url}/chat/completions",
                        headers=self._headers(),
                        json=payload,
                    )
                except httpx.TimeoutException:
                    last_error = "AI provider request timed out."
                    if attempt < 2:
                        await asyncio.sleep(1.5 * (attempt + 1))
                        continue
                    raise HTTPException(
                        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                        detail="The AI model took too long to respond. Please try again.",
                    )
                except httpx.RequestError as exc:
                    last_error = f"Network error contacting OpenRouter: {exc.__class__.__name__}"
                    if attempt < 2:
                        await asyncio.sleep(1.5 * (attempt + 1))
                        continue
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="Unable to reach OpenRouter API. Check network connectivity.",
                    )

                if resp.status_code == 200:
                    data = resp.json()
                    choices = data.get("choices") or []
                    if not choices:
                        raise HTTPException(
                            status_code=status.HTTP_502_BAD_GATEWAY,
                            detail="OpenRouter returned an empty response.",
                        )
                    content = (choices[0].get("message") or {}).get("content") or ""
                    used_model = data.get("model") or model
                    return content, used_model

                # Handle unsupported response_format gracefully
                if resp.status_code == 400 and use_json_mode and "response_format" in resp.text.lower():
                    payload.pop("response_format", None)
                    use_json_mode = False
                    continue

                if resp.status_code in {401, 403}:
                    raise HTTPException(
                        status_code=status.HTTP_502_BAD_GATEWAY,
                        detail="OpenRouter authentication failed. Verify OPENROUTER_API_KEY in backend/.env.",
                    )

                if resp.status_code in retryable_statuses:
                    retry_after = resp.headers.get("retry-after")
                    wait_sec = float(retry_after) if retry_after and retry_after.isdigit() else 2.0 * (attempt + 1)
                    wait_sec = min(wait_sec, 10.0)
                    last_error = f"OpenRouter HTTP {resp.status_code}"
                    if attempt < 2:
                        await asyncio.sleep(wait_sec)
                        continue
                else:
                    last_error = f"OpenRouter returned HTTP {resp.status_code}"
                    break

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI service unavailable ({last_error or 'unknown error'}). Please try again shortly.",
        )

    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        model: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        use_json_mode: bool = False,
    ) -> Tuple[str, str]:
        self._ensure_configured()
        primary = model or self.default_model
        try:
            return await self._post_chat(
                messages=messages,
                model=primary,
                temperature=temperature,
                max_tokens=max_tokens,
                use_json_mode=use_json_mode,
            )
        except HTTPException as exc:
            if (
                exc.status_code in {502, 504}
                and self.fallback_model
                and self.fallback_model != primary
            ):
                logger.warning("Primary model %s failed (%s); retrying fallback %s", primary, exc.detail, self.fallback_model)
                return await self._post_chat(
                    messages=messages,
                    model=self.fallback_model,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    use_json_mode=use_json_mode,
                )
            raise

    @staticmethod
    def extract_json_text(raw: str) -> str:
        """Strip reasoning tags (<think>) and markdown fences, then extract JSON object."""
        text = re.sub(r"<think>[\s\S]*?</think>", "", raw or "", flags=re.IGNORECASE).strip()

        fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, flags=re.IGNORECASE)
        if fence_match:
            text = fence_match.group(1).strip()

        start_obj = text.find("{")
        start_arr = text.find("[")
        if start_obj == -1 and start_arr == -1:
            return text

        if start_arr != -1 and (start_obj == -1 or start_arr < start_obj):
            end_arr = text.rfind("]")
            if end_arr != -1:
                return text[start_arr : end_arr + 1]

        end_obj = text.rfind("}")
        if start_obj != -1 and end_obj != -1:
            return text[start_obj : end_obj + 1]

        return text

    async def structured_completion(
        self,
        system_prompt: str,
        user_prompt: str,
        response_model: Type[T],
        model: Optional[str] = None,
        temperature: float = 0.2,
        max_tokens: int = 4096,
    ) -> Tuple[T, str]:
        """Run completion and validate output strictly against a Pydantic schema."""
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]
        raw, used_model = await self.chat_completion(
            messages=messages,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            use_json_mode=False,
        )

        json_candidate = self.extract_json_text(raw)
        try:
            parsed = json.loads(json_candidate)
            validated = response_model.model_validate(parsed)
            return validated, used_model
        except (json.JSONDecodeError, ValidationError) as err:
            logger.warning("Initial JSON validation failed (%s). Attempting one repair turn.", err)
            repair_messages = [
                {
                    "role": "system",
                    "content": "You are a strict JSON formatter. Output ONLY valid JSON with no markdown, prose, or commentary.",
                },
                {
                    "role": "user",
                    "content": (
                        f"Fix the following output so it is strictly valid JSON matching the required schema.\n"
                        f"Validation error: {str(err)[:500]}\n\n"
                        f"Original output:\n{raw[:12000]}"
                    ),
                },
            ]
            repaired_raw, used_model = await self.chat_completion(
                messages=repair_messages,
                model=used_model,
                temperature=0.0,
                max_tokens=max_tokens,
                use_json_mode=False,
            )
            repaired_candidate = self.extract_json_text(repaired_raw)
            try:
                parsed = json.loads(repaired_candidate)
                validated = response_model.model_validate(parsed)
                return validated, used_model
            except (json.JSONDecodeError, ValidationError) as final_err:
                logger.error("Structured JSON repair failed: %s", final_err)
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="AI returned an invalid structured response. Please retry.",
                ) from final_err


def prepare_document_context(pages: List[dict], max_chars: int = 44000) -> str:
    """Build page-annotated document context within token/char budget."""
    if not pages:
        return ""

    formatted_pages = [
        f"[Page {p.get('page_number', i + 1)} | Section: {p.get('section_title') or 'General'}]\n{p.get('text', '').strip()}"
        for i, p in enumerate(pages)
        if (p.get("text") or "").strip()
    ]
    combined = "\n\n".join(formatted_pages)
    if len(combined) <= max_chars:
        return combined

    # Evenly sample pages across beginning, middle, and end so large docs retain full arc
    per_page_budget = max(450, max_chars // max(1, len(formatted_pages)))
    sampled_parts: List[str] = []
    running = 0
    for block in formatted_pages:
        snippet = block[:per_page_budget]
        if len(block) > per_page_budget:
            snippet += "\n[...truncated for context budget...]"
        if running + len(snippet) > max_chars:
            break
        sampled_parts.append(snippet)
        running += len(snippet) + 2

    return "\n\n".join(sampled_parts)


ai_client = OpenRouterClient()
