"""
AlgoMentor AI — Student Code Intelligence Engine (Phase 1)
Orchestrates:
  Student Code -> Language Normalization -> Secure Execution -> Test Case Runner
  -> Error Classifier -> Complexity Analyzer -> DSA Pattern Detector
  -> Deterministic Code Reviewer -> AI Edge-Case Generator -> Visual Debugger Hook
"""
from __future__ import annotations

import re
import uuid
import logging
from datetime import datetime
from typing import Any, Dict, List, Optional

logger = logging.getLogger("algomentor.intelligence")

from services.code_executor import (
    CodeSecurityError,
    UnsupportedLanguageError,
    execute_code,
    normalize_language,
    run_test_cases,
)
from services.complexity_analyzer import analyze_complexity
from services.error_classifier import classify_error
from services.pattern_ml import pattern_ml_classifier
from services.python_tracer import trace_python_code


def _analyze_code_quality(code: str, language: str) -> Dict[str, Any]:
    lines = [l for l in (code or "").splitlines() if l.strip()]
    issues: List[str] = []
    strengths: List[str] = []

    if len(lines) <= 2:
        issues.append("Very minimal implementation; verify all edge cases are handled.")
    else:
        strengths.append("Structured, readable flow.")

    if language == "python" and "def " in code:
        strengths.append("Clean function encapsulation with descriptive identifier.")
    elif language in ("cpp", "java") and ("{" in code and "}" in code):
        strengths.append("Standard block scoping with structured braces.")

    if re.search(r"==\s*True|==\s*False", code):
        issues.append("Avoid redundant `== True` or `== False` comparisons; use direct boolean evaluation.")
    if re.search(r"\bexcept\s*:", code):
        issues.append("Bare `except:` can swallow unexpected system exceptions; catch specific exceptions.")
    if language == "cpp" and "using namespace std;" in code and len(lines) > 20:
        issues.append("Consider scoping standard library identifiers (`std::`) in production headers.")

    score = max(3, min(10, 9 - len(issues) * 2))
    return {"score": score, "issues": issues, "strengths": strengths}


