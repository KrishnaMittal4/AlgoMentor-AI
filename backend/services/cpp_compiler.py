"""
Stage B — Real C++ Compiler & Judge Service
Compiles and executes C++ code via:
  1. Local `g++` if available on PATH, or
  2. Remote Piston sandbox API (https://emkc.org/api/v2/piston/execute).
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx

WANDBOX_URL = os.getenv("WANDBOX_URL", "https://wandbox.org/api/compile.json")
WANDBOX_TIMEOUT = httpx.Timeout(connect=4.0, read=15.0, write=4.0, pool=3.0)


def _parse_int_list(input_data: Optional[str]) -> List[int]:
    arr: List[int] = []
    if input_data:
        cleaned = (
            input_data.replace("[", "")
            .replace("]", "")
            .replace("{", "")
            .replace("}", "")
            .replace(",", " ")
        )
        for part in cleaned.split():
            p = part.strip()
            if p and (p.isdigit() or (p.startswith("-") and p[1:].isdigit())):
                arr.append(int(p))
    return arr or [8, 3, 7, 2, 5, 1]


def _detect_cpp_function(code: str) -> Optional[Tuple[str, str, int]]:
    """
    Detect top-level user function: (return_type, func_name, param_count).
    Skips `main`.
    """
    pattern = re.compile(
        r"\b(void|int|bool|long|double)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{"
    )
    for m in pattern.finditer(code):
        ret_type, name, params = m.group(1), m.group(2), m.group(3).strip()
        if name == "main":
            continue
        param_count = 0 if not params else len([p for p in params.split(",") if p.strip()])
        return ret_type, name, param_count
    return None


def build_cpp_harness(code: str, input_data: Optional[str], target: Optional[int]) -> str:
    """Wrap user C++ function with a minimal driver if `main()` is not already defined."""
    if re.search(r"\bint\s+main\s*\(", code):
        return code

    arr = _parse_int_list(input_data)
    tgt = target if target is not None else (arr[len(arr) // 2] if arr else 0)
    fn_info = _detect_cpp_function(code)

    headers = ""
    for inc in ("<iostream>", "<vector>", "<algorithm>", "<unordered_map>", "<unordered_set>", "<stack>", "<queue>"):
        if inc not in code:
            headers += f"#include {inc}\n"
    if "using namespace std;" not in code:
        headers += "using namespace std;\n"

    arr_literal = ", ".join(str(x) for x in arr)
    if fn_info is None:
        call_block = "    // No function signature detected\n"
    else:
        ret_type, fn_name, param_count = fn_info
        call_args = "arr" if param_count <= 1 else "arr, target"
        if ret_type == "void":
            call_block = f"    {fn_name}({call_args});\n"
        else:
            call_block = (
                f"    auto __ret = {fn_name}({call_args});\n"
                f'    cout << "\\n__ALGOMENTOR_RET__:" << __ret << "\\n";\n'
            )

    driver = (
        f"\nint main() {{\n"
        f"    vector<int> arr = {{{arr_literal}}};\n"
        f"    int target = {tgt};\n"
        f"{call_block}"
        f'    cout << "\\n__ALGOMENTOR_ARR__:[";\n'
        f"    for (size_t i = 0; i < arr.size(); ++i) {{\n"
        f'        if (i) cout << ",";\n'
        f"        cout << arr[i];\n"
        f"    }}\n"
        f'    cout << "]\\n";\n'
        f"    return 0;\n"
        f"}}\n"
    )
    return headers + "\n" + code + "\n" + driver


def _parse_markers(stdout_raw: str) -> Tuple[List[str], List[int], Optional[int]]:
    """Extract user stdout lines, __ALGOMENTOR_ARR__, and __ALGOMENTOR_RET__."""
    user_lines: List[str] = []
    final_arr: List[int] = []
    ret_val: Optional[int] = None

    for line in stdout_raw.splitlines():
        if line.startswith("__ALGOMENTOR_ARR__:"):
            try:
                final_arr = json.loads(line.split(":", 1)[1].strip())
            except Exception:
                pass
        elif line.startswith("__ALGOMENTOR_RET__:"):
            try:
                ret_val = int(line.split(":", 1)[1].strip())
            except Exception:
                pass
        else:
            if line.strip() != "":
                user_lines.append(line)
    return user_lines, final_arr, ret_val


def _compile_local_gpp(source: str, gpp_path: str) -> Dict[str, Any]:
    t0 = time.monotonic()
    with tempfile.TemporaryDirectory() as tmpdir:
        src_path = os.path.join(tmpdir, "main.cpp")
        exe_path = os.path.join(tmpdir, "main.exe" if os.name == "nt" else "main")
        with open(src_path, "w", encoding="utf-8") as f:
            f.write(source)

        comp = subprocess.run(
            [gpp_path, "-std=c++17", "-O2", src_path, "-o", exe_path],
            capture_output=True,
            text=True,
            timeout=10,
        )
        if comp.returncode != 0:
            return {
                "compiled": False,
                "verdict": "Compile Error",
                "compile_error": comp.stderr.strip() or comp.stdout.strip(),
                "stdout": [],
                "stderr": comp.stderr.strip(),
                "final_array": [],
                "return_value": None,
                "runtime_ms": round((time.monotonic() - t0) * 1000, 2),
                "provider_used": "local-g++",
            }

        try:
            run_res = subprocess.run(
                [exe_path],
                capture_output=True,
                text=True,
                timeout=2.5,
            )
        except subprocess.TimeoutExpired:
            return {
                "compiled": True,
                "verdict": "Time Limit Exceeded",
                "compile_error": None,
                "stdout": [],
                "stderr": "Execution timed out (2.5s limit).",
                "final_array": [],
                "return_value": None,
                "runtime_ms": 2500.0,
                "provider_used": "local-g++",
            }

        elapsed = round((time.monotonic() - t0) * 1000, 2)
        user_lines, final_arr, ret_val = _parse_markers(run_res.stdout)
        if run_res.returncode != 0:
            return {
                "compiled": True,
                "verdict": "Runtime Error",
                "compile_error": None,
                "stdout": user_lines,
                "stderr": run_res.stderr.strip() or f"Exited with code {run_res.returncode}",
                "final_array": final_arr,
                "return_value": ret_val,
                "runtime_ms": elapsed,
                "provider_used": "local-g++",
            }

        return {
            "compiled": True,
            "verdict": "Executed",
            "compile_error": None,
            "stdout": user_lines,
            "stderr": run_res.stderr.strip(),
            "final_array": final_arr,
            "return_value": ret_val,
            "runtime_ms": elapsed,
            "provider_used": "local-g++",
        }


async def _compile_wandbox(source: str) -> Dict[str, Any]:
    t0 = time.monotonic()
    payload = {
        "compiler": "gcc-head",
        "options": "warning,c++17",
        "code": source,
    }
    async with httpx.AsyncClient(timeout=WANDBOX_TIMEOUT) as client:
        res = await client.post(WANDBOX_URL, json=payload)
        res.raise_for_status()
        data = res.json()

    elapsed = round((time.monotonic() - t0) * 1000, 2)
    comp_err = (data.get("compiler_error") or "").strip()
    # If compiler_error is present and status is empty/missing or program didn't run
    if comp_err and not data.get("program_output") and data.get("status") != "0":
        return {
            "compiled": False,
            "verdict": "Compile Error",
            "compile_error": comp_err,
            "stdout": [],
            "stderr": comp_err,
            "final_array": [],
            "return_value": None,
            "runtime_ms": elapsed,
            "provider_used": "wandbox-gcc",
        }

    signal = (data.get("signal") or "").strip()
    if signal in ("SIGKILL", "SIGXCPU"):
        return {
            "compiled": True,
            "verdict": "Time Limit Exceeded",
            "compile_error": None,
            "stdout": [],
            "stderr": f"Execution stopped ({signal}).",
            "final_array": [],
            "return_value": None,
            "runtime_ms": elapsed,
            "provider_used": "wandbox-gcc",
        }

    prog_out = data.get("program_output") or ""
    prog_err = (data.get("program_error") or "").strip()
    user_lines, final_arr, ret_val = _parse_markers(prog_out)
    status_str = str(data.get("status", "0"))
    if status_str != "0" or signal:
        return {
            "compiled": True,
            "verdict": "Runtime Error",
            "compile_error": None,
            "stdout": user_lines,
            "stderr": prog_err or f"Exited with status {status_str} {signal}".strip(),
            "final_array": final_arr,
            "return_value": ret_val,
            "runtime_ms": elapsed,
            "provider_used": "wandbox-gcc",
        }

    return {
        "compiled": True,
        "verdict": "Executed",
        "compile_error": None,
        "stdout": user_lines,
        "stderr": prog_err,
        "final_array": final_arr,
        "return_value": ret_val,
        "runtime_ms": elapsed,
        "provider_used": "wandbox-gcc",
    }


async def compile_and_run_cpp(
    code: str,
    input_data: Optional[str] = None,
    target: Optional[int] = None,
) -> Dict[str, Any]:
    """Compile and run C++ code using local g++ if installed, otherwise Wandbox gcc-head."""
    source = build_cpp_harness(code, input_data, target)
    gpp_path = shutil.which("g++")
    if gpp_path:
        return _compile_local_gpp(source, gpp_path)
    return await _compile_wandbox(source)
