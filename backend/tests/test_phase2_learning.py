"""
Unit & Integration Tests for AlgoMentor AI Phase 2:
Personal AI Mentor, Mistake Memory & Adaptive Learning
"""
import pytest
from datetime import datetime
from fastapi.testclient import TestClient

from learning.mistake_memory import (
    mistake_engine,
    normalize_mistake_key,
    calculate_severity_and_trend,
)
from learning.bkt import (
    calculate_bkt_posterior,
    get_confidence_level,
    calculate_dsa_readiness,
    CORE_TOPICS,
    CORE_PATTERNS,
)
from learning.store import learning_store
from learning.graph import run_learning_graph
from learning.state import LearningEvent
from services.code_intelligence import submit_student_code
from main import app


@pytest.fixture(autouse=True)
def clean_learning_store():
    """Ensure clean store for every test."""
    learning_store.reset()
    yield
    learning_store.reset()


# ----------------------------------------------------------------------
# 1. Mistake Memory Engine Tests
# ----------------------------------------------------------------------

def test_mistake_key_normalization():
    assert normalize_mistake_key("off_by_one") == "off_by_one"
    assert normalize_mistake_key("wrong_update", "left = mid stalled pointer") == "wrong_update"
    assert normalize_mistake_key("timeout", "Time Limit Exceeded") == "infinite_loop"
    assert normalize_mistake_key("out_of_bounds", "IndexError: list index out of range") == "boundary_handling"
    assert normalize_mistake_key("recursion_depth", "Maximum recursion depth exceeded") == "wrong_base_case"
    assert normalize_mistake_key("suboptimal_complexity", "O(N^2) solution detected") == "suboptimal_complexity"


def test_severity_and_trend_calculation():
    # 1 occurrence -> low, new
    sev, trend = calculate_severity_and_trend(occurrence_count=1, recent_count=1)
    assert sev == "low"
    assert trend == "new"

    # 2 occurrences -> medium, recurring
    sev, trend = calculate_severity_and_trend(occurrence_count=2, recent_count=2)
    assert sev == "medium"
    assert trend == "recurring"

    # 4 occurrences -> high, chronic
    sev, trend = calculate_severity_and_trend(occurrence_count=4, recent_count=4)
    assert sev == "high"
    assert trend == "chronic"

    # Resolved recently -> improving
    sev, trend = calculate_severity_and_trend(occurrence_count=3, recent_count=1, is_resolved_recently=True)
    assert trend == "improving"


def test_mistake_memory_processing():
    existing = []
    # 1st failure
    m1, updated_list = mistake_engine.process_attempt_mistake(
        user_id="user_1",
        topic="binary_search",
        pattern="Binary Search",
        error_category="wrong_update",
        failure_reason="left = mid caused infinite loop",
        existing_mistakes=existing,
        is_success=False,
    )
    assert m1["mistake_key"] == "wrong_update"
    assert m1["occurrence_count"] == 1
    assert m1["severity"] == "low"
    assert m1["trend"] == "new"
    assert len(updated_list) == 1

    # 2nd failure on same mistake & topic
    m2, updated_list = mistake_engine.process_attempt_mistake(
        user_id="user_1",
        topic="binary_search",
        pattern="Binary Search",
        error_category="wrong_update",
        failure_reason="Stalled pointer update",
        existing_mistakes=updated_list,
        is_success=False,
    )
    assert m2["occurrence_count"] == 2
    assert m2["severity"] == "medium"
    assert m2["trend"] == "recurring"

    # Success on subsequent attempt marks as improving
    m3, updated_list = mistake_engine.process_attempt_mistake(
        user_id="user_1",
        topic="binary_search",
        pattern="Binary Search",
        error_category="wrong_update",
        failure_reason=None,
        existing_mistakes=updated_list,
        is_success=True,
    )
    assert m3["trend"] == "improving"


# ----------------------------------------------------------------------
# 2. BKT & Confidence Engine Tests
# ----------------------------------------------------------------------

def test_bkt_hint_discounting():
    current_pct = 50.0

    # Independent solve: full learning gain
    independent_gain = calculate_bkt_posterior(current_pct, is_correct=True, hints_used=0)
    assert independent_gain > current_pct

    # Solved with 1-2 hints: moderate gain
    mild_hint_gain = calculate_bkt_posterior(current_pct, is_correct=True, hints_used=1)
    assert independent_gain > mild_hint_gain > current_pct

    # Solved with 3+ hints: slight gain
    heavy_hint_gain = calculate_bkt_posterior(current_pct, is_correct=True, hints_used=4)
    assert mild_hint_gain > heavy_hint_gain > current_pct

    # Solution viewed: minimal gain
    solution_gain = calculate_bkt_posterior(current_pct, is_correct=True, solution_viewed=True)
    assert heavy_hint_gain >= solution_gain

    # Failed attempt: score drops
    failure_score = calculate_bkt_posterior(current_pct, is_correct=False)
    assert failure_score < current_pct


