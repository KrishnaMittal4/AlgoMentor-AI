"""
Unit and Integration Tests for AlgoMentor AI Phase 1:
Student Code Intelligence Engine, Code Executor, Complexity Analyzer,
Error Classifier, and Unified Submission API.
"""
import pytest
from fastapi.testclient import TestClient

from main import app
from services.code_executor import (
    CodeSecurityError,
    UnsupportedLanguageError,
    compare_output,
    execute_code,
    normalize_language,
    run_test_cases,
    validate_code_submission,
)
from services.complexity_analyzer import analyze_complexity
from services.error_classifier import classify_error
from services.code_intelligence import (
    compute_code_review,
    explain_failing_test,
    generate_test_cases,
    submit_student_code,
)

client = TestClient(app)


# 1. Language Normalization & Validation Tests
def test_language_normalization_valid():
    assert normalize_language("python") == "python"
    assert normalize_language("py") == "python"
    assert normalize_language("python3") == "python"
    assert normalize_language("cpp") == "cpp"
    assert normalize_language("c++") == "cpp"
    assert normalize_language("cplusplus") == "cpp"
    assert normalize_language("java") == "java"
    assert normalize_language("JAVA") == "java"


def test_language_normalization_unsupported():
    with pytest.raises(UnsupportedLanguageError):
        normalize_language("rust")
    with pytest.raises(UnsupportedLanguageError):
        normalize_language("ruby")
    with pytest.raises(UnsupportedLanguageError):
        normalize_language("")


def test_code_security_limits():
    # Empty code
    with pytest.raises(CodeSecurityError):
        validate_code_submission("", "python")

    # Blocked module import
    with pytest.raises(CodeSecurityError):
        validate_code_submission("import os\nprint(os.listdir('.'))", "python")

    with pytest.raises(CodeSecurityError):
        validate_code_submission("import subprocess\nsubprocess.run(['ls'])", "python")

    # Blocked call
    with pytest.raises(CodeSecurityError):
        validate_code_submission("eval('1 + 1')", "python")


# 2. Output Comparison Tests
def test_output_comparison_whitespace_normalization():
    assert compare_output("42\n", "42")
    assert compare_output("  hello world  \n", "hello world")
    assert compare_output("1 2 3\n4 5\n", "1 2 3\n4 5")
    assert compare_output("[1, 2, 3]", "[1,2,3]")
    assert not compare_output("42", "43")
    assert not compare_output("true", "false")


# 3. Deterministic Complexity Analyzer Tests
def test_complexity_constant():
    code = "def get_first(arr):\n    return arr[0] if arr else -1"
    res = analyze_complexity(code, "python")
    assert res["time_complexity"] == "O(1)"
    assert res["space_complexity"] == "O(1)"


def test_complexity_linear():
    code = "def find_max(arr):\n    m = arr[0]\n    for x in arr:\n        if x > m: m = x\n    return m"
    res = analyze_complexity(code, "python")
    assert res["time_complexity"] == "O(n)"


def test_complexity_nested_loops():
    code = "def bubble_sort(arr):\n    for i in range(len(arr)):\n        for j in range(len(arr)-1):\n            if arr[j] > arr[j+1]:\n                arr[j], arr[j+1] = arr[j+1], arr[j]\n    return arr"
    res = analyze_complexity(code, "python")
    assert res["time_complexity"] == "O(n²)"


def test_complexity_binary_search():
    code = """def bsearch(arr, target):
    left, right = 0, len(arr) - 1
    while left <= right:
        mid = (left + right) // 2
        if arr[mid] == target: return mid
        elif arr[mid] < target: left = mid + 1
        else: right = mid - 1
    return -1"""
    res = analyze_complexity(code, "python")
    assert res["time_complexity"] == "O(log n)"


# 4. Error Classification Tests
def test_error_classification_compilation():
    res = classify_error("SyntaxError: invalid syntax", code="x = [1, 2,")
    assert res["category"] == "Syntax Error"
    assert res["type_group"] == "compilation"

    res_semi = classify_error("error: expected ';' before '}' token")
    assert res_semi["category"] == "Missing Semicolon"


def test_error_classification_runtime():
    res_idx = classify_error("IndexError: list index out of range")
    assert res_idx["category"] == "Index Out of Bounds"
    assert res_idx["type_group"] == "runtime"

    res_div = classify_error("ZeroDivisionError: division by zero")
    assert res_div["category"] == "Division by Zero"

    res_rec = classify_error("RecursionError: maximum recursion depth exceeded")
    assert res_rec["category"] == "Stack Overflow"


def test_error_classification_algorithmic():
    res_bnd = classify_error(code="while left < right:\n    mid = (left + right) // 2\n    left = mid")
    assert res_bnd["category"] == "Incorrect Boundary Update"
    assert res_bnd["type_group"] == "algorithmic"

    res_tfe = classify_error("Time Limit Exceeded")
    assert res_tfe["category"] in ("Infinite Loop", "Infinite Loop / Timeout")


