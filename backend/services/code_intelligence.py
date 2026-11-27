"""
Phase 1 — Unified Student Code Intelligence Engine
Pipeline:
  Student Code -> Language Detection -> Execute -> Error Classification ->
  Complexity Analysis -> Code Quality Analysis -> Pattern Detection -> Structured Review
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from services.cpp_compiler import compile_and_run_cpp
from services.error_classifier import classify_error
from services.nlp_service import explain_complexity_nl
from services.pattern_ml import pattern_ml_classifier
from services.python_tracer import trace_python_code, TraceExecutionError


def detect_language(code: str, hint: Optional[str] = None) -> str:
    if hint and hint.lower() in ("python", "cpp", "java"):
        return hint.lower()
    c = code or ""
    if "public class " in c or "System.out.println" in c:
        return "java"
    if "#include" in c or "std::" in c or "vector<" in c or "using namespace std" in c:
        return "cpp"
    return "python"


def _analyze_code_quality(code: str, language: str) -> Dict[str, Any]:
    lines = [l for l in (code or "").splitlines() if l.strip()]
    issues: List[str] = []
    strengths: List[str] = []

    if len(lines) <= 2:
        issues.append("Very minimal implementation; verify all edge cases are handled.")
    else:
        strengths.append("Concise, readable structure.")

    if language == "python" and "def " in code:
        strengths.append("Encapsulated in a reusable function.")
    elif language in ("cpp", "java") and ("{" in code and "}" in code):
        strengths.append("Structured block scoping.")

    if re.search(r"==\s*True|==\s*False", code):
        issues.append("Avoid redundant `== True` / `== False` comparisons.")
    if re.search(r"\bexcept\s*:", code):
        issues.append("Bare `except:` can hide real bugs; catch specific exceptions.")

    score = max(4, min(10, 9 - len(issues) * 2))
    return {"score": score, "issues": issues, "strengths": strengths}


async def review_student_code(
    code: str,
    language: Optional[str] = None,
    problem_statement: Optional[str] = None,
    input_data: Optional[str] = None,
    target: Optional[int] = None,
    expected_array: Optional[List[int]] = None,
) -> Dict[str, Any]:
    lang = detect_language(code, language)
    complexity = explain_complexity_nl(code, lang)
    quality = _analyze_code_quality(code, lang)
    pattern_res = pattern_ml_classifier.predict(f"{problem_statement or ''} {code[:300]}")

    # Execute safely in isolated subprocess / sandbox
    exec_ok = False
    runtime_error: Optional[str] = None
    actual_arr: List[int] = []
    terminated = True

    if lang == "python":
        try:
            traced = trace_python_code(code, input_data, target)
            if traced:
                terminated = bool(traced.get("terminated", True))
                actual_arr = traced["steps"][-1]["array"] if traced.get("steps") else []
                exec_ok = terminated and (expected_array is None or actual_arr == expected_array)
                if not terminated:
                    runtime_error = traced.get("trace_notice") or "Program did not terminate."
            else:
                runtime_error = "Code could not be executed safely in Python sandbox."
        except TraceExecutionError as exc:
            runtime_error = str(exc)
            terminated = False
    elif lang == "cpp":
        try:
            cres = await compile_and_run_cpp(code, input_data, target)
            exec_ok = cres.get("compiled", False) and cres.get("verdict") == "Executed"
            actual_arr = cres.get("final_array", [])
            if not cres.get("compiled"):
                runtime_error = cres.get("compile_error") or "Compilation failed"
            elif cres.get("verdict") != "Executed":
                runtime_error = cres.get("stderr") or cres.get("verdict")
        except Exception as exc:
            runtime_error = f"C++ sandbox unavailable: {exc}"
    else:
        runtime_error = "Java execution requires Docker judge; static analysis completed."

    err_info = classify_error(error_message=runtime_error, code=code) if runtime_error else None

    correctness = 10 if exec_ok else (4 if terminated and not runtime_error else 2)
    efficiency = 9 if complexity["time_complexity"] in ("O(1)", "O(log n)", "O(n)", "O(n log n)") else 6
    pattern_score = 9 if pattern_res["confidence"] >= 0.6 else 7
    edge_score = 8 if ("len(" in code or "size()" in code) else 5

    overall = round((correctness * 3.0 + efficiency * 2.5 + quality["score"] * 1.5 + pattern_score * 1.5 + edge_score * 1.5))
    overall = max(10, min(100, overall))

    strengths = list(quality["strengths"])
    if exec_ok:
        strengths.append("Passed execution cleanly on provided input.")
    if efficiency >= 9:
        strengths.append(f"Good time complexity ({complexity['time_complexity']}).")

    problems = list(quality["issues"])
    if err_info:
        problems.append(f"{err_info['error_type']}: {err_info['explanation']}")

    missed_edges: List[str] = []
    if "len(" in code and "<= 1" not in code and "< 2" not in code:
        missed_edges.append("Verify empty `[]` and single-element `[x]` inputs.")
    if not missed_edges:
        missed_edges.append("Check duplicate values and negative numbers.")

    optimizations: List[str] = []
    if complexity["time_complexity"] == "O(n²)":
        optimizations.append(f"Consider {pattern_res['recommended_pattern']} to reduce O(n²) toward {pattern_res['time_complexity_target']}.")
    if not optimizations:
        optimizations.append("Complexity is already well-aligned with the target pattern.")

    return {
        "language": lang,
        "overall_score": overall,
        "scores": {
            "correctness": correctness,
            "efficiency": efficiency,
            "code_quality": quality["score"],
            "dsa_pattern_usage": pattern_score,
            "edge_case_handling": edge_score,
        },
        "detected_algorithm": pattern_res["recommended_pattern"],
        "detected_pattern": pattern_res["recommended_pattern"],
        "estimated_time_complexity": complexity["time_complexity"],
        "estimated_space_complexity": complexity["space_complexity"],
        "complexity_explanation": complexity["explanation"],
        "strengths": strengths,
        "problems": problems,
        "missed_edge_cases": missed_edges,
        "optimization_suggestions": optimizations,
        "error_classification": err_info,
        "personalized_explanation": (
            f"Your {lang.upper()} code aligns with {pattern_res['recommended_pattern']} "
            f"({complexity['time_complexity']} time, {complexity['space_complexity']} space). "
            + (err_info["beginner_breakdown"]["hint"] if err_info else "Focus on edge-case robustness next.")
        ),
    }


def generate_test_cases(
    problem_statement: str,
    pattern: Optional[str] = None,
    code: Optional[str] = None,
) -> Dict[str, Any]:
    """Generate categorized Normal, Boundary, Edge, and Adversarial test cases."""
    pat = (pattern or "").lower()
    if not pat and (problem_statement or code):
        pat = pattern_ml_classifier.predict(f"{problem_statement} {code or ''}")["recommended_pattern"].lower()

    normal = [
        {"label": "Standard unsorted", "input": "8, 3, 6, 1, 5", "why": "Typical mixed-order array"},
        {"label": "Sorted ascending", "input": "1, 2, 3, 4, 5", "why": "Verifies already-ordered behavior"},
    ]
    boundary = [
        {"label": "Empty array", "input": "[]", "why": "Checks null/empty guard"},
        {"label": "Single element", "input": "42", "why": "Checks loop termination on n=1"},
        {"label": "Two elements", "input": "9, 2", "why": "Minimal swap/comparison pair"},
    ]
    edge = [
        {"label": "All duplicates", "input": "5, 5, 5, 5", "why": "Catches strict `<` vs `<=` bugs"},
        {"label": "Negative & zero", "input": "-7, 0, -3, 4, 0", "why": "Tests sign and zero handling"},
    ]
    adversarial = [
        {"label": "Reverse sorted", "input": "10, 8, 6, 4, 2, 0", "why": "Worst-case swaps/comparisons"},
        {"label": "Large values", "input": "1000000, -1000000, 999999", "why": "Checks overflow/range assumptions"},
    ]

    if "binary" in pat:
        normal = [{"label": "Target in middle", "input": "2, 5, 8, 12, 16, 23", "target": 12, "why": "Standard binary search hit"}]
        boundary.append({"label": "Target at index 0", "input": "2, 5, 8, 12", "target": 2, "why": "Leftmost boundary"})
        edge.append({"label": "Target missing", "input": "2, 5, 8, 12", "target": 7, "why": "Verifies -1 return without infinite loop"})

    return {
        "detected_pattern": pat or "general",
        "normal_cases": normal,
        "boundary_cases": boundary,
        "edge_cases": edge,
        "adversarial_cases": adversarial,
    }
