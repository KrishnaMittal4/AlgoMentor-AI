"""
NLP-Based Error Classification & Beginner-Friendly Error Explanation.
Combines compiler/runtime diagnostics with structured educational breakdowns
while always preserving the original error message.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional


ERROR_CATEGORIES = [
    "Syntax Error",
    "Runtime Error",
    "Logical Error",
    "Algorithmic Error",
    "Time Complexity Issue",
    "Space Complexity Issue",
    "Edge Case Failure",
    "Data Structure Misuse",
    "Off-by-One Error",
    "Infinite Loop",
    "Recursion Issue",
    "Incorrect Condition",
    "Indexing Error",
]


def classify_error(
    error_message: Optional[str] = None,
    code: Optional[str] = None,
    verdict: Optional[str] = None,
    diagnostics: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Classify an execution/compiler/logical error into one of the 13 categories
    and return a beginner-friendly explanation alongside the original error.
    """
    raw_err = (error_message or "").strip()
    diag_text = " ".join(diagnostics or []).strip()
    combined = f"{raw_err} {diag_text} {verdict or ''}".lower()
    code_str = (code or "").strip()

    error_type = "Logical Error"
    confidence = 0.78
    problem = "The program produced an unexpected result or did not satisfy the problem invariant."
    possible_location = "Check the core loop or conditional branch updating your state."
    why = "The algorithm logic does not handle every transition or state update accurately."
    hint = "Trace a small 3-element example step-by-step and compare variable values against expectations."
    suggested_action = "Step through the failing input in Visual Debugger."

    if "syntaxerror" in combined or "expected ';'" in combined or "compile error" in combined or "expected ')'" in combined:
        error_type = "Syntax Error"
        confidence = 0.96
        problem = "The compiler/interpreter could not parse your code because of invalid syntax."
        possible_location = _extract_line_hint(raw_err) or "Check missing brackets, colons, semicolons, or indentation."
        why = "A language grammar rule was violated before execution could even start."
        hint = "Inspect the line reported in the compiler message and check the line right above it for unclosed delimiters."
        suggested_action = "Fix the syntax issue and re-run."
    elif "indexerror" in combined or "out of range" in combined or "out-of-bounds" in combined or "segfault" in combined or re.search(r"<=\s*(?:len|arr\.size)", code_str):
        error_type = "Indexing Error"
        confidence = 0.93
        problem = "Your code is trying to access an array position that does not exist."
        possible_location = _extract_line_hint(raw_err) or "Look at array indexing (`arr[i]`, `arr[j+1]`) or loop bounds (`<= len(arr)`)."
        why = "Zero-based arrays of length n only have valid indices from 0 to n - 1."
        hint = "Check the loop boundary (`< len(arr)` vs `<= len(arr)`) and verify `j + 1` stays within bounds."
        suggested_action = "Tighten the loop upper bound before changing the rest of the solution."
    elif "recursionerror" in combined or "maximum recursion" in combined or "stack overflow" in combined:
        error_type = "Recursion Issue"
        confidence = 0.95
        problem = "Your recursive function called itself too many times without reaching a base case."
        possible_location = "Check the base case `if` condition and the recursive call arguments."
        why = "Either the base case is missing/unreachable, or the recursive step is not shrinking the subproblem."
        hint = "Ensure every recursive branch strictly moves closer to the base case."
        suggested_action = "Add or verify the base case at the top of the function."
    elif "time limit exceeded" in combined or "did not finish" in combined or "infinite loop" in combined or "repeated execution state" in combined or "not shrink" in combined:
        if "left = mid" in code_str or "repeated execution state" in combined or "infinite loop" in combined:
            error_type = "Infinite Loop"
            confidence = 0.92
            problem = "A loop condition never becomes false, causing execution to repeat the same state."
            possible_location = "Look at the `while` loop pointer updates (e.g., `left = mid` without `+ 1`)."
            why = "When the search range or loop variable stops making progress, the termination condition is never reached."
            hint = "Verify that every iteration strictly advances at least one pointer or shrinks the remaining range."
            suggested_action = "Use `left = mid + 1` or verify your loop progress invariant."
        else:
            error_type = "Time Complexity Issue"
            confidence = 0.88
            problem = "Your solution exceeded the allowed time budget on larger inputs."
            possible_location = "Check nested loops or repeated linear scans inside another loop."
            why = "An $O(n^2)$ or exponential algorithm performs too many operations as input size grows."
            hint = "Consider whether a Hash Map, Two Pointers, Sliding Window, or Binary Search can reduce nested iterations."
            suggested_action = "Analyze operation growth in Complexity Lab."
    elif "off-by-one" in combined or ("left < right" in code_str and "left <= right" not in code_str):
        error_type = "Off-by-One Error"
        confidence = 0.90
        problem = "Your loop or boundary check stops one element too early or goes one element too far."
        possible_location = "Check `<` vs `<=` in your `while` / `for` condition or `n - 1` bounds."
        why = "Boundary conditions determine whether the last remaining element is inspected."
        hint = "Test your code on a 1-element array and when the target is at index 0 or n - 1."
        suggested_action = "Verify `<` vs `<=` boundary semantics."
    elif "edge case" in combined or "edge_fail" in combined:
        error_type = "Edge Case Failure"
        confidence = 0.89
        problem = "Your code passes standard inputs but fails on boundary/edge inputs (empty, single-element, duplicates, or missing target)."
        possible_location = "Check initializations, empty/size-1 guards, and duplicate handling."
        why = "Assumptions that hold on medium random arrays often break on minimal or extreme inputs."
        hint = "Trace what happens when `len(arr) <= 1` or when all elements are equal."
        suggested_action = "Add explicit handling for minimal or extreme inputs."
    elif "memory" in combined or "memoryerror" in combined:
        error_type = "Space Complexity Issue"
        confidence = 0.90
        problem = "Your solution allocates more auxiliary memory than allowed."
        possible_location = "Check large auxiliary arrays, DP tables, or deep recursion."
        why = "Storing full copies or $O(n^2)$ tables exceeds memory constraints."
        hint = "See if you can mutate in-place or keep only the previous 1–2 DP states."
        suggested_action = "Optimize auxiliary space usage."
    elif "typeerror" in combined or "keyerror" in combined or "attributeerror" in combined or "zeroDivision" in combined.lower():
        error_type = "Runtime Error"
        confidence = 0.91
        problem = "The program crashed during execution due to an invalid operation or missing key."
        possible_location = _extract_line_hint(raw_err) or "Check dictionary lookups, divisions, and variable types."
        why = "An operation received a value or key it could not safely process at runtime."
        hint = "Use `.get()` for dictionary lookups and guard against zero or `None`."
        suggested_action = "Inspect the exact failing variable state in Visual Debugger."
    elif "wrong answer" in combined:
        error_type = "Logical Error"
        confidence = 0.85
        problem = "The code ran without crashing, but returned the wrong output for at least one test case."
        possible_location = "Check comparison operators (`<` vs `>`), swap logic, or return value."
        why = "One of the state transitions or conditions updates the data differently from the problem spec."
        hint = "Compare your intermediate array state step-by-step against a hand-traced example."
        suggested_action = "Animate the failing input in Playground."

    return {
        "error_type": error_type,
        "confidence": confidence,
        "explanation": problem,
        "suggested_action": suggested_action,
        "original_error": raw_err or None,
        "beginner_breakdown": {
            "problem": problem,
            "possible_location": possible_location,
            "why_this_happens": why,
            "hint": hint,
            "original_error": raw_err or None,
        },
    }


def _extract_line_hint(err: str) -> Optional[str]:
    m = re.search(r"line\s+(\d+)", err, re.IGNORECASE)
    if m:
        return f"Around line {m.group(1)}."
    m2 = re.search(r":(\d+):\d+:", err)
    if m2:
        return f"Around line {m2.group(1)}."
    return None
