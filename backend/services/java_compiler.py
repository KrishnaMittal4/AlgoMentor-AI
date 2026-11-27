"""
Java Compiler & Runner Service for AlgoMentor AI.
Executes Java code using:
  1. Local `javac` + `java` if available in PATH, or
  2. Remote Wandbox sandbox API (`openjdk-jdk-21+35`).
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx

WANDBOX_URL = os.getenv("WANDBOX_URL", "https://wandbox.org/api/compile.json")
WANDBOX_TIMEOUT = httpx.Timeout(connect=5.0, read=18.0, write=5.0, pool=3.0)


def _detect_java_class(code: str) -> Optional[str]:
    """Detect top-level class name in user code."""
    m = re.search(r"\bclass\s+([A-Za-z_]\w*)", code)
    return m.group(1) if m else None


def _build_java_source(code: str) -> Tuple[str, str]:
    """
    Ensure the Java source has a non-public class named Solution or Prog,
    so Wandbox (which writes prog.java) and local compiler compile without file-name mismatch.
    """
    clean = code
    # If the class is declared public, remove 'public' keyword so prog.java compiles
    clean = re.sub(r"\bpublic\s+class\b", "class", clean)

    class_name = _detect_java_class(clean)
    if not class_name:
        # User supplied a raw snippet or method without class wrapper
        clean = (
            "import java.util.*;\n"
            "class Solution {\n"
            "    public static void main(String[] args) {\n"
            f"{clean}\n"
            "    }\n"
            "}\n"
        )
        class_name = "Solution"

    return clean, class_name


def _run_local_java(source: str, class_name: str, stdin_data: str, timeout: float = 3.0) -> Dict[str, Any]:
    javac_path = shutil.which("javac")
    java_path = shutil.which("java")
    if not javac_path or not java_path:
        raise RuntimeError("Local javac/java not available on PATH")

    t0 = time.monotonic()
    with tempfile.TemporaryDirectory() as tmpdir:
        src_file = os.path.join(tmpdir, f"{class_name}.java")
        with open(src_file, "w", encoding="utf-8") as f:
            f.write(source)

        comp = subprocess.run(
            [javac_path, "-encoding", "UTF-8", src_file],
            capture_output=True,
            text=True,
            timeout=10.0,
        )
        if comp.returncode != 0:
            return {
                "compiled": False,
                "verdict": "Compile Error",
                "compile_error": comp.stderr.strip() or comp.stdout.strip(),
                "stdout": "",
                "stderr": comp.stderr.strip(),
                "runtime_ms": round((time.monotonic() - t0) * 1000, 2),
                "exit_code": comp.returncode,
                "provider_used": "local-javac",
            }

        try:
            run_res = subprocess.run(
                [java_path, "-cp", tmpdir, class_name],
                input=stdin_data,
                capture_output=True,
                text=True,
                timeout=timeout,
            )
        except subprocess.TimeoutExpired:
            return {
                "compiled": True,
                "verdict": "Time Limit Exceeded",
                "compile_error": None,
                "stdout": "",
                "stderr": f"Execution timed out ({timeout}s limit).",
                "runtime_ms": round(timeout * 1000, 2),
                "exit_code": -1,
                "provider_used": "local-java",
            }

        elapsed = round((time.monotonic() - t0) * 1000, 2)
        if run_res.returncode != 0:
            return {
                "compiled": True,
                "verdict": "Runtime Error",
                "compile_error": None,
                "stdout": run_res.stdout,
                "stderr": run_res.stderr.strip() or f"Exited with code {run_res.returncode}",
                "runtime_ms": elapsed,
                "exit_code": run_res.returncode,
                "provider_used": "local-java",
            }

        return {
            "compiled": True,
            "verdict": "Executed",
            "compile_error": None,
            "stdout": run_res.stdout,
            "stderr": run_res.stderr.strip(),
            "runtime_ms": elapsed,
            "exit_code": 0,
            "provider_used": "local-java",
        }


async def _run_wandbox_java(source: str, stdin_data: str) -> Dict[str, Any]:
    t0 = time.monotonic()
    payload = {
        "compiler": "openjdk-jdk-21+35",
        "code": source,
        "stdin": stdin_data,
    }
    async with httpx.AsyncClient(timeout=WANDBOX_TIMEOUT) as client:
        res = await client.post(WANDBOX_URL, json=payload)
        res.raise_for_status()
        data = res.json()

    elapsed = round((time.monotonic() - t0) * 1000, 2)
    comp_err = (data.get("compiler_error") or "").strip()
    status_str = str(data.get("status", "0"))
    signal = (data.get("signal") or "").strip()

    if comp_err and not data.get("program_output") and status_str != "0":
        return {
            "compiled": False,
            "verdict": "Compile Error",
            "compile_error": comp_err,
            "stdout": "",
            "stderr": comp_err,
            "runtime_ms": elapsed,
            "exit_code": 1,
            "provider_used": "wandbox-openjdk",
        }

    if signal in ("SIGKILL", "SIGXCPU"):
        return {
            "compiled": True,
            "verdict": "Time Limit Exceeded",
            "compile_error": None,
            "stdout": "",
            "stderr": f"Execution stopped ({signal}).",
            "runtime_ms": elapsed,
            "exit_code": -1,
            "provider_used": "wandbox-openjdk",
        }

    prog_out = data.get("program_output") or ""
    prog_err = (data.get("program_error") or "").strip()

    if status_str != "0" or signal:
        return {
            "compiled": True,
            "verdict": "Runtime Error",
            "compile_error": None,
            "stdout": prog_out,
            "stderr": prog_err or f"Exited with status {status_str}",
            "runtime_ms": elapsed,
            "exit_code": int(status_str) if status_str.isdigit() else 1,
            "provider_used": "wandbox-openjdk",
        }

    return {
        "compiled": True,
        "verdict": "Executed",
        "compile_error": None,
        "stdout": prog_out,
        "stderr": prog_err,
        "runtime_ms": elapsed,
        "exit_code": 0,
        "provider_used": "wandbox-openjdk",
    }


async def compile_and_run_java(
    code: str,
    stdin_data: str = "",
    timeout: float = 3.0,
) -> Dict[str, Any]:
    """Compile and execute Java code via local javac/java or remote Wandbox openjdk."""
    source, class_name = _build_java_source(code)

    if shutil.which("javac") and shutil.which("java"):
        try:
            return _run_local_java(source, class_name, stdin_data, timeout)
        except Exception:
            pass

    return await _run_wandbox_java(source, stdin_data)