def test_confidence_tiers():
    assert get_confidence_level(0) == "not_assessed"
    assert get_confidence_level(1) == "low"
    assert get_confidence_level(2) == "low"
    assert get_confidence_level(3) == "medium"
    assert get_confidence_level(6) == "medium"
    assert get_confidence_level(7) == "high"
    assert get_confidence_level(20) == "high"


def test_dsa_readiness_cold_start():
    # Cold start: 0 attempts recorded
    readiness = calculate_dsa_readiness(
        topic_profiles={},
        pattern_profiles={},
        attempts=[],
        revision_items=[],
    )
    assert readiness.overall_score == 0
    assert readiness.confidence == "not_assessed"
    assert readiness.assessed_topics_count == 0


def test_dsa_readiness_with_attempts():
    topic_profiles = {
        "binary_search": {"mastery_score": 85.0, "attempts_count": 5},
        "two_pointers": {"mastery_score": 75.0, "attempts_count": 4},
    }
    pattern_profiles = {
        "Binary Search": {"mastery_score": 85.0, "attempts_count": 5},
    }
    attempts = [
        {"status": "passed", "hints_used": 0},
        {"status": "passed", "hints_used": 0},
        {"status": "passed", "hints_used": 1},
        {"status": "wrong_answer", "hints_used": 0},
    ]
    readiness = calculate_dsa_readiness(topic_profiles, pattern_profiles, attempts, [])
    assert readiness.overall_score > 0
    assert readiness.assessed_topics_count == 2
    assert readiness.independent_rate_score == 67  # 2 independent / 3 passed = 66.7% -> 67%
    assert readiness.confidence == "calibrating"


# ----------------------------------------------------------------------
# 3. Code Submission Pipeline Bridge Tests
# ----------------------------------------------------------------------

@pytest.mark.asyncio
async def test_submission_updates_phase2_learning_loop():
    # Submit valid Python binary search that reads target from stdin and prints result
    code = """def search(nums, target):
    l, r = 0, len(nums) - 1
    while l <= r:
        m = (l + r) // 2
        if nums[m] == target:
            return m
        elif nums[m] < target:
            l = m + 1
        else:
            r = m - 1
    return -1

import sys
raw = sys.stdin.read().strip()
if raw:
    target = int(raw)
    print(search([1, 3, 5, 7], target))
"""
    result = await submit_student_code(
        code=code,
        language="python",
        problem_statement="Binary Search on sorted array",
        test_cases=[
            {"input": "5", "expected": "2"},
            {"input": "2", "expected": "-1"},
        ],
    )
    assert result["tests"]["passed"] == 2
    assert "learning_feedback" in result

    # Verify attempt was recorded in learning store
    attempts = learning_store.get_attempts()
    assert len(attempts) >= 1
    latest_attempt = attempts[-1]
    assert latest_attempt["status"] == "passed"
    assert latest_attempt["tests_passed"] == 2

    # Verify topic profiles were updated
    topics = learning_store.get_topic_profiles()
    assert "binary_search" in topics
    assert topics["binary_search"]["attempts_count"] >= 1


@pytest.mark.asyncio
async def test_failing_submission_records_mistake_memory():
    # Submit buggy search with infinite loop bug (left = m)
    buggy_code = """def search(nums, target):
    l, r = 0, len(nums) - 1
    while l < r:
        m = (l + r) // 2
        if nums[m] == target:
            return m
        elif nums[m] < target:
            l = m
        else:
            r = m - 1
    return -1
"""
    result = await submit_student_code(
        code=buggy_code,
        language="python",
        problem_statement="Binary Search finding 7",
        test_cases=[
            {"input": "[1, 3, 5, 7], 7", "expected": "3"},
        ],
    )
    # Check that mistake memory captured the failure
    mistakes = learning_store.get_mistakes()
    assert len(mistakes) >= 1
    assert any(m["topic"] == "binary_search" for m in mistakes)


# ----------------------------------------------------------------------
# 4. Phase 2 API Endpoints Tests
# ----------------------------------------------------------------------

client = TestClient(app)


def test_get_learning_profile_endpoint():
    res = client.get("/api/learning/profile")
    assert res.status_code == 200
    data = res.json()
    assert "readiness" in data
    assert "topics" in data
    assert "patterns" in data
    assert "stats" in data
    assert len(data["topics"]) == len(CORE_TOPICS)


def test_get_personalized_roadmap_endpoint():
    res = client.get("/api/learning/roadmap")
    assert res.status_code == 200
    data = res.json()
    assert "tasks" in data
    assert "total_time_minutes" in data
    assert "recommendations" in data


def test_get_mistakes_endpoint():
    res = client.get("/api/learning/mistakes")
    assert res.status_code == 200
    data = res.json()
    assert "mistakes" in data
    assert "summary" in data


def test_revision_result_endpoint():
    payload = {
        "topic": "binary_search_bounds",
        "concept": "boundary_handling",
        "outcome": "remembered",
        "time_spent_seconds": 120,
    }
    res = client.post("/api/learning/revision-result", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "success"
    assert data["next_interval_days"] == 3
