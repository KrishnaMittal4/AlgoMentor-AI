"""
Personalized NLP Feedback & 5-Level Progressive Hint Engine.
Combines intent, error classification, complexity analysis, RAG context,
and LangGraph learning history without spoiling answers prematurely.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from learning.store import learning_store
from services.error_classifier import classify_error
from services.nlp_service import classify_intent, explain_complexity_nl
from services.pattern_ml import pattern_ml_classifier
from services.rag_service import rag_service


HINT_LEVEL_LABELS = {
    1: "Conceptual Hint",
    2: "Algorithm / Pattern Hint",
    3: "Pseudocode Hint",
    4: "Detailed Guidance",
    5: "Full Solution (Explicitly Requested)",
}


def generate_progressive_hint(
    algorithm: str,
    pattern: Optional[str] = None,
    hint_level: int = 1,
    code: Optional[str] = None,
    error_message: Optional[str] = None,
    reveal_solution: bool = False,
) -> Dict[str, Any]:
    """
    Generate progressive hints (Levels 1-5).
    Never exposes Level 5 full solution unless hint_level == 5 and reveal_solution is True.
    """
    level = max(1, min(5, hint_level))
    if level == 5 and not reveal_solution:
        level = 4

    algo_clean = algorithm.replace("_", " ").title()
    pat = pattern or algo_clean
    retrieved = rag_service.retrieve(f"{algo_clean} {pat} {error_message or ''}", top_k=1)
    rag_tip = retrieved[0]["content"] if retrieved else f"Maintain the core {pat} invariant at every step."

    if level == 1:
        hint = f"Think about the core property of {algo_clean}: what invariant must stay true before and after each iteration?"
    elif level == 2:
        hint = f"Pattern clue ({pat}): {rag_tip}"
    elif level == 3:
        hint = (
            f"Pseudocode outline for {algo_clean}:\n"
            "1. Initialize pointers/state and guard empty or size-1 inputs.\n"
            "2. Loop while the invariant holds, updating state strictly toward termination.\n"
            "3. Return or mutate the target structure once the condition completes."
        )
    elif level == 4:
        err_info = classify_error(error_message=error_message, code=code) if (error_message or code) else None
        extra = f" Watch out for {err_info['error_type']}: {err_info['beginner_breakdown']['hint']}" if err_info else ""
        hint = f"Detailed guidance for {algo_clean}: {rag_tip}{extra}"
    else:
        hint = (
            f"Full solution guidance for {algo_clean} ({pat}): Ensure base/edge cases are checked first, "
            f"apply the {pat} update rule cleanly, and verify on 1-element and duplicate inputs."
        )

    return {
        "hint_level": level,
        "level_label": HINT_LEVEL_LABELS[level],
        "hint": hint,
        "can_escalate": level < 5,
        "next_level": min(5, level + 1),
    }


def generate_personalized_feedback(
    question: Optional[str] = None,
    code: Optional[str] = None,
    language: str = "python",
    algorithm: Optional[str] = None,
    verdict: Optional[str] = None,
    error_message: Optional[str] = None,
    diagnostics: Optional[List[str]] = None,
    hint_level: int = 1,
    difficulty: str = "medium",
) -> Dict[str, Any]:
    """Build structured, teaching-first feedback from all NLP & execution signals."""
    intent_info = classify_intent(question or verdict or "debug code")
    complexity_info = explain_complexity_nl(code or "", language=language) if code else None
    err_info = (
        classify_error(error_message=error_message, code=code, verdict=verdict, diagnostics=diagnostics)
        if (error_message or diagnostics or (verdict and verdict not in ("Accepted", "Executed")))
        else None
    )

    pattern_info = None
    if question or code:
        pattern_info = pattern_ml_classifier.predict(f"{question or ''} {algorithm or ''}")

    weaknesses = learning_store.get_weaknesses()
    mastery = learning_store.get_mastery()

    strengths: List[str] = []
    mistakes: List[str] = []

    if verdict in ("Accepted", "Executed"):
        strengths.append("Your implementation passed execution cleanly.")
    if complexity_info and complexity_info["time_complexity"] in ("O(1)", "O(log n)", "O(n)"):
        strengths.append(f"Efficient {complexity_info['time_complexity']} time structure.")
    if code and len(code.strip()) > 0 and not err_info:
        strengths.append("Clean syntax and valid execution flow.")

    if err_info:
        mistakes.append(f"{err_info['error_type']}: {err_info['explanation']}")
    for w in weaknesses[:2]:
        mistakes.append(f"Recurring weakness: {w.get('weakness_type', '').replace('_', ' ')} ({w.get('frequency', 1)}x)")

    hint_obj = generate_progressive_hint(
        algorithm=algorithm or (pattern_info["recommended_pattern"] if pattern_info else "algorithm"),
        pattern=pattern_info["recommended_pattern"] if pattern_info else None,
        hint_level=hint_level,
        code=code,
        error_message=error_message,
    )

    # Pick weakest topic or current algorithm for next_step
    weakest_key = min(mastery.items(), key=lambda x: x[1])[0] if mastery else None
    recommended_topic = (
        weakest_key.split(":", 1)[1].replace("_", " ").title()
        if weakest_key
        else (pattern_info["recommended_pattern"] if pattern_info else "Binary Search")
    )

    explanation = (
        err_info["beginner_breakdown"]["why_this_happens"]
        if err_info
        else (complexity_info["explanation"] if complexity_info else hint_obj["hint"])
    )

    next_step = (
        err_info["suggested_action"]
        if err_info
        else f"Try a { 'medium' if difficulty == 'easy' else 'hard' } {recommended_topic} challenge next."
    )

    voice_summary = (
        f"{err_info['error_type']} detected. {err_info['beginner_breakdown']['hint']}"
        if err_info
        else f"Great work! {complexity_info['explanation'] if complexity_info else next_step}"
    )

    return {
        "intent": intent_info,
        "strengths": strengths or ["You are actively testing and iterating on your solution."],
        "mistakes": mistakes,
        "error_classification": err_info,
        "complexity_explanation": complexity_info,
        "pattern_clues": pattern_info,
        "explanation": explanation,
        "hint": hint_obj["hint"],
        "hint_level": hint_obj["hint_level"],
        "next_step": next_step,
        "recommended_topic": recommended_topic,
        "voice_summary": voice_summary,
    }
