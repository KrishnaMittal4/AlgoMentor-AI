"""
Phase 4 — Weakness Detector Node
Deterministic: inspects historical events to find recurring failure patterns.
No LLM involved.
"""
from __future__ import annotations
import time
from typing import List, Dict, Any
from learning.state import LearningState, Weakness
from learning.store import learning_store


# Minimum occurrences to declare a weakness
WEAKNESS_THRESHOLD = {
    "low":    2,   # 2+ similar failures
    "medium": 3,
    "high":   4,
}

# Event types that count as failures
FAILURE_EVENTS = {
    "PRACTICE_FAILURE",
    "PREDICTION_INCORRECT",
    "PATTERN_INCORRECT",
    "DEBUGGING_ERROR",
    "EDGE_CASE_FAILURE",
    "COMPLEXITY_MISUNDERSTANDING",
    "QUIZ_INCORRECT",
}


def _severity(count: int) -> str:
    if count >= WEAKNESS_THRESHOLD["high"]:
        return "high"
    if count >= WEAKNESS_THRESHOLD["medium"]:
        return "medium"
    return "low"


def detect_weakness(state: LearningState) -> LearningState:
    """
    Node 2: Scan stored learning events for recurring failure patterns.
    Updates state.detected_weaknesses and state.needs_intervention.
    """
    t0 = time.time()
    all_events: List[Dict[str, Any]] = learning_store.get_events()
    weaknesses: List[Weakness] = []

    # --- Bucket failures by (concept, algorithm, pattern) ---
    concept_counts: Dict[str, List[str]] = {}
    algorithm_counts: Dict[str, List[str]] = {}
    pattern_counts: Dict[str, List[str]] = {}

    for ev_dict in all_events:
        ev_type = ev_dict.get("event_type", "")
        if ev_type not in FAILURE_EVENTS:
            continue

        ts = ev_dict.get("timestamp", "")

        if ev_dict.get("concept"):
            c = ev_dict["concept"]
            concept_counts.setdefault(c, []).append(ts)

        if ev_dict.get("algorithm"):
            a = ev_dict["algorithm"]
            algorithm_counts.setdefault(a, []).append(ts)

        if ev_dict.get("pattern"):
            p = ev_dict["pattern"]
            pattern_counts.setdefault(p, []).append(ts)

    # Build Weakness objects for anything crossing the minimum threshold (2)
    min_threshold = WEAKNESS_THRESHOLD["low"]

    for concept, timestamps in concept_counts.items():
        if len(timestamps) >= min_threshold:
            w = Weakness(
                weakness_type=concept,
                related_concept=concept,
                frequency=len(timestamps),
                severity=_severity(len(timestamps)),
                last_occurrence=max(timestamps),
            )
            weaknesses.append(w)

    for algo, timestamps in algorithm_counts.items():
        if len(timestamps) >= min_threshold:
            w = Weakness(
                weakness_type=f"{algo}_failures",
                related_algorithm=algo,
                frequency=len(timestamps),
                severity=_severity(len(timestamps)),
                last_occurrence=max(timestamps),
            )
            weaknesses.append(w)

    for pattern, timestamps in pattern_counts.items():
        if len(timestamps) >= min_threshold:
            w = Weakness(
                weakness_type=f"{pattern.lower().replace(' ', '_')}_pattern",
                related_pattern=pattern,
                frequency=len(timestamps),
                severity=_severity(len(timestamps)),
                last_occurrence=max(timestamps),
            )
            weaknesses.append(w)

    # Persist weaknesses
    state.detected_weaknesses = weaknesses
    learning_store.save_weaknesses(weaknesses)

    # Decide if intervention is needed: any high/medium weakness or repeated hints
    high_or_medium = any(w.severity in ("high", "medium") for w in weaknesses)
    repeated_hints = state.hints_used >= 3
    state.needs_intervention = high_or_medium or repeated_hints

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({
        "node": "detect_weakness",
        "status": "ok",
        "ms": elapsed,
        "weaknesses_found": len(weaknesses),
        "needs_intervention": state.needs_intervention,
    })
    return state
