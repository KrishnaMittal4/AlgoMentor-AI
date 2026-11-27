"""
Automated Adversarial Counterexample Finder.
Generates edge & random inputs (empty, single, duplicates, negatives, reverse-sorted),
runs user Python code safely via `trace_python_code`, compares against a reference oracle,
and returns the smallest failing counterexample for Visual Debugger.
"""
from __future__ import annotations

import random
from typing import Any, Callable, Dict, List, Optional

from services.python_tracer import trace_python_code, TraceExecutionError


def _oracle_sort(arr: List[int]) -> List[int]:
    return sorted(arr)


def _oracle_move_zeroes(arr: List[int]) -> List[int]:
    nz = [x for x in arr if x != 0]
    return nz + [0] * (len(arr) - len(nz))


def _oracle_reverse(arr: List[int]) -> List[int]:
    return list(reversed(arr))


def _oracle_prefix_sum(arr: List[int]) -> List[int]:
    out = list(arr)
    for i in range(1, len(out)):
        out[i] += out[i - 1]
    return out


ORACLES: Dict[str, Callable[[List[int]], List[int]]] = {
    "bubble": _oracle_sort,
    "selection": _oracle_sort,
    "insertion": _oracle_sort,
    "sort": _oracle_sort,
    "move_zeroes": _oracle_move_zeroes,
    "reverse": _oracle_reverse,
    "prefix": _oracle_prefix_sum,
}


def _pick_oracle(problem_id: str) -> Callable[[List[int]], List[int]]:
    pid = (problem_id or "").lower()
    for key, fn in ORACLES.items():
        if key in pid:
            return fn
    return _oracle_sort


def generate_adversarial_inputs(seed: int = 42) -> List[List[int]]:
    rng = random.Random(seed)
    candidates: List[List[int]] = [
        [],
        [1],
        [2, 1],
        [5, 5, 5],
        [-3, -1, -2],
        [4, 3, 2, 1],
        [0, 1, 0, 3, 0],
    ]
    for size in (4, 6, 8):
        candidates.append([rng.randint(-10, 20) for _ in range(size)])
    # Sort by length ascending so we return the smallest counterexample first
    candidates.sort(key=len)
    return candidates


def find_counterexample(code: str, problem_id: str = "sort") -> Dict[str, Any]:
    oracle = _pick_oracle(problem_id)
    inputs = generate_adversarial_inputs()

    for arr in inputs:
        inp_str = ", ".join(str(x) for x in arr) if arr else "[]"
        expected = oracle(arr)
        try:
            res = trace_python_code(code, inp_str)
        except TraceExecutionError as exc:
            return {
                "found": True,
                "input": inp_str,
                "expected": expected,
                "actual": [],
                "reason": str(exc),
            }

        if res is None:
            return {
                "found": True,
                "input": inp_str,
                "expected": expected,
                "actual": [],
                "reason": "Code could not be executed safely.",
            }

        if not res.get("terminated", True):
            return {
                "found": True,
                "input": inp_str,
                "expected": expected,
                "actual": res["steps"][-1]["array"] if res.get("steps") else [],
                "reason": res.get("trace_notice") or "Program did not terminate cleanly.",
            }

        actual = res["steps"][-1]["array"] if res.get("steps") else []
        if actual != expected:
            return {
                "found": True,
                "input": inp_str,
                "expected": expected,
                "actual": actual,
                "reason": f"Output {actual} != expected {expected} on input [{inp_str}].",
            }

    return {
        "found": False,
        "tested_cases": len(inputs),
        "reason": f"Passed all {len(inputs)} adversarial & random test cases.",
    }