# 5. Deterministic Code Review Scoring Tests
def test_code_review_scoring_formula():
    test_summary = {
        "total_tests": 10,
        "passed_tests": 8,
        "failed_tests": 2,
        "results": [
            {"is_edge": False, "status": "passed"},
            {"is_edge": True, "status": "passed"},
            {"is_edge": True, "status": "wrong_answer"},
        ],
    }
    complexity = {"time_complexity": "O(log n)", "space_complexity": "O(1)"}
    pattern_res = {
        "recommended_pattern": "Binary Search",
        "confidence": 0.88,
        "time_complexity_target": "O(log n)",
    }
    review = compute_code_review(
        code="def search(arr, target): return 0",
        language="python",
        test_summary=test_summary,
        complexity=complexity,
        pattern_res=pattern_res,
    )

    assert 10 <= review["overall_score"] <= 100
    assert review["scores"]["correctness"] == 8.0
    assert review["scores"]["efficiency"] == 10.0
    assert "scoring_formula" in review
    assert len(review["strengths"]) > 0


# 6. Test Case Generator Tests
def test_generate_test_cases():
    cases = generate_test_cases("Binary search for target in sorted array")
    assert "normal_cases" in cases
    assert "boundary_cases" in cases
    assert "edge_cases" in cases
    assert "adversarial_cases" in cases
    assert len(cases["normal_cases"]) > 0
    assert len(cases["boundary_cases"]) > 0


# 7. Failing Test Explanation Tests
def test_explain_failing_test():
    failing = {
        "input": "1, 3, 5, 7\n9",
        "expected_output": "-1",
        "actual_output": "Timeout",
        "status": "timeout",
        "error": "Time Limit Exceeded",
    }
    code = "while left < right:\n    mid = (left + right) // 2\n    left = mid"
    explanation = explain_failing_test(failing, code, "python", "Binary Search")
    assert explanation["status"] == "timeout"
    assert "suggested_hint" in explanation
    assert explanation["visual_debug_recommended"] is True


# 8. Safe Execution in Subprocess Tests
@pytest.mark.asyncio
async def test_python_safe_execution_success():
    code = "print(sum([1, 2, 3, 4, 5]))"
    res = await execute_code(code, "python")
    assert res.status == "accepted"
    assert res.stdout.strip() == "15"
    assert res.exit_code == 0


@pytest.mark.asyncio
async def test_python_safe_execution_syntax_error():
    code = "def foo(:\n    pass"
    res = await execute_code(code, "python")
    assert res.status == "compilation_error"
    assert res.exit_code != 0


@pytest.mark.asyncio
async def test_python_safe_execution_timeout():
    code = "while True:\n    pass"
    res = await execute_code(code, "python", timeout=0.8)
    assert res.status == "timeout"


# 9. Test Suite Runner Tests
@pytest.mark.asyncio
async def test_run_test_cases():
    code = "import sys\nline = sys.stdin.read().strip()\nif line:\n    print(int(line) * 2)"
    tcs = [
        {"input": "5", "expected_output": "10", "label": "Case 1"},
        {"input": "7", "expected_output": "14", "label": "Case 2"},
        {"input": "3", "expected_output": "99", "label": "Case 3"}, # will fail
    ]
    summary = await run_test_cases(code, "python", tcs)
    assert summary["total_tests"] == 3
    assert summary["passed_tests"] == 2
    assert summary["failed_tests"] == 1
    assert summary["pass_percentage"] == 66.7


# 10. API Endpoints Integration Tests
def test_api_languages_endpoint():
    res = client.get("/api/intelligence/languages")
    assert res.status_code == 200
    data = res.json()
    assert "python" in data["supported_languages"]
    assert "cpp" in data["supported_languages"]
    assert "java" in data["supported_languages"]


def test_api_run_endpoint_python():
    res = client.post("/api/intelligence/run", json={"code": "print('hello')", "language": "python"})
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "accepted"
    assert data["stdout"].strip() == "hello"


def test_api_run_endpoint_unsupported_language():
    res = client.post("/api/intelligence/run", json={"code": "puts 'hello'", "language": "ruby"})
    assert res.status_code == 400
    assert "Unsupported language" in res.json()["detail"]


def test_api_submit_endpoint_full_pipeline():
    code = """def search(arr, target=5):
    for i, x in enumerate(arr):
        if x == target: return i
    return -1
import sys
input_data = [2, 3, 5, 7, 11]
print(search(input_data, 5))"""
    res = client.post(
        "/api/intelligence/submit",
        json={
            "code": code,
            "language": "python",
            "problem_statement": "Find index of element in sorted array",
            "test_cases": [
                {"input": "", "expected_output": "2", "label": "Hit test"}
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert "submission_id" in data
    assert "tests" in data
    assert "review" in data
    assert "complexity" in data
    assert data["tests"]["passed_tests"] >= 1
    assert data["review"]["overall_score"] >= 70


def test_api_code_alias_endpoints():
    res = client.get("/api/code/languages")
    assert res.status_code == 200
    assert "python" in res.json()["supported_languages"]