def explain_failing_test(
    failing_test: Dict[str, Any],
    code: str,
    language: str,
    detected_pattern: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Generate educational analysis for a failing test case:
    Input, Expected, Actual, Error Type, Likely Cause, Relevant Code, Suggested Socratic Hint.
    Does NOT give away the direct answer code.
    """
    inp = str(failing_test.get("input", ""))
    exp = str(failing_test.get("expected_output", ""))
    act = str(failing_test.get("actual_output", ""))
    status = failing_test.get("status", "wrong_answer")
    raw_err = failing_test.get("error") or ""

    classified = classify_error(error_message=raw_err or status, code=code, verdict=status)
    category = classified["category"]

    likely_cause = classified["explanation"]
    relevant_code = classified["possible_location"]
    hint = classified["hint"]

    # Pattern-specific contextual hints
    pat = (detected_pattern or "").lower()
    if "binary" in pat:
        if "left = mid" in code and "left = mid + 1" not in code:
            likely_cause = "Binary-search interval stopped shrinking because integer division rounded down."
            relevant_code = "left = mid"
            hint = "When mid == left, which boundary must strictly advance past mid?"
        elif "<" in code and "<=" not in code:
            likely_cause = "Loop terminated before inspecting the single remaining candidate."
            relevant_code = "while left < right:"
            hint = "What happens when left and right point to the same index (e.g. array of length 1)?"

    return {
        "input": inp,
        "expected": exp,
        "actual": act if act else (raw_err or status),
        "status": status,
        "error_type": category,
        "confidence": classified["confidence"],
        "likely_cause": likely_cause,
        "relevant_code_area": relevant_code,
        "suggested_hint": hint,
        "visual_debug_recommended": status in ("wrong_answer", "timeout", "runtime_error"),
    }


def generate_test_cases(
    problem_statement: str,
    pattern: Optional[str] = None,
    code: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Generate validated, categorized test cases:
    Normal, Boundary, Edge, Adversarial.
    """
    pat = (pattern or "").lower()
    if not pat and (problem_statement or code):
        pat = pattern_ml_classifier.predict(f"{problem_statement} {code or ''}")["recommended_pattern"].lower()

    normal = [
        {"label": "Standard mixed input", "input": "8, 3, 6, 1, 5", "expected_output": "1, 3, 5, 6, 8", "is_edge": False, "why": "Typical mixed-order sequence"},
        {"label": "Already sorted", "input": "1, 2, 3, 4, 5", "expected_output": "1, 2, 3, 4, 5", "is_edge": False, "why": "Verifies already-ordered behavior"},
    ]
    boundary = [
        {"label": "Empty input", "input": "[]", "expected_output": "[]", "is_edge": True, "why": "Verifies null/empty guard"},
        {"label": "Single element", "input": "42", "expected_output": "42", "is_edge": True, "why": "Checks loop termination on n=1"},
        {"label": "Two elements inverted", "input": "9, 2", "expected_output": "2, 9", "is_edge": True, "why": "Minimal swap/inversion pair"},
    ]
    edge = [
        {"label": "All duplicates", "input": "5, 5, 5, 5", "expected_output": "5, 5, 5, 5", "is_edge": True, "why": "Catches strict inequality `<` vs `<=` bugs"},
        {"label": "Negative & zero", "input": "-7, 0, -3, 4, 0", "expected_output": "-7, -3, 0, 0, 4", "is_edge": True, "why": "Tests negative numbers and multiple zeros"},
    ]
    adversarial = [
        {"label": "Reverse sorted", "input": "10, 8, 6, 4, 2, 0", "expected_output": "0, 2, 4, 6, 8, 10", "is_edge": True, "why": "Worst-case comparisons and transitions"},
        {"label": "Large values", "input": "1000000, -1000000, 999999", "expected_output": "-1000000, 999999, 1000000", "is_edge": True, "why": "Checks integer range and overflow assumptions"},
    ]

    if "binary" in pat:
        normal = [
            {"label": "Target in middle", "input": "2, 5, 8, 12, 16, 23\n12", "expected_output": "3", "is_edge": False, "why": "Standard binary search hit in middle"}
        ]
        boundary = [
            {"label": "Target at index 0", "input": "2, 5, 8, 12\n2", "expected_output": "0", "is_edge": True, "why": "Leftmost boundary element"},
            {"label": "Target at last index", "input": "2, 5, 8, 12\n12", "expected_output": "3", "is_edge": True, "why": "Rightmost boundary element"},
            {"label": "Single element match", "input": "7\n7", "expected_output": "0", "is_edge": True, "why": "One-element array hit"},
        ]
        edge = [
            {"label": "Target missing (smaller than all)", "input": "2, 5, 8, 12\n1", "expected_output": "-1", "is_edge": True, "why": "Target smaller than minimum value"},
            {"label": "Target missing (larger than all)", "input": "2, 5, 8, 12\n99", "expected_output": "-1", "is_edge": True, "why": "Target larger than maximum value"},
        ]
        adversarial = [
            {"label": "Target missing (in gap)", "input": "2, 5, 8, 12\n6", "expected_output": "-1", "is_edge": True, "why": "Target falls inside an array interval gap"},
            {"label": "Large monotonic array", "input": "1, 3, 5, 7, 9, 11, 13, 15, 17, 19\n17", "expected_output": "8", "is_edge": True, "why": "Monotonic expansion test"},
        ]

    return {
        "detected_pattern": pat or "general",
        "normal_cases": normal,
        "boundary_cases": boundary,
        "edge_cases": edge,
        "adversarial_cases": adversarial,
    }


def compute_code_review(
    code: str,
    language: str,
    test_summary: Dict[str, Any],
    complexity: Dict[str, Any],
    pattern_res: Dict[str, Any],
    error_info: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Deterministic scoring formula:
      - Correctness: /10 based on (passed / total) test cases
      - Efficiency: /10 based on complexity match with target pattern
      - Code Quality: /10 based on static structural checks
      - Edge Cases: /10 based on edge-case test pass rate
      - Pattern Usage: /10 based on classifier confidence and structural cues
      Overall = round(correctness*3.0 + efficiency*2.5 + code_quality*1.5 + edge_cases*1.5 + pattern_usage*1.5)
    """
    total = max(1, test_summary.get("total_tests", 1))
    passed = test_summary.get("passed_tests", 0)
    correctness = round((passed / total) * 10, 1)

    # Edge cases pass rate
    edge_tests = [r for r in test_summary.get("results", []) if r.get("is_edge")]
    if edge_tests:
        edge_passed = sum(1 for r in edge_tests if r.get("status") == "passed")
        edge_score = round((edge_passed / len(edge_tests)) * 10, 1)
    else:
        edge_score = 8.0 if ("len(" in code or "size()" in code or "length" in code) else 5.0

    # Efficiency
    est_time = complexity.get("time_complexity", "unknown")
    if est_time in ("O(1)", "O(log n)"):
        efficiency = 10.0
    elif est_time in ("O(n)", "O(n log n)"):
        efficiency = 9.0
    elif est_time == "O(n²)":
        efficiency = 6.5
    elif est_time == "O(2^n)" or est_time == "O(n³)":
        efficiency = 4.0
    else:
        efficiency = 7.0

    # Quality
    quality = _analyze_code_quality(code, language)
    quality_score = float(quality["score"])

    # Pattern usage
    pat_conf = pattern_res.get("confidence", 0.5)
    pattern_score = min(10.0, round(pat_conf * 10 + 2.0, 1))

    # Overall calculation
    overall = round(
        correctness * 3.0
        + efficiency * 2.5
        + quality_score * 1.5
        + edge_score * 1.5
        + pattern_score * 1.5
    )
    overall = max(10, min(100, overall))

    strengths = list(quality["strengths"])
    if correctness >= 8.0:
        strengths.append(f"Strong correctness ({passed}/{total} tests passed).")
    if efficiency >= 9.0:
        strengths.append(f"Efficient time complexity ({est_time}).")
    if pattern_score >= 8.0:
        strengths.append(f"Demonstrates clear {pattern_res.get('recommended_pattern', 'algorithmic')} pattern.")

    issues = list(quality["issues"])
    if error_info:
        issues.append(f"{error_info['category']}: {error_info['explanation']}")
    elif passed < total:
        issues.append(f"Failed {total - passed} test case(s). Review edge cases and interval bounds.")

    optimizations: List[str] = []
    if est_time == "O(n²)":
        optimizations.append(
            f"Consider {pattern_res.get('recommended_pattern')} to reduce O(n²) toward {pattern_res.get('time_complexity_target', 'O(n)')}."
        )
    if not optimizations:
        optimizations.append("Current time and space complexity are well-aligned with the target pattern.")

    missed_edges: List[str] = []
    if edge_score < 7.0:
        missed_edges.append("Verify empty input `[]` and single-element `[x]` behavior.")
        missed_edges.append("Check duplicate values, zero values, and negative inputs.")

    return {
        "overall_score": overall,
        "scoring_formula": "Overall = Correctness(30%) + Efficiency(25%) + CodeQuality(15%) + EdgeCases(15%) + PatternUsage(15%)",
        "scores": {
            "correctness": correctness,
            "efficiency": efficiency,
            "code_quality": quality_score,
            "edge_case_handling": edge_score,
            "dsa_pattern_usage": pattern_score,
        },
        "strengths": strengths,
        "issues": issues,
        "optimization_suggestions": optimizations,
        "missed_edge_cases": missed_edges,
        "personalized_explanation": (
            f"Your solution achieved {overall}/100. "
            + (f"Focus on fixing {error_info['category']} ({error_info['hint']})." if error_info else "Good job! All test invariants verified.")
        ),
    }


async def submit_student_code(
    code: str,
    language: str,
    problem_statement: str,
    test_cases: Optional[List[Dict[str, Any]]] = None,
    custom_input: Optional[str] = None,
    target: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Unified Phase 1 Submission Pipeline:
    1. Language normalization & validation
    2. Test case generation / execution
    3. Error classification if failing
    4. Complexity analysis
    5. DSA Pattern detection
    6. Structured Code Review
    7. Visual Debugger Hook
    """
    norm_lang = normalize_language(language)
    submission_id = str(uuid.uuid4())

    # Build test cases if not provided
    if not test_cases:
        gen = generate_test_cases(problem_statement, code=code)
        all_cases = gen["normal_cases"] + gen["boundary_cases"] + gen["edge_cases"]
        test_cases = all_cases

    # 1. Execute Test Suite
    test_summary = await run_test_cases(code, norm_lang, test_cases)

    # 2. Complexity Analysis
    complexity = analyze_complexity(code, norm_lang)

    # 3. DSA Pattern Detection
    pattern_res = pattern_ml_classifier.predict(f"{problem_statement} {code[:400]}")

    # 4. Error Analysis & Failing Test Explanation
    failing_test = next((r for r in test_summary["results"] if r.get("status") != "passed"), None)
    error_analysis = None
    failure_explanation = None
    visual_debug_ready = False
    visual_debug_session = None

    if failing_test:
        failure_explanation = explain_failing_test(
            failing_test=failing_test,
            code=code,
            language=norm_lang,
            detected_pattern=pattern_res["recommended_pattern"],
        )
        error_analysis = classify_error(
            error_message=failing_test.get("error") or failing_test.get("status"),
            code=code,
            verdict=failing_test.get("status"),
        )
        visual_debug_ready = True
        visual_debug_session = {
            "code": code,
            "language": norm_lang,
            "input_data": failing_test.get("input"),
            "target": target,
            "algorithm": pattern_res["recommended_pattern"],
            "failure_reason": failure_explanation["likely_cause"],
            "suggested_hint": failure_explanation["suggested_hint"],
        }

    # 5. Deterministic Code Review
    review = compute_code_review(
        code=code,
        language=norm_lang,
        test_summary=test_summary,
        complexity=complexity,
        pattern_res=pattern_res,
        error_info=error_analysis,
    )

    # 6. Phase 2 Personal AI Mentor Bridge: Mistake Memory, Attempts & Learning Graph
    learning_feedback = None
    try:
        from learning.store import learning_store
        from learning.mistake_memory import mistake_engine
        from learning.graph import run_learning_graph
        from learning.state import LearningEvent

        is_passed = (test_summary.get("passed", 0) == test_summary.get("total", 0)) and (test_summary.get("total", 0) > 0)
        status = "passed" if is_passed else (
            "compilation_error" if (error_analysis or {}).get("category") == "compilation_error" else "wrong_answer"
        )

        detected_pat = pattern_res.get("recommended_pattern") or "General DSA"
        topic_slug = detected_pat.lower().replace(" ", "_").replace("&", "and")
        p_stmt_low = (problem_statement or "").lower()
        if "binary" in p_stmt_low or "search" in p_stmt_low:
            topic_slug = "binary_search"
        elif "window" in p_stmt_low:
            topic_slug = "sliding_window"
        elif "pointer" in p_stmt_low:
            topic_slug = "two_pointers"

        # Update Mistake Memory
        existing_mistakes = learning_store.get_mistakes()
        updated_mistake, all_mistakes = mistake_engine.process_attempt_mistake(
            user_id="demo-user",
            topic=topic_slug,
            pattern=detected_pat,
            error_category=error_analysis.get("category") if error_analysis else None,
            failure_reason=failure_explanation.get("likely_cause") if failure_explanation else None,
            existing_mistakes=existing_mistakes,
            is_success=is_passed,
        )
        learning_store.save_mistakes(all_mistakes)

        # Record User Attempt
        attempt_record = {
            "id": submission_id,
            "user_id": "demo-user",
            "problem_id": (problem_statement or "practice")[:40].strip().replace(" ", "_").lower(),
            "problem_title": (problem_statement or "Practice Problem")[:60].strip(),
            "language": norm_lang,
            "code": code,
            "status": status,
            "tests_passed": test_summary.get("passed", 0),
            "tests_total": test_summary.get("total", 0),
            "estimated_time": complexity.get("time_complexity", "Unknown"),
            "estimated_space": complexity.get("space_complexity", "Unknown"),
            "pattern": detected_pat,
            "topic": topic_slug,
            "error_category": error_analysis.get("category") if error_analysis else None,
            "hints_used": 0,
            "review_score": review.get("overall_score", 0),
            "created_at": datetime.utcnow().isoformat(),
        }
        learning_store.append_attempt(attempt_record)

        # Dispatch Event to LangGraph Learning Pipeline
        ev = LearningEvent(
            event_type="PRACTICE_SUCCESS" if is_passed else "PRACTICE_FAILURE",
            algorithm=topic_slug,
            pattern=detected_pat,
            concept=(error_analysis or {}).get("category") or "correctness",
            difficulty="medium",
            outcome="success" if is_passed else "failure",
            hints_used=0,
            error_category=(error_analysis or {}).get("category"),
            score=test_summary.get("passed", 0) / max(1, test_summary.get("total", 1)),
            source_feature="practice",
            metadata={"submission_id": submission_id},
        )
        l_state = run_learning_graph(ev)
        learning_feedback = {
            "updated_mastery": (l_state.updated_mastery or {}).get(f"algo:{topic_slug}"),
            "detected_weaknesses_count": len(l_state.detected_weaknesses or []),
            "interventions_triggered": getattr(l_state, "needs_intervention", False),
            "active_mistake": updated_mistake,
        }
    except Exception as e:
        logger.warning(f"Phase 2 learning loop dispatch non-fatal failure: {e}")

    return {
        "submission_id": submission_id,
        "language": norm_lang,
        "tests": test_summary,
        "error_analysis": error_analysis,
        "failure_explanation": failure_explanation,
        "complexity": complexity,
        "patterns": pattern_res.get("top_predictions", []),
        "detected_pattern": pattern_res.get("recommended_pattern"),
        "review": review,
        "visual_debug_available": visual_debug_ready,
        "visual_debug_session": visual_debug_session,
        "learning_feedback": learning_feedback,
    }


async def review_student_code(
    code: str,
    language: Optional[str] = None,
    problem_statement: Optional[str] = None,
    input_data: Optional[str] = None,
    target: Optional[int] = None,
    expected_array: Optional[List[int]] = None,
) -> Dict[str, Any]:
    """Compatibility wrapper preserving existing /api/intelligence/review behavior."""
    norm_lang = normalize_language(language or "python")
    test_cases = [
        {
            "label": "Provided Input",
            "input": input_data or "",
            "expected_output": json.dumps(expected_array) if expected_array else "",
            "is_edge": False,
        }
    ]
    res = await submit_student_code(
        code=code,
        language=norm_lang,
        problem_statement=problem_statement or "Array manipulation DSA challenge",
        test_cases=test_cases if input_data else None,
        custom_input=input_data,
        target=target,
    )

    # Flatten for backward compatibility
    rev = res["review"]
    return {
        "language": norm_lang,
        "overall_score": rev["overall_score"],
        "scores": rev["scores"],
        "detected_algorithm": res["detected_pattern"],
        "detected_pattern": res["detected_pattern"],
        "estimated_time_complexity": res["complexity"]["time_complexity"],
        "estimated_space_complexity": res["complexity"]["space_complexity"],
        "complexity_explanation": res["complexity"]["explanation"],
        "strengths": rev["strengths"],
        "problems": rev["issues"],
        "missed_edge_cases": rev["missed_edge_cases"],
        "optimization_suggestions": rev["optimization_suggestions"],
        "error_classification": res["error_analysis"],
        "personalized_explanation": rev["personalized_explanation"],
        "tests": res["tests"],
        "visual_debug_available": res["visual_debug_available"],
        "visual_debug_session": res["visual_debug_session"],
    }
