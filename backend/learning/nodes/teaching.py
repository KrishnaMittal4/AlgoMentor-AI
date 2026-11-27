"""
Phase 4 — Teaching Intervention Node
Uses Gemini/Groq to generate personalized, concise teaching text.
Falls back gracefully when AI is unavailable.
"""
from __future__ import annotations
import asyncio
import logging
import time

import httpx

from core.config import settings
from learning.state import LearningState, TeachingIntervention

logger = logging.getLogger("algomentor.teaching")
TIMEOUT = httpx.Timeout(connect=2.0, read=8.0, write=4.0, pool=2.0)


async def _gemini_intervention(prompt: str) -> str | None:
    key = (settings.GEMINI_API_KEY or "").strip()
    if not key:
        return None
    model = settings.GEMINI_MODEL or "gemini-1.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.5, "maxOutputTokens": 300},
    }
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            res = await client.post(f"{url}?key={key}", json=payload,
                                    headers={"Content-Type": "application/json"})
            if res.status_code == 200:
                data = res.json()
                parts = data["candidates"][0]["content"]["parts"]
                return parts[0].get("text", "").strip()
    except Exception as e:
        logger.warning(f"Gemini teaching error: {e}")
    return None


async def _groq_intervention(prompt: str) -> str | None:
    key = (settings.GROQ_API_KEY or "").strip()
    if not key:
        return None
    model = settings.GROQ_MODEL or "llama-3.1-8b-instant"
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            res = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": "You are AlgoMentor, a Socratic DSA tutor. Be concise and encouraging."},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.4,
                    "max_tokens": 200,
                },
                headers={"Authorization": f"Bearer {key}"},
            )
            if res.status_code == 200:
                return res.json()["choices"][0]["message"]["content"].strip()
    except Exception as e:
        logger.warning(f"Groq teaching error: {e}")
    return None


def _build_prompt(state: LearningState) -> str:
    weaknesses = [w.weakness_type for w in state.detected_weaknesses[:3]]
    return (
        f"The student is struggling with {state.algorithm}. "
        f"Detected weaknesses: {', '.join(weaknesses) or 'general understanding'}. "
        f"Concept area: {state.concept or 'general'}. "
        "In 2-3 sentences, give a focused Socratic hint that helps them discover the correct mental model. "
        "End with one guiding question. Do not give away the answer."
    )


def generate_teaching_intervention(state: LearningState) -> LearningState:
    """
    Node (conditional branch — YES path): Generate AI teaching intervention.
    Deterministic fallback if AI unavailable.
    """
    t0 = time.time()

    prompt = _build_prompt(state)

    # Try AI providers (run async from sync node)
    text: str | None = None
    provider = "none"
    try:
        loop = asyncio.new_event_loop()
        text = loop.run_until_complete(asyncio.wait_for(_gemini_intervention(prompt), timeout=4.0))
        if text:
            provider = "gemini"
        else:
            text = loop.run_until_complete(asyncio.wait_for(_groq_intervention(prompt), timeout=4.0))
            if text:
                provider = "groq"
        loop.close()
    except Exception as e:
        logger.warning(f"Teaching intervention AI error: {e}")

    # Deterministic fallback
    if not text:
        algo = state.algorithm.replace("_", " ").title()
        concept = state.concept or "this concept"
        text = (
            f"Let's revisit {algo}. Think carefully about how {concept} affects the loop boundaries. "
            "What is the invariant you need to maintain at each step?"
        )
        provider = "deterministic_fallback"

    state.teaching_intervention = TeachingIntervention(
        trigger="weakness" if state.detected_weaknesses else "low_mastery",
        algorithm=state.algorithm,
        concept=state.concept,
        message=text,
        provider_used=provider,
    )

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({"node": "teaching_intervention", "status": "ok", "ms": elapsed, "provider": provider})
    return state
