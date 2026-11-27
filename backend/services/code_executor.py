"""
AlgoMentor AI — Unified Secure Code Execution Engine (Phase 1)
Supports Python, C++, Java with language normalization, security guards,
standardized execution responses, deterministic output comparison, and multi-test runner.
"""
from __future__ import annotations

import ast
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional

from services.cpp_compiler import compile_and_run_cpp
from services.java_compiler import compile_and_run_java


# Security Limits
MAX_CODE_SIZE_BYTES = 64 * 1024       # 64 KB
MAX_INPUT_SIZE_BYTES = 10 * 1024      # 10 KB
MAX_OUTPUT_SIZE_BYTES = 32 * 1024     # 32 KB
DEFAULT_TIMEOUT_SECONDS = 3.0

SUPPORTED_LANGUAGES = {"python", "cpp", "java"}

LANGUAGE_ALIASES = {
    "py": "python",
    "python": "python",
    "python3": "python",
    "c++": "cpp",
    "cpp": "cpp",
    "cplusplus": "cpp",
    "java": "java",
}

BLOCKED_PYTHON_MODULES = {
    "os", "subprocess", "shutil", "socket", "http", "urllib",
    "requests", "httpx", "pty", "posix", "ctypes", "multiprocessing",
    "threading", "signal", "importlib"
}

BLOCKED_PYTHON_CALLS = {
    "eval", "exec", "compile", "open", "__import__", "getattr", "setattr", "delattr"
}


class UnsupportedLanguageError(Exception):
    """Raised when an unknown or unsupported language is requested."""


class CodeSecurityError(Exception):
    """Raised when submitted code violates safety constraints or size limits."""


@dataclass
class ExecutionResult:
    status: str              # accepted | wrong_answer | compilation_error | runtime_error | timeout | output_limit | internal_error
    language: str            # python | cpp | java
    stdout: str
    stderr: str
    execution_time_ms: Optional[float]
    memory_kb: Optional[int] # null when not available, never fabricated
    exit_code: Optional[int]


def normalize_language(lang: Optional[str]) -> str:
    """Normalize language aliases; raise UnsupportedLanguageError if invalid."""
    if not lang:
        raise UnsupportedLanguageError("Language must be specified (python, cpp, or java).")
    cleaned = lang.strip().lower()
    normalized = LANGUAGE_ALIASES.get(cleaned)
    if not normalized or normalized not in SUPPORTED_LANGUAGES:
        valid_list = ", ".join(sorted(SUPPORTED_LANGUAGES))
        raise UnsupportedLanguageError(
            f"Unsupported language '{lang}'. AlgoMentor supports: {valid_list}."
        )
    return normalized


def validate_code_submission(code: str, language: str, input_data: Optional[str] = None) -> None:
    """Enforce size limits and basic language security guards."""
    if not code or not code.strip():
        raise CodeSecurityError("Code submission cannot be empty.")
    if len(code.encode("utf-8")) > MAX_CODE_SIZE_BYTES:
        raise CodeSecurityError(f"Code size exceeds the maximum limit of {MAX_CODE_SIZE_BYTES // 1024} KB.")
    if input_data and len(input_data.encode("utf-8")) > MAX_INPUT_SIZE_BYTES:
        raise CodeSecurityError(f"Input size exceeds the maximum limit of {MAX_INPUT_SIZE_BYTES // 1024} KB.")

    if language == "python":
        _validate_python_ast(code)


def _validate_python_ast(code: str) -> None:
    try:
        tree = ast.parse(code)
    except SyntaxError:
        # Syntax errors are handled naturally by the python runner/compiler
        return

    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            for alias in getattr(node, "names", []):
                mod = alias.name.split(".")[0]
                if mod in BLOCKED_PYTHON_MODULES:
                    raise CodeSecurityError(f"Security restriction: Import of '{mod}' is not allowed in sandbox.")
            if isinstance(node, ast.ImportFrom) and node.module:
                mod = node.module.split(".")[0]
                if mod in BLOCKED_PYTHON_MODULES:
                    raise CodeSecurityError(f"Security restriction: Import from '{mod}' is not allowed in sandbox.")

        if isinstance(node, ast.Name) and node.id in BLOCKED_PYTHON_CALLS:
            raise CodeSecurityError(f"Security restriction: '{node.id}' is blocked in student execution sandbox.")

        if isinstance(node, ast.Attribute) and (node.attr.startswith("__") and node.attr.endswith("__")):
            if node.attr not in ("__init__", "__str__", "__repr__", "__len__", "__getitem__", "__eq__", "__lt__", "__gt__"):
                raise CodeSecurityError(f"Security restriction: Access to internal attribute '{node.attr}' is forbidden.")


