"""
Phase 2 / Phase 4 — BKT Mastery Update Node
Deterministic: extends BKT to track topic, pattern, and concept mastery separately
with assistance/hint weighting, confidence levels, and structured profile persistence.
No LLM involved.
"""
from __future__ import annotations
import time
from datetime import datetime
from learning.state import LearningState
from learning.store import learning_store
from learning.bkt import calculate_bkt_posterior, get_confidence_level


def _bkt_update(current_pct: float, correct: bool) -> float:
    """Backward compatibility alias for Phase 4 tests."""
    return calculate_bkt_posterior(current_pct, is_correct=correct)


# Which event types map to a "correct" BKT signal
SUCCESS_EVENTS = {
    "PRACTICE_SUCCESS",
    "PREDICTION_CORRECT",
    "PATTERN_CORRECT",
    "ALGORITHM_COMPLETED",
    "QUIZ_CORRECT",
}

FAILURE_EVENTS = {
    "PRACTICE_FAILURE",
    "PREDICTION_INCORRECT",
    "PATTERN_INCORRECT",
    "DEBUGGING_ERROR",
    "EDGE_CASE_FAILURE",
    "COMPLEXITY_MISUNDERSTANDING",
    "QUIZ_INCORRECT",
}


def update_mastery(state: LearningState) -> LearningState:
    """
    Node 3: Apply BKT updates to algorithm / topic / pattern / concept mastery tracks.
    Loads current mastery and structured profiles from store, updates with hint discounting,
    persists, and writes back to state.
    """
    t0 = time.time()
    ev = state.event
    if ev is None:
        state.graph_trace.append({"node": "update_mastery", "status": "skipped", "ms": 0})
        return state

    # Determine correct/incorrect signal
    ev_type = ev.event_type
    if ev_type in SUCCESS_EVENTS:
        correct = True
    elif ev_type in FAILURE_EVENTS:
        correct = False
    else:
        # Neutral events (HINT_USED, etc.) — no BKT update
        state.graph_trace.append({"node": "update_mastery", "status": "neutral_event", "ms": 0})
        return state

    hints_used = getattr(ev, "hints_used", 0) or 0
    now = datetime.utcnow().isoformat()

    # Load current raw mastery map & structured profiles
    current = learning_store.get_mastery()
    topic_profiles = learning_store.get_topic_profiles()
    pattern_profiles = learning_store.get_pattern_profiles()

    state.current_mastery = dict(current)
    updates: dict = {}

    # --- Algorithm / Topic mastery ---
    algo = state.algorithm or "general_dsa"
    algo_key = f"algo:{algo}"
    algo_before = current.get(algo_key, 50.0)
    algo_after = calculate_bkt_posterior(algo_before, correct, hints_used=hints_used)
    updates[algo_key] = algo_after

    # Update structured topic profile
    topic_data = topic_profiles.get(algo, {
        "name": algo,
        "mastery_score": algo_before,
        "attempts_count": 0,
        "independent_solves": 0,
        "hinted_solves": 0,
        "confidence_level": "not_assessed",
    })
    topic_data["mastery_score"] = algo_after
    topic_data["attempts_count"] = topic_data.get("attempts_count", 0) + 1
    if correct:
        if hints_used == 0:
            topic_data["independent_solves"] = topic_data.get("independent_solves", 0) + 1
        else:
            topic_data["hinted_solves"] = topic_data.get("hinted_solves", 0) + 1
    topic_data["confidence_level"] = get_confidence_level(topic_data["attempts_count"])
    topic_data["last_assessed_at"] = now
    topic_profiles[algo] = topic_data

    # --- Pattern mastery ---
    if state.pattern:
        pat = state.pattern
        pat_key = f"pattern:{pat}"
        pat_before = current.get(pat_key, 50.0)
        pat_after = calculate_bkt_posterior(pat_before, correct, hints_used=hints_used)
        updates[pat_key] = pat_after

        pat_data = pattern_profiles.get(pat, {
            "name": pat,
            "mastery_score": pat_before,
            "attempts_count": 0,
            "confidence_level": "not_assessed",
        })
        pat_data["mastery_score"] = pat_after
        pat_data["attempts_count"] = pat_data.get("attempts_count", 0) + 1
        pat_data["confidence_level"] = get_confidence_level(pat_data["attempts_count"])
        pat_data["last_assessed_at"] = now
        pattern_profiles[pat] = pat_data

    # --- Concept mastery ---
    if state.concept:
        con_key = f"concept:{state.concept}"
        con_before = current.get(con_key, 50.0)
        con_after = calculate_bkt_posterior(con_before, correct, hints_used=hints_used)
        updates[con_key] = con_after

    # Persist all updates
    learning_store.save_mastery(updates)
    learning_store.save_topic_profiles(topic_profiles)
    learning_store.save_pattern_profiles(pattern_profiles)

    state.updated_mastery = {**current, **updates}

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({
        "node": "update_mastery",
        "status": "ok",
        "ms": elapsed,
        "updates": updates,
    })
    return state
