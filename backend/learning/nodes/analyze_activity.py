"""
Phase 4 — Activity Analyzer Node
Extracts structured activity information from the learning event.
"""
from __future__ import annotations
import time
from learning.state import LearningState


# Map debugger error categories → concept keys
DEBUGGER_CONCEPT_MAP = {
    "off_by_one":              "boundary_handling",
    "wrong_update":            "binary_search_boundaries",
    "out_of_bounds":           "index_safety",
    "non_progressing":         "binary_search_boundaries",
    "edge_case":               "edge_case_reasoning",
    "null_pointer":            "null_safety",
    "infinite_loop":           "loop_termination",
}


def analyze_activity(state: LearningState) -> LearningState:
    """
    Node 1: Extract and normalise fields from the incoming event.
    Does NOT touch mastery or weakness — only populates analysis slots.
    """
    t0 = time.time()
    ev = state.event

    if ev is None:
        state.graph_trace.append({"node": "analyze_activity", "status": "skipped", "ms": 0})
        return state

    state.activity_type  = ev.event_type
    state.algorithm      = ev.algorithm or "unknown"
    state.pattern        = ev.pattern
    state.difficulty     = ev.difficulty or "medium"
    state.hints_used     = ev.hints_used
    state.outcome        = ev.outcome

    # Resolve concept from error category or directly from event
    if ev.error_category and ev.error_category in DEBUGGER_CONCEPT_MAP:
        state.concept = DEBUGGER_CONCEPT_MAP[ev.error_category]
        state.error_category = ev.error_category
    elif ev.concept:
        state.concept = ev.concept
        state.error_category = ev.error_category

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({"node": "analyze_activity", "status": "ok", "ms": elapsed})
    return state
