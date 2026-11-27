"""
Phase 2 / Phase 4 — Adaptive Recommendation Engine Node
Deterministic priority scoring with multi-factor ranking:
Mastery Gap + Weakness Severity + Failure Frequency + Hint Penalty - Recently Solved Penalty.
Includes Cold-Start diagnostic defaults and machine-readable explanations.
No LLM involved.
"""
from __future__ import annotations
import time
from typing import Dict, List, Any
from learning.state import LearningState, Recommendation
from learning.store import learning_store


# Weights for recommendation scoring
W_MASTERY_GAP   = 0.35
W_WEAKNESS      = 0.30
W_FAILURE       = 0.20
W_HINTS         = 0.15

MASTERY_CEILING = 85.0   # above this, don't aggressively recommend

# Cold-start diagnostic curriculum for new learners
COLD_START_RECOMMENDATIONS = [
    {
        "algorithm": "binary_search",
        "pattern": "Binary Search",
        "activity_type": "practice",
        "difficulty": "easy",
        "priority_score": 0.95,
        "reasons": ["Diagnostic Assessment: Establish baseline for search and boundary handling"],
        "mastery_snapshot": 50.0,
    },
    {
        "algorithm": "two_sum_sorted",
        "pattern": "Two Pointers",
        "activity_type": "practice",
        "difficulty": "easy",
        "priority_score": 0.90,
        "reasons": ["Diagnostic Assessment: Two Pointers opposite-direction traversal"],
        "mastery_snapshot": 50.0,
    },
    {
        "algorithm": "max_subarray_sum",
        "pattern": "Sliding Window",
        "activity_type": "practice",
        "difficulty": "medium",
        "priority_score": 0.85,
        "reasons": ["Diagnostic Assessment: Sliding Window state expansion and shrink invariant"],
        "mastery_snapshot": 50.0,
    },
]


def _mastery_gap_score(mastery_pct: float) -> float:
    """Higher gap → higher score. Clipped to 0-1."""
    return max(0.0, min(1.0, (MASTERY_CEILING - mastery_pct) / MASTERY_CEILING))


def _weakness_score(weaknesses, key: str, mistakes: List[Dict[str, Any]]) -> float:
    """Score based on severity of matching weaknesses and chronic mistakes."""
    severity_map = {"high": 1.0, "medium": 0.6, "low": 0.3}
    total = 0.0
    for w in weaknesses:
        if key in (w.related_algorithm or "", w.related_pattern or "", w.related_concept or ""):
            total += severity_map.get(w.severity, 0.0)
    for m in mistakes:
        if key.lower() in (m.get("topic", "").lower(), m.get("pattern", "").lower()):
            total += severity_map.get(m.get("severity", "low"), 0.2)
    return min(1.0, total)


def _failure_score(events: List[Dict[str, Any]], algorithm: str) -> float:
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
    mistakes = learning_store.get_mistakes()
    attempts = learning_store.get_attempts(limit=20)

    # Recently successfully solved algorithms (within last 5 attempts with no hints)
    recently_solved = {
        a.get("problem_id") or a.get("problem_title")
        for a in attempts[-5:]
        if a.get("status") == "passed" and a.get("hints_used", 0) == 0
    }

    recs: List[Recommendation] = []

    # Candidates: all tracked algorithms + patterns
    algo_keys  = [(k, v) for k, v in mastery.items() if k.startswith("algo:")]
    pat_keys   = [(k, v) for k, v in mastery.items() if k.startswith("pattern:")]

    # If completely cold start (no attempts or mastery recorded yet)
    if not algo_keys and not pat_keys and not attempts:
        for c in COLD_START_RECOMMENDATIONS:
            recs.append(Recommendation(**c))
        state.recommendations = recs
        state.graph_trace.append({"node": "recommend", "status": "cold_start", "count": len(recs)})
        return state

    for key, value in algo_keys + pat_keys:
        is_algo = key.startswith("algo:")
        name = key.split(":", 1)[1]
        mastery_pct = value

        if mastery_pct >= MASTERY_CEILING:
            continue   # already strong

        gap_score   = _mastery_gap_score(mastery_pct)
        weak_score  = _weakness_score(weaknesses, name, mistakes)
        fail_score  = _failure_score(events, name) if is_algo else 0.0
        hint_score  = min(1.0, state.hints_used / 5.0) if state.algorithm == name else 0.0

        priority = (
            W_MASTERY_GAP * gap_score
          + W_WEAKNESS    * weak_score
          + W_FAILURE     * fail_score
          + W_HINTS       * hint_score
        )

        # Apply slight penalty if recently passed independently to encourage topic diversity
        if name in recently_solved:
            priority = max(0.1, priority - 0.25)

        reasons: List[str] = []
        matching_mistakes = [
            m for m in mistakes
            if name.lower() in (m.get("topic", "").lower(), m.get("pattern", "").lower())
        ]
        if matching_mistakes:
            top_m = matching_mistakes[0]
            reasons.append(f"Targets recurring {top_m.get('title') or top_m.get('mistake_key')} issue")
        if gap_score > 0.3:
            reasons.append(f"Mastery at {mastery_pct:.0f}% — below target")
        if weak_score > 0.3 and not matching_mistakes:
            reasons.append("Recurring weakness detected")
        if fail_score > 0.2:
            reasons.append("Recent failed attempts")
        if hint_score > 0.2:
            reasons.append("Needed hints recently")
        if not reasons:
            reasons.append("Scheduled for spaced practice")

        rec = Recommendation(
            algorithm=name if is_algo else None,
            pattern=name if not is_algo else None,
            activity_type="practice" if mastery_pct < 60 else "review",
            difficulty="easy" if mastery_pct < 40 else ("medium" if mastery_pct < 75 else "hard"),
            priority_score=round(priority, 3),
            reasons=reasons,
            mastery_snapshot=mastery_pct,
        )
        recs.append(rec)

    # If we had very few items, backfill with top cold-start items not yet mastered
    if len(recs) < 3:
        for c in COLD_START_RECOMMENDATIONS:
            if not any(r.algorithm == c["algorithm"] or r.pattern == c["pattern"] for r in recs):
                recs.append(Recommendation(**c))

    # Sort by priority descending, return top 5
    recs.sort(key=lambda r: r.priority_score, reverse=True)
    state.recommendations = recs[:5]

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({"node": "recommend", "status": "ok", "ms": elapsed, "count": len(state.recommendations)})
    return state
