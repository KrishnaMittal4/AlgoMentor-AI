"""
Phase 4 — Recommendation Engine Node
Deterministic priority scoring — no LLM.
"""
from __future__ import annotations
import time
from typing import Dict, List
from learning.state import LearningState, Recommendation
from learning.store import learning_store


# Weights for recommendation scoring
W_MASTERY_GAP   = 0.40
W_WEAKNESS      = 0.30
W_FAILURE       = 0.20
W_HINTS         = 0.10

MASTERY_CEILING = 85.0   # above this, don't aggressively recommend


def _mastery_gap_score(mastery_pct: float) -> float:
    """Higher gap → higher score. Clipped to 0-1."""
    return max(0.0, min(1.0, (MASTERY_CEILING - mastery_pct) / MASTERY_CEILING))


def _weakness_score(weaknesses, key: str) -> float:
    """Score based on severity of matching weaknesses."""
    severity_map = {"high": 1.0, "medium": 0.6, "low": 0.3}
    total = 0.0
    for w in weaknesses:
        if key in (w.related_algorithm or "", w.related_pattern or "", w.related_concept or ""):
            total += severity_map.get(w.severity, 0.0)
    return min(1.0, total)


def _failure_score(events: List[Dict], algorithm: str) -> float:
    """Count recent failures for this algorithm."""
    fail_types = {"PRACTICE_FAILURE", "PREDICTION_INCORRECT", "DEBUGGING_ERROR", "EDGE_CASE_FAILURE"}
    recent = [e for e in events[-30:] if e.get("algorithm") == algorithm and e.get("event_type") in fail_types]
    return min(1.0, len(recent) / 5.0)


def recommend(state: LearningState) -> LearningState:
    """
    Node: Rank items by priority score and populate state.recommendations.
    """
    t0 = time.time()
    mastery = state.updated_mastery or learning_store.get_mastery()
    weaknesses = state.detected_weaknesses
    events = learning_store.get_events()

    recs: List[Recommendation] = []

    # Candidates: all tracked algorithms + patterns
    algo_keys  = [(k, v) for k, v in mastery.items() if k.startswith("algo:")]
    pat_keys   = [(k, v) for k, v in mastery.items() if k.startswith("pattern:")]

    for key, value in algo_keys + pat_keys:
        is_algo = key.startswith("algo:")
        name = key.split(":", 1)[1]
        mastery_pct = value

        if mastery_pct >= MASTERY_CEILING:
            continue   # already strong

        gap_score   = _mastery_gap_score(mastery_pct)
        weak_score  = _weakness_score(weaknesses, name)
        fail_score  = _failure_score(events, name) if is_algo else 0.0
        hint_score  = min(1.0, state.hints_used / 5.0) if state.algorithm == name else 0.0

        priority = (
            W_MASTERY_GAP * gap_score
          + W_WEAKNESS    * weak_score
          + W_FAILURE     * fail_score
          + W_HINTS       * hint_score
        )

        reasons: List[str] = []
        if gap_score > 0.3:
            reasons.append(f"Mastery at {mastery_pct:.0f}% — below target")
        if weak_score > 0.3:
            reasons.append("Recurring weakness detected")
        if fail_score > 0.2:
            reasons.append("Recent failed attempts")
        if hint_score > 0.2:
            reasons.append("Needed hints recently")
        if not reasons:
            reasons.append("Due for review")

        rec = Recommendation(
            algorithm=name if is_algo else None,
            pattern=name if not is_algo else None,
            activity_type="practice" if mastery_pct < 60 else "review",
            difficulty="easy" if mastery_pct < 40 else "medium",
            priority_score=round(priority, 3),
            reasons=reasons,
            mastery_snapshot=mastery_pct,
        )
        recs.append(rec)

    # Sort by priority descending, return top 5
    recs.sort(key=lambda r: r.priority_score, reverse=True)
    state.recommendations = recs[:5]

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({"node": "recommend", "status": "ok", "ms": elapsed, "count": len(state.recommendations)})
    return state
