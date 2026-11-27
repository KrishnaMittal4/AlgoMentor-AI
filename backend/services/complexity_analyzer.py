"""
Hybrid DSA Complexity Analyzer for AlgoMentor AI.
Uses AST structural analysis, loop nesting counters, halving-loop detection,
recursion detection, and collection allocation heuristics.
Returns deterministic confidence-rated complexity estimates or 'unknown'.
"""
from __future__ import annotations

import ast
import re
from typing import Any, Dict, Optional


def analyze_complexity(code: str, language: str = "python") -> Dict[str, Any]:
    """
    Hybrid static analysis of time and space complexity.
    Returns:
      {
        "time_complexity": "O(log n)",
        "space_complexity": "O(1)",
        "confidence": 0.85,
        "explanation": "...",
        "source": "deterministic"
      }
    """
    clean_code = code or ""
    lang = (language or "python").lower()

    if lang == "python":
        return _analyze_python_ast_complexity(clean_code)
    else:
        return _analyze_heuristic_complexity(clean_code, lang)


def _analyze_python_ast_complexity(code: str) -> Dict[str, Any]:
    try:
        tree = ast.parse(code)
    except SyntaxError:
        return _analyze_heuristic_complexity(code, "python")

    # Detect recursion
    func_names = set()
    recursive_funcs = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef):
            func_names.add(node.name)

    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef):
            for child in ast.walk(node):
                if isinstance(child, ast.Call) and isinstance(child.func, ast.Name) and child.func.id == node.name:
                    recursive_funcs.add(node.name)

    # Detect loops and maximum loop nesting depth
    class LoopNestingVisitor(ast.NodeVisitor):
        def __init__(self):
            self.current_depth = 0
            self.max_depth = 0
            self.has_halving_update = False
            self.has_sorting = False
            self.has_hash_map = False
            self.has_dp_table = False

        def visit_For(self, node):
            self.current_depth += 1
            if self.current_depth > self.max_depth:
                self.max_depth = self.current_depth
            self.generic_visit(node)
            self.current_depth -= 1

        def visit_While(self, node):
            self.current_depth += 1
            if self.current_depth > self.max_depth:
                self.max_depth = self.current_depth
            # Check for halving: mid = (left + right) // 2 or left = mid + 1
            for child in ast.walk(node):
                if isinstance(child, ast.BinOp) and isinstance(child.op, (ast.FloorDiv, ast.RShift)):
                    self.has_halving_update = True
            self.generic_visit(node)
            self.current_depth -= 1

        def visit_Call(self, node):
            if isinstance(node.func, ast.Name):
                if node.func.id in ("sorted",):
                    self.has_sorting = True
                if node.func.id in ("dict", "set"):
                    self.has_hash_map = True
            elif isinstance(node.func, ast.Attribute):
                if node.func.attr in ("sort",):
                    self.has_sorting = True
            self.generic_visit(node)

        def visit_Dict(self, node):
            self.has_hash_map = True
            self.generic_visit(node)

        def visit_ListComp(self, node):
            # 2D list comprehension e.g. [[0]*m for _ in range(n)]
            if any(isinstance(c, ast.ListComp) for c in ast.walk(node)):
                self.has_dp_table = True
            self.generic_visit(node)

    visitor = LoopNestingVisitor()
    visitor.visit(tree)

    # Check for binary search signatures in while loop
    if visitor.max_depth == 1 and visitor.has_halving_update:
        return {
            "time_complexity": "O(log n)",
            "space_complexity": "O(1)",
            "confidence": 0.88,
            "explanation": "Single while-loop with logarithmic search-space halving step (binary search).",
            "source": "deterministic",
        }

    # Sorting present + linear scan
    if visitor.has_sorting:
        time_c = "O(n log n)"
        space_c = "O(n)" if visitor.has_hash_map else "O(1)"
        return {
            "time_complexity": time_c,
            "space_complexity": space_c,
            "confidence": 0.85,
            "explanation": "Explicit sorting call contributes O(n log n) baseline time.",
            "source": "deterministic",
        }

    # Nested loops
    if visitor.max_depth >= 3:
        return {
            "time_complexity": "O(n³)",
            "space_complexity": "O(n)" if visitor.has_hash_map else "O(1)",
            "confidence": 0.85,
            "explanation": f"Three levels of nested iteration detected (max depth {visitor.max_depth}).",
            "source": "deterministic",
        }
    elif visitor.max_depth == 2:
        return {
            "time_complexity": "O(n²)",
            "space_complexity": "O(n)" if visitor.has_hash_map else "O(1)",
            "confidence": 0.88,
            "explanation": "Nested loops detected: outer and inner iterations each scale with input length.",
            "source": "deterministic",
        }

    # Recursive function with branching
    if recursive_funcs:
        # Check if 2 recursive calls in same function
        branching = False
        for node in ast.walk(tree):
            if isinstance(node, ast.FunctionDef) and node.name in recursive_funcs:
                calls = [c for c in ast.walk(node) if isinstance(c, ast.Call) and isinstance(c.func, ast.Name) and c.func.id == node.name]
                if len(calls) >= 2:
                    branching = True
        if branching:
            return {
                "time_complexity": "O(2^n)",
                "space_complexity": "O(n)",
                "confidence": 0.80,
                "explanation": "Branching recursion with multiple recursive calls per frame (binary recursion tree).",
                "source": "deterministic",
            }
        return {
            "time_complexity": "O(n)",
            "space_complexity": "O(n)",
            "confidence": 0.78,
            "explanation": "Linear recursion traversing down to base case (call stack depth O(n)).",
            "source": "deterministic",
        }

    # Single loop
    if visitor.max_depth == 1:
        space_c = "O(n)" if visitor.has_hash_map else "O(1)"
        return {
            "time_complexity": "O(n)",
            "space_complexity": space_c,
            "confidence": 0.84,
            "explanation": "Single linear loop traversal through input elements.",
            "source": "deterministic",
        }

    # No loops and no recursion -> O(1)
    if visitor.max_depth == 0 and not recursive_funcs:
        return {
            "time_complexity": "O(1)",
            "space_complexity": "O(1)",
            "confidence": 0.90,
            "explanation": "Direct arithmetic or constant-time operations with no loops or recursion.",
            "source": "deterministic",
        }

    return {
        "time_complexity": "unknown",
        "space_complexity": "unknown",
        "confidence": 0.30,
        "explanation": "Complex control-flow structure could not be bounded with high deterministic confidence.",
        "source": "deterministic",
    }


