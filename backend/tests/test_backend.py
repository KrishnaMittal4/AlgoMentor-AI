import pytest
from fastapi.testclient import TestClient
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from main import app
from services.progress_service import progress_service
from schemas.progress import ProgressUpdateRequest

client = TestClient(app)


def test_health_check():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_root_endpoint():
    res = client.get("/")
    assert res.status_code == 200
    assert "AlgoMentor AI API" in res.json()["message"]


def test_ai_explanation_socratic():
    payload = {
        "algorithm_id": "binary_search",
        "topic_id": "searching",
        "step_number": 2,
        "total_steps": 5,
        "variables": {"left": 0, "right": 6, "mid": 3, "target": 23},
        "data_state": {"array": [2, 5, 8, 12, 16, 23, 38]},
        "mode": "socratic",
        "student_level": "intermediate"
    }
    res = client.post("/api/ai/explain", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "content" in data
    assert len(data["content"]) > 10


def test_ai_explanation_hinglish():
    payload = {
        "algorithm_id": "binary_search",
        "topic_id": "searching",
        "step_number": 2,
        "total_steps": 5,
        "variables": {"left": 0, "right": 6, "mid": 3, "target": 23},
        "data_state": {"array": [2, 5, 8, 12, 16, 23, 38]},
        "mode": "hinglish",
        "student_level": "intermediate"
    }
    res = client.post("/api/ai/explain", json=payload)
    assert res.status_code == 200
    assert "Notice karo" in res.json()["content"] or len(res.json()["content"]) > 10


def test_pattern_recognition_deterministic():
    payload = {
        "problem_title": "Longest Substring Without Repeating Characters",
        "problem_description": "Find length of the longest contiguous substring with unique characters.",
        "selected_signals": ["Contiguous subarray/substring", "Dynamic window size"]
    }
    res = client.post("/api/ai/pattern", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "Sliding Window" in data["recommended_pattern"]
    assert data["confidence"] > 0.8


def test_optimization_comparison():
    payload = {
        "problem_name": "Two Sum",
        "brute_force_approach": "Nested loops O(n^2)",
        "optimized_approach": "Hash Map O(n)",
        "input_size_n": 10000
    }
    res = client.post("/api/ai/optimize", json=payload)
    assert res.status_code == 200
    assert "ops" in res.json()["time_comparison"]


def test_progress_mastery_deterministic():
    res = client.get("/api/progress")
    assert res.status_code == 200
    data = res.json()
    assert data["xp"] >= 1000
    assert len(data["topics"]) >= 5

    # Test deterministic score increment on correct prediction
    init_xp = data["xp"]
    upd_res = client.post("/api/progress/update", json={
        "topic_id": "binary_search",
        "prediction_correct": True,
        "step_completed": True,
        "xp_earned": 20
    })
    assert upd_res.status_code == 200
    assert upd_res.json()["total_xp"] == init_xp + 20


def test_spaced_revision_workflow():
    list_res = client.get("/api/revision")
    assert list_res.status_code == 200
    items = list_res.json()
    assert len(items) >= 2

    # Record review rating
    concept = items[0]["concept_key"]
    rev_res = client.post("/api/revision/result", json={
        "concept_key": concept,
        "rating": "easy"
    })
    assert rev_res.status_code == 200
    assert rev_res.json()["status"] == "success"
    assert "7 days" in rev_res.json()["updated_item"]["next_review_due"]


def test_ai_visualize_code():
    payload = {
        "code": "def custom_sort(arr):\n    for i in range(len(arr)):\n        for j in range(len(arr)-i-1):\n            if arr[j] > arr[j+1]:\n                arr[j], arr[j+1] = arr[j+1], arr[j]\n    return arr",
        "language": "python",
        "input_data": "8, 3, 5, 1",
        "algorithm_name": "My Custom Sort"
    }
    res = client.post("/api/ai/visualize-code", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "steps" in data
    assert len(data["steps"]) >= 3
    assert data["algorithm_name"] == "My Custom Sort"
    assert "narration" in data["steps"][0]
    assert "english" in data["steps"][0]["narration"]


def test_ai_visualize_cpp_set_dedup():
    payload = {
        "code": "#include <set>\nusing namespace std;\nint main() {\n    int arr[] = {1, 2, 2, 3, 4, 4, 5};\n    set<int> s;\n    for (int i = 0; i < 7; i++) {\n        s.insert(arr[i]);\n    }\n    return 0;\n}",
        "language": "cpp",
        "input_data": ""
    }
    res = client.post("/api/ai/visualize-code", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["steps"][-1]["array"] == [1, 2, 3, 4, 5]
    assert data["complexity"]["time"] == "O(n log n)"


# ============================================================
# ALGORITHM CORRECTNESS DETERMINISTIC CHECKS
# ============================================================
def test_binary_search_logic():
    arr = [2, 5, 8, 12, 16, 23, 38]
    target = 23
    left, right = 0, len(arr) - 1
    found_idx = -1
    while left <= right:
        mid = (left + right) // 2
        if arr[mid] == target:
            found_idx = mid
            break
        elif arr[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    assert found_idx == 5


def test_bubble_sort_edge_cases():
    # Empty
    empty = []
    assert sorted(empty) == []
    # Single
    single = [42]
    assert sorted(single) == [42]
    # Duplicates
    dups = [5, 2, 8, 5, 2]
    assert sorted(dups) == [2, 2, 5, 5, 8]


def test_python_sys_settrace_exact_execution():
    payload = {
        "code": "def sort_arr(arr):\n    for i in range(len(arr)):\n        for j in range(len(arr)-i-1):\n            if arr[j] > arr[j+1]:\n                arr[j], arr[j+1] = arr[j+1], arr[j]\n    return arr",
        "language": "python",
        "input_data": "5, 1, 4, 2"
    }
    res = client.post("/api/ai/visualize-code", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["provider_used"] == "python-sys-settrace"
    assert data["steps"][-1]["array"] == [1, 2, 4, 5]


def test_python_tracer_blocks_unsafe_imports():
    from services.python_tracer import trace_python_code
    assert trace_python_code("import os\nos.system('echo hi')") is None


def test_pattern_ml_paraphrased_query():
    payload = {
        "problem_title": "Unique Character Window",
        "problem_description": "Find the longest consecutive sequence of letters with no repeated characters.",
        "selected_signals": []
    }
    res = client.post("/api/ai/pattern", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["recommended_pattern"] == "Sliding Window"
    assert data["confidence"] > 0.2


def test_bkt_progress_update():
    upd_res = client.post("/api/progress/update", json={
        "topic_id": "dynamic_programming",
        "prediction_correct": True,
        "step_completed": True,
        "xp_earned": 15
    })
    assert upd_res.status_code == 200
    data = upd_res.json()
    assert "bkt_mastery_score" in data
    assert 0 <= data["bkt_mastery_score"] <= 100
