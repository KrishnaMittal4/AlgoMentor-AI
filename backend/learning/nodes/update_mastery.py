"""
Phase 4 — BKT Mastery Update Node
Deterministic: extends the existing BKT implementation to track
algorithm, pattern, and concept mastery separately.
No LLM involved.
"""
from __future__ import annotations
import time
from learning.state import LearningState
from learning.store import learning_store

# BKT hyper-parameters (same as existing progress_service)
P_T = 0.15   # learning transition rate
P_G = 0.20   # guess probability
P_S = 0.10   # slip probability


def _bkt_update(current_pct: float, correct: bool) -> float:
    """
    Bayesian Knowledge Tracing posterior update.
    current_pct: 0.0 – 100.0
    Returns updated value in same range.
    """
    p_l = max(0.05, min(0.99, current_pct / 100.0))
    if correct:
        num = p_l * (1.0 - P_S)
        den = num + (1.0 - p_l) * P_G
        p_post = num / den if den > 0 else p_l
        p_new = p_post + (1.0 - p_post) * P_T
    else:
        num = p_l * P_S
        den = num + (1.0 - p_l) * (1.0 - P_G)
        p_post = num / den if den > 0 else p_l
        p_new = p_post + (1.0 - p_post) * (P_T * 0.4)
    return round(max(0.0, min(100.0, p_new * 100.0)), 2)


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
    Node 3: Apply BKT updates to algorithm / pattern / concept mastery tracks.
    Loads current mastery from store, updates, persists, and writes to state.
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

    # Load current mastery from store
    current = learning_store.get_mastery()
    state.current_mastery = dict(current)
    updates: dict = {}

    # --- Algorithm mastery ---
    algo_key = f"algo:{state.algorithm}"
    algo_before = current.get(algo_key, 50.0)
    algo_after = _bkt_update(algo_before, correct)
    updates[algo_key] = algo_after

    # --- Pattern mastery ---
    if state.pattern:
        pat_key = f"pattern:{state.pattern}"
        pat_before = current.get(pat_key, 50.0)
        pat_after = _bkt_update(pat_before, correct)
        updates[pat_key] = pat_after

    # --- Concept mastery ---
    if state.concept:
        con_key = f"concept:{state.concept}"
        con_before = current.get(con_key, 50.0)
        con_after = _bkt_update(con_before, correct)
        updates[con_key] = con_after

    # Persist
    learning_store.save_mastery(updates)
    state.updated_mastery = {**current, **updates}

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({
        "node": "update_mastery",
        "status": "ok",
        "ms": elapsed,
        "updates": updates,
    })
    return state
