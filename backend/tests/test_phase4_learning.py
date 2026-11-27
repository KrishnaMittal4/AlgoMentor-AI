"""
Phase 4 — Learning System Tests
Tests all 15 required Phase 4 scenarios plus preserves existing Phase 1/2/3 tests.
"""
from __future__ import annotations

import sys
import os
import json
import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
from main import app
from learning.state import LearningEvent
from learning.graph import run_learning_graph
from learning.store import learning_store
from learning.nodes.update_mastery import _bkt_update
from learning.nodes.detect_weakness import WEAKNESS_THRESHOLD

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_store():
    """Isolate each test with a clean store."""
    learning_store.reset()
    yield
    learning_store.reset()


# ============================================================
# 1. Practice success increases relevant mastery
# ============================================================
def test_practice_success_increases_mastery():
    event = LearningEvent(
        event_type="PRACTICE_SUCCESS",
        algorithm="binary_search",
        pattern="Binary Search",
        difficulty="medium",
        outcome="success",
    )
    state = run_learning_graph(event)
    algo_key = "algo:binary_search"
    # Should have gone up from default 50
    assert state.updated_mastery.get(algo_key, 0) > 50.0


# ============================================================
# 2. Failure does NOT produce a success update
# ============================================================
def test_practice_failure_does_not_increase_mastery():
    # Seed a known mastery
    learning_store.save_mastery({"algo:bubble_sort": 70.0})
    event = LearningEvent(
        event_type="PRACTICE_FAILURE",
        algorithm="bubble_sort",
        difficulty="medium",
        outcome="failure",
    )
    state = run_learning_graph(event)
    algo_key = "algo:bubble_sort"
    before = 70.0
    after  = state.updated_mastery.get(algo_key, before)
    assert after <= before, f"Expected mastery to stay or decrease on failure, got {before}→{after}"


# ============================================================
# 3. Repeated debugging errors create a weakness
# ============================================================
def test_repeated_debugging_errors_create_weakness():
    for _ in range(3):
        event = LearningEvent(
            event_type="DEBUGGING_ERROR",
            algorithm="binary_search",
            concept="boundary_handling",
            error_category="off_by_one",
            outcome="failure",
        )
        run_learning_graph(event)

    weaknesses = learning_store.get_weaknesses()
    types = [w["weakness_type"] for w in weaknesses]
    assert any("boundary" in t or "binary_search" in t for t in types), \
        f"Expected boundary/binary_search weakness, got: {types}"


# ============================================================
# 4. Single minor error does NOT create a severe weakness
# ============================================================
def test_single_error_does_not_create_severe_weakness():
    event = LearningEvent(
        event_type="DEBUGGING_ERROR",
        algorithm="binary_search",
        concept="boundary_handling",
        error_category="off_by_one",
        outcome="failure",
    )
    run_learning_graph(event)

    weaknesses = learning_store.get_weaknesses()
    for w in weaknesses:
        assert w.get("severity") != "high", \
            f"Single error should not be high severity: {w}"


# ============================================================
# 5. Low mastery raises recommendation priority
# ============================================================
def test_low_mastery_raises_recommendation_priority():
    learning_store.save_mastery({"algo:dynamic_programming": 20.0})
    # Trigger a neutral event to build recs
    event = LearningEvent(
        event_type="PRACTICE_FAILURE",
        algorithm="dynamic_programming",
        outcome="failure",
    )
    state = run_learning_graph(event)
    algo_names = [r.algorithm for r in state.recommendations if r.algorithm]
    assert "dynamic_programming" in algo_names, \
        f"Dynamic programming should be recommended. Got: {algo_names}"