def _truncate_output(text: str) -> Tuple[str, bool]:
    encoded = text.encode("utf-8")
    if len(encoded) > MAX_OUTPUT_SIZE_BYTES:
        truncated = encoded[:MAX_OUTPUT_SIZE_BYTES].decode("utf-8", errors="ignore")
        return truncated + "\n... [Output truncated: size limit exceeded]", True
    return text, False


def _execute_python_safe(code: str, stdin_data: str, timeout: float = DEFAULT_TIMEOUT_SECONDS) -> ExecutionResult:
    t0 = time.monotonic()
    safe_env = {k: os.environ[k] for k in ("SYSTEMROOT", "PATH", "TEMP", "TMP") if k in os.environ}
    safe_env["PYTHONIOENCODING"] = "utf-8"
    safe_env["PYTHONDONTWRITEBYTECODE"] = "1"

    with tempfile.TemporaryDirectory() as tmpdir:
        script_file = os.path.join(tmpdir, "solution.py")
        with open(script_file, "w", encoding="utf-8") as f:
            f.write(code)

        try:
            res = subprocess.run(
                [sys.executable, "-I", script_file],
                input=stdin_data,
                capture_output=True,
                text=True,
                timeout=timeout,
                env=safe_env,
                cwd=tmpdir,
            )
        except subprocess.TimeoutExpired:
            return ExecutionResult(
                status="timeout",
                language="python",
                stdout="",
                stderr=f"Execution timed out after {timeout} seconds (Time Limit Exceeded).",
                execution_time_ms=round(timeout * 1000, 2),
                memory_kb=None,
                exit_code=-1,
            )
        except Exception as exc:
            return ExecutionResult(
                status="internal_error",
                language="python",
                stdout="",
                stderr=f"Sandbox execution failed: {str(exc)}",
                execution_time_ms=round((time.monotonic() - t0) * 1000, 2),
                memory_kb=None,
                exit_code=1,
            )

    elapsed_ms = round((time.monotonic() - t0) * 1000, 2)
    stdout_clean, truncated = _truncate_output(res.stdout)
    stderr_clean = res.stderr.strip()

    if truncated:
        return ExecutionResult(
            status="output_limit",
            language="python",
            stdout=stdout_clean,
            stderr=stderr_clean,
            execution_time_ms=elapsed_ms,
            memory_kb=None,
            exit_code=res.returncode,
        )

    if res.returncode != 0:
        is_syntax = "SyntaxError" in stderr_clean or "IndentationError" in stderr_clean
        return ExecutionResult(
            status="compilation_error" if is_syntax else "runtime_error",
            language="python",
            stdout=stdout_clean,
            stderr=stderr_clean,
            execution_time_ms=elapsed_ms,
            memory_kb=None,
            exit_code=res.returncode,
        )

    return ExecutionResult(
        status="accepted",
        language="python",
        stdout=stdout_clean,
        stderr=stderr_clean,
        execution_time_ms=elapsed_ms,
        memory_kb=None,
        exit_code=0,
    )


