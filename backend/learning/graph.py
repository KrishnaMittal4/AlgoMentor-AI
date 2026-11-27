"""
Phase 4 — LangGraph Learning Orchestrator
Main graph definition wiring all learning nodes together.
"""
from __future__ import annotations

import logging
import time
from typing import Any, Dict

from langgraph.graph import StateGraph, END

from learning.state import LearningState, LearningEvent
from learning.store import learning_store
from learning.nodes.analyze_activity import analyze_activity
from learning.nodes.detect_weakness import detect_weakness
from learning.nodes.update_mastery import update_mastery
from learning.nodes.recommend import recommend
from learning.nodes.revision import revision_planner
from learning.nodes.teaching import generate_teaching_intervention

logger = logging.getLogger("algomentor.graph")


# ---------------------------------------------------------------------------
# Conditional edge — does learner need an intervention?
# ---------------------------------------------------------------------------

def _intervention_router(state: LearningState) -> str:
    return "teaching" if state.needs_intervention else "recommend"


# ---------------------------------------------------------------------------
# Build the graph
# ---------------------------------------------------------------------------

def build_learning_graph() -> Any:
    """Construct and compile the LangGraph learning workflow."""

    # StateGraph expects a dict or TypedDict; we wrap LearningState as a dict
    # and use a simple dict-based state channel.
    builder = StateGraph(dict)

    # Register nodes (each receives dict, returns dict)
    def _wrap(fn):
        def _node(state_dict: dict) -> dict:
            state = LearningState(**state_dict)
            updated = fn(state)
            return updated.dict()
        return _node

    builder.add_node("analyze_activity",           _wrap(analyze_activity))
    builder.add_node("detect_weakness",            _wrap(detect_weakness))
    builder.add_node("update_mastery",             _wrap(update_mastery))
    builder.add_node("teaching",                   _wrap(generate_teaching_intervention))
    builder.add_node("recommend",                  _wrap(recommend))
    builder.add_node("revision_planner",           _wrap(revision_planner))

    # Edges
    builder.set_entry_point("analyze_activity")
    builder.add_edge("analyze_activity", "detect_weakness")
    builder.add_edge("detect_weakness",  "update_mastery")
    builder.add_conditional_edges(
        "update_mastery",
        lambda s: _intervention_router(LearningState(**s)),
        {"teaching": "teaching", "recommend": "recommend"},
    )
    builder.add_edge("teaching",         "recommend")
    builder.add_edge("recommend",        "revision_planner")
    builder.add_edge("revision_planner", END)

    return builder.compile()


# Compile once at import time
_graph = build_learning_graph()


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def run_learning_graph(event: LearningEvent) -> LearningState:
    """
    Run the full LangGraph workflow for one learning event.
    Persists the event, runs the graph, persists recommendations.
    Returns the final LearningState.
    """
    t0 = time.time()

    # Persist the raw event first
    learning_store.append_event(event.dict())
    learning_store.append_activity({
        "event_type": event.event_type,
        "algorithm": event.algorithm,
        "pattern": event.pattern,
        "outcome": event.outcome,
        "source_feature": event.source_feature,
    })

    # Build initial state dict
    initial: Dict[str, Any] = LearningState(
        session_id=event.session_id or "anonymous",
        event=event,
    ).dict()

    # Execute graph
    try:
        result_dict = _graph.invoke(initial)
        final_state = LearningState(**result_dict)
    except Exception as e:
        logger.error(f"LangGraph execution error: {e}", exc_info=True)
        # Deterministic fallback — return partial state without crashing
        final_state = LearningState(session_id=event.session_id or "anonymous", event=event)
        final_state.graph_trace.append({"node": "graph_error", "error": str(e)})

    # Persist recommendations for later retrieval
    learning_store.save_recommendations([r.dict() for r in final_state.recommendations])

    total_ms = round((time.time() - t0) * 1000, 1)
    logger.info(f"LangGraph completed in {total_ms}ms | event={event.event_type} | algo={event.algorithm}")

    return final_state