# ============================================================
# 6. Repeated failures raise recommendation priority
# ============================================================
def test_repeated_failures_raise_recommendation_priority():
    learning_store.save_mastery({"algo:sliding_window": 55.0})
    for _ in range(4):
        learning_store.append_event({
            "event_type": "PRACTICE_FAILURE",
            "algorithm": "sliding_window",
            "outcome": "failure",
        })
    event = LearningEvent(
        event_type="PRACTICE_FAILURE",
        algorithm="sliding_window",
        outcome="failure",
    )
    state = run_learning_graph(event)
    # Find sliding_window recommendation score
    sw_rec = next((r for r in state.recommendations if r.algorithm == "sliding_window"), None)
    assert sw_rec is not None, "Sliding window should be recommended after repeated failures"
    assert sw_rec.priority_score > 0.1


# ============================================================
# 7. Strong skills are NOT constantly recommended
# ============================================================
def test_strong_skills_not_recommended():
    learning_store.save_mastery({"algo:bubble_sort": 95.0})
    event = LearningEvent(
        event_type="PRACTICE_SUCCESS",
        algorithm="bubble_sort",
        outcome="success",
    )
    state = run_learning_graph(event)
    algo_names = [r.algorithm for r in state.recommendations if r.algorithm]
    assert "bubble_sort" not in algo_names, \
        "Strong skills (95%) should not appear in recommendations"


# ============================================================
# 8. Revision planner prioritises due/weak concepts
# ============================================================
def test_revision_planner_prioritises_weak_concepts():
    # Inject weakness + low mastery
    learning_store.save_mastery({"concept:boundary_handling": 30.0, "algo:binary_search": 40.0})
    for _ in range(3):
        learning_store.append_event({
            "event_type": "DEBUGGING_ERROR",
            "algorithm": "binary_search",
            "concept": "boundary_handling",
            "outcome": "failure",
        })
    event = LearningEvent(
        event_type="DEBUGGING_ERROR",
        algorithm="binary_search",
        concept="boundary_handling",
        outcome="failure",
    )
    state = run_learning_graph(event)
    plan_topics = [item.topic.lower() for item in state.revision_plan]
    assert any("boundary" in t or "binary" in t for t in plan_topics), \
        f"Weak concepts should be in revision plan. Got: {plan_topics}"


# ============================================================
# 9. Pattern events update pattern mastery
# ============================================================
def test_pattern_events_update_pattern_mastery():
    event = LearningEvent(
        event_type="PATTERN_CORRECT",
        algorithm="sliding_window",
        pattern="Sliding Window",
        outcome="success",
    )
    state = run_learning_graph(event)
    pat_key = "pattern:Sliding Window"
    assert state.updated_mastery.get(pat_key, 0) > 50.0


# ============================================================
# 10. Prediction events update appropriate mastery
# ============================================================
def test_prediction_events_update_mastery():
    event = LearningEvent(
        event_type="PREDICTION_CORRECT",
        algorithm="bfs",
        difficulty="medium",
        outcome="success",
    )
    state = run_learning_graph(event)
    algo_key = "algo:bfs"
    assert state.updated_mastery.get(algo_key, 0) > 50.0


# ============================================================
# 11. LangGraph conditional intervention path (YES) works
# ============================================================
def test_langgraph_intervention_path():
    # Inject enough failures to trigger intervention
    for _ in range(4):
        learning_store.append_event({
            "event_type": "PRACTICE_FAILURE",
            "algorithm": "binary_search",
            "concept": "boundary_handling",
            "outcome": "failure",
        })
    event = LearningEvent(
        event_type="PRACTICE_FAILURE",
        algorithm="binary_search",
        concept="boundary_handling",
        outcome="failure",
    )
    state = run_learning_graph(event)
    assert state.needs_intervention is True
    assert state.teaching_intervention is not None
    assert len(state.teaching_intervention.message) > 10


# ============================================================
# 12. LangGraph non-intervention path (NO) works
# ============================================================
def test_langgraph_no_intervention_path():
    # Only 1 failure — not enough for intervention
    event = LearningEvent(
        event_type="PRACTICE_SUCCESS",
        algorithm="arrays",
        outcome="success",
    )
    state = run_learning_graph(event)
    # Success events should not trigger intervention
    assert state.needs_intervention is False