async def execute_code(
    code: str,
    language: str,
    stdin_data: str = "",
    timeout: float = DEFAULT_TIMEOUT_SECONDS,
) -> ExecutionResult:
    """
    Execute user code safely across Python, C++, or Java.
    Enforces validation, timeout limits, and standardized response.
    """
    norm_lang = normalize_language(language)
    validate_code_submission(code, norm_lang, stdin_data)

    if norm_lang == "python":
        import asyncio
        return await asyncio.to_thread(_execute_python_safe, code, stdin_data, timeout)

    elif norm_lang == "cpp":
        t0 = time.monotonic()
        try:
            # compile_and_run_cpp takes input_data; for stdin passing we can pass raw text
            cres = await compile_and_run_cpp(code, input_data=stdin_data)
            elapsed = cres.get("runtime_ms", round((time.monotonic() - t0) * 1000, 2))
            verdict = cres.get("verdict", "")

            if not cres.get("compiled", False):
                return ExecutionResult(
                    status="compilation_error",
                    language="cpp",
                    stdout="",
                    stderr=cres.get("compile_error") or cres.get("stderr") or "Compilation failed.",
                    execution_time_ms=elapsed,
                    memory_kb=None,
                    exit_code=1,
                )
            if verdict == "Time Limit Exceeded":
                return ExecutionResult(
                    status="timeout",
                    language="cpp",
                    stdout="\n".join(cres.get("stdout") or []),
                    stderr="Execution timed out (Time Limit Exceeded).",
                    execution_time_ms=elapsed,
                    memory_kb=None,
                    exit_code=-1,
                )
            if verdict == "Runtime Error":
                return ExecutionResult(
                    status="runtime_error",
                    language="cpp",
                    stdout="\n".join(cres.get("stdout") or []),
                    stderr=cres.get("stderr") or "Runtime error during execution.",
                    execution_time_ms=elapsed,
                    memory_kb=None,
                    exit_code=1,
                )

            stdout_text = "\n".join(cres.get("stdout") or [])
            # If final_array is available and stdout is empty, format it
            if not stdout_text and cres.get("final_array"):
                stdout_text = json.dumps(cres["final_array"])
            elif not stdout_text and cres.get("return_value") is not None:
                stdout_text = str(cres["return_value"])

            stdout_clean, trunc = _truncate_output(stdout_text)
            return ExecutionResult(
                status="output_limit" if trunc else "accepted",
                language="cpp",
                stdout=stdout_clean,
                stderr=cres.get("stderr", ""),
                execution_time_ms=elapsed,
                memory_kb=None,
                exit_code=0,
            )
        except Exception as exc:
            return ExecutionResult(
                status="internal_error",
                language="cpp",
                stdout="",
                stderr=f"C++ judge service error: {str(exc)}",
                execution_time_ms=round((time.monotonic() - t0) * 1000, 2),
                memory_kb=None,
                exit_code=1,
            )

    elif norm_lang == "java":
        t0 = time.monotonic()
        try:
            jres = await compile_and_run_java(code, stdin_data=stdin_data, timeout=timeout)
            elapsed = jres.get("runtime_ms", round((time.monotonic() - t0) * 1000, 2))
            verdict = jres.get("verdict", "")

            if not jres.get("compiled", False):
                return ExecutionResult(
                    status="compilation_error",
                    language="java",
                    stdout="",
                    stderr=jres.get("compile_error") or jres.get("stderr") or "Java compilation failed.",
                    execution_time_ms=elapsed,
                    memory_kb=None,
                    exit_code=jres.get("exit_code", 1),
                )
            if verdict == "Time Limit Exceeded":
                return ExecutionResult(
                    status="timeout",
                    language="java",
                    stdout=jres.get("stdout", ""),
                    stderr="Execution timed out (Time Limit Exceeded).",
                    execution_time_ms=elapsed,
                    memory_kb=None,
                    exit_code=-1,
                )
            if verdict == "Runtime Error":
                return ExecutionResult(
                    status="runtime_error",
                    language="java",
                    stdout=jres.get("stdout", ""),
                    stderr=jres.get("stderr") or "Runtime error during execution.",
                    execution_time_ms=elapsed,
                    memory_kb=None,
                    exit_code=jres.get("exit_code", 1),
                )

            stdout_clean, trunc = _truncate_output(jres.get("stdout", ""))
            return ExecutionResult(
                status="output_limit" if trunc else "accepted",
                language="java",
                stdout=stdout_clean,
                stderr=jres.get("stderr", ""),
                execution_time_ms=elapsed,
                memory_kb=None,
                exit_code=0,
            )
        except Exception as exc:
            return ExecutionResult(
                status="internal_error",
                language="java",
                stdout="",
                stderr=f"Java judge service error: {str(exc)}",
                execution_time_ms=round((time.monotonic() - t0) * 1000, 2),
                memory_kb=None,
                exit_code=1,
            )

    raise UnsupportedLanguageError(f"Unsupported language '{language}'.")


