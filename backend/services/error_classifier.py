"""
AlgoMentor AI — Error Classification Engine (Phase 1)
Classifies compilation, runtime, and algorithmic errors with confidence ratings,
source attribution (deterministic vs nlp), and beginner-friendly breakdowns.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional


COMPILATION_CATEGORIES = {
    "Syntax Error",
    "Missing Semicolon",
    "Undefined Variable",
    "Type Error",
    "Missing Import",
    "Invalid Function Signature",
}

RUNTIME_CATEGORIES = {
    "Index Out of Bounds",
    "Null/None Access",
    "Division by Zero",
    "Stack Overflow",
    "Memory Error",
    "Invalid Input Handling",
}

ALGORITHMIC_CATEGORIES = {
    "Wrong Answer",
    "Infinite Loop / Timeout",
    "Incorrect Boundary Update",
    "Off-by-One",
    "Wrong Base Case",
    "Incorrect Initialization",
    "Overflow Risk",
}


def _extract_line_hint(msg: str) -> Optional[str]:
    m = re.search(r"line\s+(\d+)", msg, re.I)
    if m:
        return f"Line {m.group(1)}"
    m2 = re.search(r":(\d+):\d+:", msg)
    if m2:
        return f"Line {m2.group(1)}"
    return None


def classify_error(
    error_message: Optional[str] = None,
    code: Optional[str] = None,
    verdict: Optional[str] = None,
    diagnostics: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Classify an error into one of the standardized categories:
    Compilation:
      Syntax Error, Missing Semicolon, Undefined Variable, Type Error, Missing Import, Invalid Function Signature
    Runtime:
      Index Out of Bounds, Null/None Access, Division by Zero, Stack Overflow, Memory Error, Invalid Input Handling
    Algorithmic:
      Wrong Answer, Infinite Loop / Timeout, Incorrect Boundary Update, Off-by-One, Wrong Base Case, Incorrect Initialization, Overflow Risk
    """
    raw_err = (error_message or "").strip()
    diag_text = " ".join(diagnostics or []).strip()
    combined = f"{raw_err} {diag_text} {verdict or ''}".lower()
    code_str = (code or "").strip()

    line_hint = _extract_line_hint(raw_err) or "Check the most recently modified lines."

    # Helper to build consistent return dictionary
    def _make_result(category: str, group: str, conf: float, src: str, expl: str, loc: str, hint_txt: str, act: str, b_what: str, b_why: str, b_hint: str):
        return {
            "category": category,
            "error_type": category,
            "type_group": group,
            "confidence": conf,
            "source": src,
            "explanation": expl,
            "possible_location": loc,
            "hint": hint_txt,
            "action": act,
            "suggested_action": act,
            "original_error": raw_err,
            "beginner_breakdown": {
                "what": b_what,
                "problem": expl,
                "why": b_why,
                "why_this_happens": b_why,
                "hint": b_hint,
                "how_to_fix": act,
            },
        }

    # 1. Compilation: Missing Semicolon
    if "expected ';'" in combined or "missing ';'" in combined or "error: expected ';'" in raw_err:
        return _make_result(
            category="Missing Semicolon",
            group="compilation",
            conf=0.98,
            src="deterministic",
            expl="A statement is missing a terminating semicolon (';').",
            loc=line_hint,
            hint_txt="Check the line directly above the reported line for an unclosed statement or missing semicolon.",
            act="Add the missing semicolon and re-compile.",
            b_what="Missing Semicolon",
            b_why="C++ and Java require semicolons to mark the end of an instruction.",
            b_hint="Check the end of the previous line.",
        )

    # 2. Compilation: Undefined Variable
    if "nameerror" in combined or "was not declared in this scope" in combined or "cannot find symbol" in combined:
        var_match = re.search(r"name '(\w+)' is not defined", raw_err) or re.search(r"'(\w+)' was not declared", raw_err)
        var_name = f" '{var_match.group(1)}'" if var_match else ""
        return _make_result(
            category="Undefined Variable",
            group="compilation",
            conf=0.96,
            src="deterministic",
            expl=f"Variable{var_name} was used before being declared or initialized.",
            loc=line_hint,
            hint_txt=f"Ensure{var_name} is spelled correctly and declared within the current scope before use.",
            act=f"Declare or initialize{var_name} before referencing it.",
            b_what="Undefined Variable",
            b_why="The compiler encountered an unknown variable identifier.",
            b_hint=f"Check spelling and declaration scope of{var_name}.",
        )

    # 3. Compilation: Missing Import
    if "modulenotfounderror" in combined or "import" in combined and "cannot find" in combined:
        return _make_result(
            category="Missing Import",
            group="compilation",
            conf=0.95,
            src="deterministic",
            expl="A required library module or header file was not imported.",
            loc="Top of source file",
            hint_txt="Include the required package (e.g., `#include <vector>` or `import java.util.*`).",
            act="Add the missing import at the top of your code.",
            b_what="Missing Import",
            b_why="The data structure or function lives in a module that was not imported.",
            b_hint="Check standard library includes.",
        )

    # 4. Compilation: Type Error
    if "typeerror" in combined or "incompatible types" in combined or "cannot convert" in combined:
        return _make_result(
            category="Type Error",
            group="compilation",
            conf=0.92,
            src="deterministic",
            expl="An operation was performed on incompatible data types (e.g., adding string to int).",
            loc=line_hint,
            hint_txt="Verify variable data types and function argument types match expected signatures.",
            act="Cast or convert the variable to the required type.",
            b_what="Type Error",
            b_why="Operation or assignment between mismatched data types.",
            b_hint="Verify return types and variable types.",
        )

    # 5. Compilation: General Syntax Error
    if "syntaxerror" in combined or "compile error" in combined or "parse error" in combined:
        return _make_result(
            category="Syntax Error",
            group="compilation",
            conf=0.94,
            src="deterministic",
            expl="The code violates language grammar rules and could not be parsed.",
            loc=line_hint,
            hint_txt="Check for unmatched brackets '()', '{}', '[]', quotes, or indentation errors.",
            act="Fix syntax on the indicated line.",
            b_what="Syntax Error",
            b_why="Invalid language syntax prevents code from compiling.",
            b_hint="Check unclosed brackets or colons.",
        )

    # 6. Runtime: Index Out of Bounds / Indexing Error
    if "indexerror" in combined or "out of range" in combined or "out-of-bounds" in combined or "arrayindexoutofboundsexception" in combined:
        return _make_result(
            category="Index Out of Bounds",
            group="runtime",
            conf=0.95,
            src="deterministic",
            expl="Your code is trying to access an array position that does not exist.",
            loc=line_hint,
            hint_txt="Check loop condition (`< len(arr)` vs `<= len(arr)`) and look-ahead indices like `i + 1`.",
            act="Ensure index stays strictly below array size before indexing.",
            b_what="Index Out of Bounds",
            b_why="Array has size n; indexing at n or negative index without support crashes.",
            b_hint="Change `<= len` to `< len` or guard `i + 1 < len`.",
        )

    # 7. Runtime: Division by Zero
    if "zerodivisionerror" in combined or "/ by zero" in combined or "arithmeticexception" in combined:
        return _make_result(
            category="Division by Zero",
            group="runtime",
            conf=0.97,
            src="deterministic",
            expl="A division or modulo operation was performed with a denominator of 0.",
            loc=line_hint,
            hint_txt="Add a check `if denominator != 0` before performing division or modulo.",
            act="Guard against zero divisor.",
            b_what="Division by Zero",
            b_why="Dividing any number by 0 is mathematically undefined and throws an exception.",
            b_hint="Check divisor variable values.",
        )

    # 8. Runtime: Null / None Access
    if "nullpointerexception" in combined or "attributeerror: 'nonetype'" in combined or "has no attribute" in combined:
        return _make_result(
            category="Null/None Access",
            group="runtime",
            conf=0.94,
            src="deterministic",
            expl="Attempted to dereference or access a member of a null/None reference.",
            loc=line_hint,
            hint_txt="Ensure object or pointer is checked (`if node is not None:`) before accessing properties.",
            act="Add null check guard before member access.",
            b_what="Null/None Pointer Access",
            b_why="Calling methods or accessing fields on an empty reference crashes.",
            b_hint="Add `if (node != null)` check.",
        )

    # 9. Runtime: Stack Overflow
    if "recursionerror" in combined or "stack overflow" in combined or "maximum recursion depth exceeded" in combined:
        return _make_result(
            category="Stack Overflow",
            group="runtime",
            conf=0.96,
            src="deterministic",
            expl="Recursive function called itself too many times without hitting a base case.",
            loc="Recursive function definition",
            hint_txt="Check base case termination condition and verify recursive arguments strictly decrease/shrink.",
            act="Add base case at the very top of the recursive function.",
            b_what="Stack Overflow (Recursion Error)",
            b_why="Recursion went infinitely deep because the base case was never reached.",
            b_hint="Ensure recursive call moves toward the base case.",
        )

    # 10. Algorithmic: Infinite Loop / Timeout
    if "time limit exceeded" in combined or "timeout" in combined or "did not terminate" in combined:
        return _make_result(
            category="Infinite Loop",
            group="algorithmic",
            conf=0.93,
            src="deterministic",
            expl="Execution exceeded the time limit. A loop condition is likely never terminating.",
            loc="Core while/for loop update",
            hint_txt="Ensure the loop invariant guarantees strictly monotonic progress toward the exit condition on every iteration.",
            act="Verify that loop variables change every single iteration.",
            b_what="Infinite Loop / Timeout",
            b_why="The loop condition stays true forever, hanging execution.",
            b_hint="Step through in Visual Debugger to see which variable stops advancing.",
        )

    # 11. Algorithmic: Incorrect Boundary Update
    if "left = mid" in code_str and "left = mid + 1" not in code_str:
        return _make_result(
            category="Incorrect Boundary Update",
            group="algorithmic",
            conf=0.91,
            src="deterministic",
            expl="`left = mid` can stall the binary-search interval when `left == mid`, causing an infinite loop.",
            loc="Binary search while-loop pointer update",
            hint_txt="Depending on your interval invariant, use `left = mid + 1` to ensure the search range shrinks.",
            act="Update pointer past `mid` using `left = mid + 1`.",
            b_what="Incorrect Boundary Update",
            b_why="Integer division rounds down, so when right = left + 1, mid equals left. Updating left = mid doesn't change anything.",
            b_hint="Use left = mid + 1.",
        )

    # 12. Algorithmic: Off-by-One
    if ("left < right" in code_str and "left <= right" not in code_str) or "off-by-one" in combined:
        return _make_result(
            category="Off-by-One Error",
            group="algorithmic",
            conf=0.88,
            src="nlp",
            expl="Loop condition or boundary check stops one element too early or too late.",
            loc="Loop condition boundary (`<` vs `<=`)",
            hint_txt="Test what happens when the target is at the very first (index 0) or very last (index n-1) position.",
            act="Check if boundary should be `<` or `<=`.",
            b_what="Off-by-One Error",
            b_why="The boundary check skips the final candidate or goes 1 position too far.",
            b_hint="Trace a 1-element input.",
        )

    # 13. Algorithmic: Wrong Answer
    if "wrong answer" in combined or "wrong_answer" in combined or verdict == "Wrong Answer":
        return _make_result(
            category="Wrong Answer",
            group="algorithmic",
            conf=0.85,
            src="deterministic",
            expl="The code ran to completion without crashing, but the output did not match expected output.",
            loc="Return statement or state accumulator",
            hint_txt="Compare your actual output against the expected output on failing test cases.",
            act="Trace failing input in Visual Debugger.",
            b_what="Wrong Answer",
            b_why="Program logic produced an incorrect value.",
            b_hint="Check edge cases like empty array or duplicate elements.",
        )

    # Fallback: Invalid Input Handling
    return _make_result(
        category="Invalid Input Handling",
        group="algorithmic",
        conf=0.70,
        src="nlp",
        expl="Program failed to handle specific boundary inputs or unusual constraints.",
        loc="Input validation or initialization check",
        hint_txt="Consider zero, negative numbers, empty arrays, or single-element inputs.",
        act="Add explicit guards at the start of your function.",
        b_what="Invalid Input Handling",
        b_why="Boundary conditions may cause unexpected behavior.",
        b_hint="Test with edge-case inputs.",
    )