def _analyze_heuristic_complexity(code: str, language: str) -> Dict[str, Any]:
    c = code.lower()

    # Binary search pattern
    if re.search(r"while\s*\(.*(left|low|l)\s*<=\s*(right|high|r)", c) and ("mid" in c or "/ 2" in c or ">> 1" in c):
        return {
            "time_complexity": "O(log n)",
            "space_complexity": "O(1)",
            "confidence": 0.86,
            "explanation": "Binary search interval halving (`mid = (left + right) / 2`).",
            "source": "deterministic",
        }

    # Sorting
    if "std::sort" in c or "arrays.sort" in c or "collections.sort" in c:
        return {
            "time_complexity": "O(n log n)",
            "space_complexity": "O(n)" if ("unordered_map" in c or "hashmap" in c) else "O(1)",
            "confidence": 0.85,
            "explanation": "Native standard library comparison sort (`O(n log n)`).",
            "source": "deterministic",
        }

    # Nested loops
    for_count = len(re.findall(r"\bfor\s*\(", c))
    while_count = len(re.findall(r"\bwhile\s*\(", c))
    total_loops = for_count + while_count

    # Check if nested by indentation or braces
    has_nested = False
    nested_match = re.search(r"for\s*\([^)]*\)\s*\{[^{}]*for\s*\(", c) or re.search(r"for\s+.*:\s*\n\s+.*for\s+", code)
    if nested_match:
        has_nested = True

    if has_nested or total_loops >= 2:
        has_hash = "unordered_map" in c or "hashmap" in c or "hashset" in c or "dict" in c
        return {
            "time_complexity": "O(n²)",
            "space_complexity": "O(n)" if has_hash else "O(1)",
            "confidence": 0.82,
            "explanation": "Nested loops iterate quadratically across elements.",
            "source": "deterministic",
        }

    if total_loops == 1:
        has_hash = "unordered_map" in c or "hashmap" in c or "hashset" in c or "set" in c
        return {
            "time_complexity": "O(n)",
            "space_complexity": "O(n)" if has_hash else "O(1)",
            "confidence": 0.83,
            "explanation": "Single loop scanning the input array linearly.",
            "source": "deterministic",
        }

    if total_loops == 0 and "return" in c:
        return {
            "time_complexity": "O(1)",
            "space_complexity": "O(1)",
            "confidence": 0.80,
            "explanation": "Constant-time direct evaluation with no loops.",
            "source": "deterministic",
        }

    return {
        "time_complexity": "unknown",
        "space_complexity": "unknown",
        "confidence": 0.25,
        "explanation": "Could not infer exact complexity bounds deterministically.",
        "source": "deterministic",
    }