def compare_output(actual: str, expected: str) -> bool:
    """
    Deterministic output comparison.
    Normalizes harmless whitespace and newlines, but preserves semantic content.
    Also handles bracketed array formatting like [1, 2, 3] vs [1,2,3].
    """
    if actual is None or expected is None:
        return actual == expected

    # Line-by-line whitespace strip
    act_lines = [line.rstrip() for line in str(actual).strip().splitlines() if line.strip() != ""]
    exp_lines = [line.rstrip() for line in str(expected).strip().splitlines() if line.strip() != ""]

    if act_lines == exp_lines:
        return True

    # Check if single line representation matches ignoring spaces between commas/brackets
    act_flat = re.sub(r"\s+", " ", " ".join(act_lines)).strip()
    exp_flat = re.sub(r"\s+", " ", " ".join(exp_lines)).strip()
    if act_flat == exp_flat:
        return True

    # Try parsing both as JSON or numbers if applicable
    try:
        act_json = json.loads(act_flat)
        exp_json = json.loads(exp_flat)
        if act_json == exp_json:
            return True
    except Exception:
        pass

    return False


async def run_test_cases(
    code: str,
    language: str,
    test_cases: List[Dict[str, Any]],
    timeout: float = DEFAULT_TIMEOUT_SECONDS,
) -> Dict[str, Any]:
    """
    Run multiple test cases against a submission.
    Does not stop at the first failure.
    Returns summary and detailed per-test results.
    """
    results: List[Dict[str, Any]] = []
    passed_count = 0

    for i, tc in enumerate(test_cases):
        inp = str(tc.get("input", ""))
        expected = str(tc.get("expected_output", tc.get("expected", "")))
        label = tc.get("label", f"Test Case #{i + 1}")
        is_edge = bool(tc.get("is_edge", tc.get("isEdge", False)))

        exec_res = await execute_code(code, language, stdin_data=inp, timeout=timeout)

        if exec_res.status in ("compilation_error", "internal_error"):
            # If compilation error, all remaining tests fail with the same compilation error
            results.append({
                "label": label,
                "input": inp,
                "expected_output": expected,
                "actual_output": exec_res.stdout,
                "status": exec_res.status,
                "execution_time_ms": exec_res.execution_time_ms,
                "is_edge": is_edge,
                "error": exec_res.stderr,
            })
            # Fill remaining with compilation error
            for remaining in test_cases[i + 1:]:
                results.append({
                    "label": remaining.get("label", f"Test Case #{len(results) + 1}"),
                    "input": str(remaining.get("input", "")),
                    "expected_output": str(remaining.get("expected_output", remaining.get("expected", ""))),
                    "actual_output": "",
                    "status": exec_res.status,
                    "execution_time_ms": 0.0,
                    "is_edge": bool(remaining.get("is_edge", remaining.get("isEdge", False))),
                    "error": exec_res.stderr,
                })
            break

        is_match = False
        if exec_res.status == "accepted":
            is_match = compare_output(exec_res.stdout, expected)
            final_status = "passed" if is_match else "wrong_answer"
        else:
            final_status = exec_res.status

        if is_match:
            passed_count += 1

        results.append({
            "label": label,
            "input": inp,
            "expected_output": expected,
            "actual_output": exec_res.stdout.strip(),
            "status": final_status,
            "execution_time_ms": exec_res.execution_time_ms,
            "is_edge": is_edge,
            "error": exec_res.stderr if final_status != "passed" else None,
        })

    total = len(test_cases)
    pass_pct = round((passed_count / total * 100), 1) if total > 0 else 0.0

    return {
        "total": total,
        "total_tests": total,
        "passed": passed_count,
        "passed_tests": passed_count,
        "failed": total - passed_count,
        "failed_tests": total - passed_count,
        "pass_percentage": pass_pct,
        "results": results,
    }