# ============================================================
# 13. LLM failure does NOT break deterministic processing
# ============================================================
def test_llm_failure_does_not_break_deterministic(monkeypatch):
    import learning.nodes.teaching as teaching_mod

    async def _fail(_prompt: str):
        raise RuntimeError("Simulated LLM outage")

    monkeypatch.setattr(teaching_mod, "_gemini_intervention", _fail)
    monkeypatch.setattr(teaching_mod, "_groq_intervention", _fail)

    # Force intervention path with many failures
    for _ in range(4):
        learning_store.append_event({
            "event_type": "PRACTICE_FAILURE",
            "algorithm": "dfs",
            "concept": "graph_traversal",
            "outcome": "failure",
        })
    event = LearningEvent(
        event_type="PRACTICE_FAILURE",
        algorithm="dfs",
        concept="graph_traversal",
        outcome="failure",
    )
    # Even if AI fails, graph must complete and return deterministic data
    state = run_learning_graph(event)
    assert state.updated_mastery is not None
    assert isinstance(state.recommendations, list)
    # Teaching intervention must use deterministic fallback
    assert state.needs_intervention is True
    assert state.teaching_intervention is not None
    assert state.teaching_intervention.provider_used == "deterministic_fallback"


# ============================================================
# 14. Existing Practice → Debugger → Animator flow still works
# ============================================================
def test_existing_practice_debugger_animator_flow():
    res = client.post("/api/ai/visualize-code", json={
        "code": "def sort_arr(arr):\n    for i in range(len(arr)):\n        for j in range(len(arr)-i-1):\n            if arr[j] > arr[j+1]:\n                arr[j], arr[j+1] = arr[j+1], arr[j]\n    return arr",
        "language": "python",
        "input_data": "5, 1, 4, 2"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["provider_used"] == "python-sys-settrace"
    assert data["steps"][-1]["array"] == [1, 2, 4, 5]


# ============================================================
# 15. Existing Phase 3 metrics tests still pass
# ============================================================
def test_existing_phase3_metrics_engine_exists():
    from pathlib import Path
    root = Path(__file__).resolve().parents[2]
    metrics = root / "frontend" / "lib" / "metrics.ts"
    text = metrics.read_text()
    for symbol in ["summarizeTrace", "classifyInput", "detectGrowth", "binarySearchRaw"]:
        assert f"function {symbol}" in text, f"Missing: {symbol}"


# ============================================================
# API endpoint tests
# ============================================================
def test_learning_event_api_endpoint():
    res = client.post("/learning/event", json={
        "event_type": "PRACTICE_SUCCESS",
        "algorithm": "binary_search",
        "pattern": "Binary Search",
        "difficulty": "medium",
        "outcome": "success",
        "source_feature": "practice",
    })
    assert res.status_code == 200
    data = res.json()
    assert "updated_mastery" in data
    assert "recommendations" in data
    assert "revision_plan" in data
    assert "graph_trace" in data


def test_learning_mastery_api_endpoint():
    # Seed some mastery
    learning_store.save_mastery({"algo:binary_search": 75.0, "pattern:Two Pointers": 60.0})
    res = client.get("/learning/mastery")
    assert res.status_code == 200
    data = res.json()
    assert "mastery" in data
    assert "summary" in data
    assert "overall_pct" in data["summary"]


def test_learning_history_api_endpoint():
    res = client.get("/learning/history")
    assert res.status_code == 200
    data = res.json()
    assert "events" in data
    assert "total" in data


def test_learning_revision_api_endpoint():
    res = client.get("/learning/revision")
    assert res.status_code == 200
    data = res.json()
    assert "plan" in data
    assert "total_minutes" in data


def test_bkt_update_math():
    """Verify BKT formula correctness."""
    # Correct answer from low mastery should increase
    result_up = _bkt_update(30.0, correct=True)
    assert result_up > 30.0

    # Incorrect answer should decrease or hold
    result_down = _bkt_update(70.0, correct=False)
    assert result_down <= 70.0

    # Bounds check
    assert 0.0 <= _bkt_update(0.0, True) <= 100.0
    assert 0.0 <= _bkt_update(100.0, False) <= 100.0
