import ast
import copy
import inspect
import json
import os
import subprocess
import sys
import tempfile
import time
from typing import Any, Dict, List, Optional

# ---- Execution limits -------------------------------------------------------------------
# The user's code runs in a separate, locked-down Python process (see
# trace_python_code). These limits keep a bad program from hurting the server.
RECORD_STEPS = 32            # steps we keep for the animation
SOFT_DEADLINE_S = 1.5        # in-worker: stop tracing and report "may not terminate"
HARD_TIMEOUT_S = 3.0         # parent: kill the worker no matter what
MAX_EVENTS = 2_000_000       # in-worker: line events before we declare non-termination
MEMORY_LIMIT_MB = 256        # RLIMIT_AS inside the worker (POSIX)


class TraceExecutionError(Exception):
    """The user's program could not be run safely (timeout, crash, resource limit)."""


class _StopTrace(BaseException):
    """Raised from the trace function to abort a runaway program.
    BaseException so a user's `except Exception:` cannot swallow it."""


SAFE_BUILTINS: Dict[str, Any] = {
    "len": len,
    "range": range,
    "min": min,
    "max": max,
    "sum": sum,
    "sorted": sorted,
    "enumerate": enumerate,
    "zip": zip,
    "abs": abs,
    "int": int,
    "float": float,
    "str": str,
    "bool": bool,
    "list": list,
    "dict": dict,
    "set": set,
    "tuple": tuple,
    "round": round,
    "reversed": reversed,
    "all": all,
    "any": any,
    "print": lambda *args, **kwargs: None,
}

BLOCKED_NAMES = {
    "__import__", "eval", "exec", "compile", "open", "input",
    "getattr", "setattr", "delattr", "globals", "locals", "vars", "dir",
    "os", "sys", "subprocess", "shutil", "pathlib", "socket", "http",
}


# Attributes that expose frames / code objects / tracebacks. They do not start with
# "__", so the dunder rule alone would let `gen.gi_frame.f_back.f_globals` through.
BLOCKED_ATTRS = {
    "gi_frame", "gi_code", "gi_yieldfrom", "cr_frame", "cr_code", "cr_await",
    "ag_frame", "ag_code", "f_back", "f_globals", "f_locals", "f_builtins",
    "f_code", "f_trace", "tb_frame", "tb_next", "func_globals", "func_code",
    "mro",
}


class UnsafeCodeError(Exception):
    pass


def _validate_ast(tree: ast.AST) -> None:
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            raise UnsafeCodeError("Imports are disabled in the visual sandbox.")
        if isinstance(node, ast.Name) and node.id in BLOCKED_NAMES:
            raise UnsafeCodeError(f"Identifier '{node.id}' is not allowed in the visual sandbox.")
        if isinstance(node, ast.Attribute) and (node.attr.startswith("__") or node.attr in BLOCKED_ATTRS or node.attr.startswith("co_")):
            raise UnsafeCodeError(f"Attribute '{node.attr}' is not allowed in the visual sandbox.")


def _parse_input_array(input_data: Optional[str]) -> List[int]:
    arr: List[int] = []
    if input_data:
        cleaned = input_data.replace("[", "").replace("]", "").replace("{", "").replace("}", "").replace(",", " ")
        for part in cleaned.split():
            p = part.strip()
            if p and (p.isdigit() or (p.startswith("-") and p[1:].isdigit())):
                arr.append(int(p))
    return arr or [8, 3, 7, 2, 5, 1]


def _extract_primary_array(local_vars: Dict[str, Any], fallback: List[int]) -> List[int]:
    preferred_keys = ("arr", "nums", "a", "data", "res", "result", "s", "seen", "window")
    for k in preferred_keys:
        if k in local_vars and isinstance(local_vars[k], (list, tuple, set)):
            items = []
            for x in local_vars[k]:
                if isinstance(x, (int, float)) and not isinstance(x, bool):
                    items.append(int(x))
            if items or isinstance(local_vars[k], (list, set)):
                return items[:16]
    for k, v in local_vars.items():
        if not k.startswith("_") and isinstance(v, (list, tuple, set)):
            items = [int(x) for x in v if isinstance(x, (int, float)) and not isinstance(x, bool)]
            if items:
                return items[:16]
    return list(fallback)


def _format_vars(local_vars: Dict[str, Any]) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for k, v in local_vars.items():
        if k.startswith("_") or callable(v):
            continue
        try:
            if isinstance(v, (int, float, bool)):
                out[k] = v
            elif isinstance(v, str):
                out[k] = v[:80]
            elif isinstance(v, (list, tuple)):
                out[k] = str(list(v)[:8])
            elif isinstance(v, set):
                out[k] = "{" + ", ".join(map(str, sorted(v)[:8])) + "}"
            elif isinstance(v, dict):
                items = list(v.items())[:6]
                out[k] = "{" + ", ".join(f"{repr(dk)}: {repr(dv)}" for dk, dv in items) + "}"
            else:
                out[k] = str(v)[:60]
        except Exception:
            out[k] = "<unserializable>"
    return out


def _trace_in_process(
    code: str,
    input_data: Optional[str] = None,
    target: Optional[int] = None,
    algorithm_name: Optional[str] = None,
    max_steps: int = RECORD_STEPS,
) -> Optional[Dict[str, Any]]:
    """
    Execute user Python with sys.settrace() and record line numbers, locals and
    array mutations. MUST run inside the isolated worker process (see
    trace_python_code), never in the web server process.

    - The first `max_steps` events are recorded for the animation.
    - The program keeps running after that so the FINAL state is correct, until it
      finishes or hits the soft deadline / event budget (then it is reported as
      "may not terminate").
    Returns None if the code fails validation or yields too little to animate.
    """
    raw_code = (code or "").strip()
    if not raw_code:
        return None

    try:
        tree = ast.parse(raw_code, filename="<user_code>", mode="exec")
        _validate_ast(tree)
        compiled = compile(tree, filename="<user_code>", mode="exec")
    except Exception:
        return None

    lines = [l.rstrip() for l in raw_code.splitlines()]
    sample_arr = _parse_input_array(input_data)
    sample_target = target if target is not None else (sample_arr[len(sample_arr) // 2] if sample_arr else 5)

    deadline = time.monotonic() + SOFT_DEADLINE_S
    budget = {"events": 0, "stopped": False}

    def _check_budget() -> None:
        budget["events"] += 1
        if budget["events"] > MAX_EVENTS or (budget["events"] & 0x3FF == 0 and time.monotonic() > deadline):
            budget["stopped"] = True
            raise _StopTrace()

    # Phase 1: define functions / run module level under a guard-only tracer.
    def guard(frame, event, arg):
        _check_budget()
        return guard

    t_start = time.monotonic()
    stdout_buf: List[str] = []

    def _safe_print(*args, **kwargs):
        if len(stdout_buf) < 100:
            sep = str(kwargs.get("sep", " "))
            line = sep.join(str(a) for a in args)[:500]
            stdout_buf.append(line)

    run_builtins = dict(SAFE_BUILTINS)
    run_builtins["print"] = _safe_print
    namespace: Dict[str, Any] = {"__builtins__": run_builtins}
    old_trace = sys.gettrace()
    try:
        sys.settrace(guard)
        exec(compiled, namespace, namespace)
    except _StopTrace:
        raise TraceExecutionError(
            f"Your code did not finish within {SOFT_DEADLINE_S:.1f}s (possible infinite loop at the top level)."
        )
    except Exception:
        return None
    finally:
        sys.settrace(old_trace)

    user_fn = None
    for name, obj in namespace.items():
        if not name.startswith("_") and callable(obj) and getattr(obj, "__module__", None) != "builtins":
            user_fn = obj
            break

    steps: List[Dict[str, Any]] = []
    prev_arr: List[int] = list(sample_arr)
    omitted = 0
    final_arr: Optional[List[int]] = None
    final_ret: Any = None
    seen_states: Dict[Any, int] = {}
    repeated_state_detected = False
    stalled_info: Optional[Dict[str, str]] = None

    def tracer(frame, event, arg):
        nonlocal prev_arr, omitted, final_arr, final_ret, repeated_state_detected, stalled_info
        if frame.f_code.co_filename != "<user_code>":
            return tracer
        _check_budget()
        if event == "call":
            return tracer
        if event not in ("line", "return"):
            return tracer

        # Past the recording cap: keep executing (cheaply) so the final state is right.
        if len(steps) >= max_steps:
            omitted += 1
            if event == "return":
                try:
                    cur = _extract_primary_array(
                        {k: v for k, v in frame.f_locals.items() if not k.startswith("_")}, final_arr or prev_arr)
                    final_arr, final_ret = list(cur), arg
                except Exception:
                    pass
            return tracer

        lineno = max(1, min(len(lines), frame.f_lineno))
        line_text = lines[lineno - 1].strip() if 1 <= lineno <= len(lines) else ""

        try:
            curr_locals = copy.deepcopy({k: v for k, v in frame.f_locals.items() if not k.startswith("_")})
        except Exception:
            curr_locals = {k: v for k, v in frame.f_locals.items() if not k.startswith("_")}

        curr_arr = _extract_primary_array(curr_locals, prev_arr)

        # Invariant check: track repeated execution state (lineno + simple variables)
        simple_vars = tuple(sorted((k, v) for k, v in curr_locals.items() if isinstance(v, (int, str, float, bool))))
        state_key = (lineno, simple_vars)
        seen_states[state_key] = seen_states.get(state_key, 0) + 1
        step_warning: Optional[str] = None
        step_hint: Optional[str] = None

        if seen_states[state_key] >= 3 and not repeated_state_detected:
            repeated_state_detected = True
            left_v = curr_locals.get("left")
            mid_v = curr_locals.get("mid")
            if left_v is not None and mid_v is not None and left_v == mid_v:
                stalled_info = {
                    "warning": "⚠ SEARCH SPACE DID NOT SHRINK: Infinite loop detected at left=mid.",
                    "socratic_hint": "Notice that mid remains equal to left when right - left == 1. How does left = mid affect the search space? In standard binary search, left = mid + 1 is required to advance.",
                }
            else:
                stalled_info = {
                    "warning": "⚠ REPEATED STATE DETECTED: Execution loop is repeating without progress.",
                    "socratic_hint": "Check the loop update and boundary condition. Make sure variables strictly advance towards termination.",
                }
            step_warning = stalled_info["warning"]
            step_hint = stalled_info["socratic_hint"]

        # Infer active indices from common index variable names
        active: List[int] = []
        for idx_key in ("i", "j", "k", "left", "right", "mid", "low", "high", "minIdx", "min_idx", "p"):
            val = curr_locals.get(idx_key)
            if isinstance(val, int) and not isinstance(val, bool) and 0 <= val < len(curr_arr):
                if val not in active:
                    active.append(val)

        # Determine step type from state delta and line syntax
        step_type = "execute"
        if event == "return":
            step_type = "found" if arg not in (None, False, [], -1) else "done"
        elif curr_arr != prev_arr and len(curr_arr) == len(prev_arr):
            diff_indices = [idx for idx, (a, b) in enumerate(zip(prev_arr, curr_arr)) if a != b]
            if len(diff_indices) >= 2:
                step_type = "swap"
                active = diff_indices[:2]
            else:
                step_type = "insert"
        elif line_text.startswith(("if ", "elif ", "while ")):
            step_type = "compare"

        msg = f"Line {lineno}: {line_text}" if line_text else f"Executed line {lineno}"
        if event == "return":
            msg = f"Returned {arg}"

        step_dict: Dict[str, Any] = {
            "step": len(steps) + 1,
            "line": lineno,
            "type": step_type,
            "array": list(curr_arr),
            "active": active,
            "vars": _format_vars(curr_locals),
            "message": msg,
            "stdout_upto": len(stdout_buf),
            "narration": {
                "english": msg,
                "hinglish": f"Line {lineno} execute hui: {line_text or 'return'}."
            },
        }
        if step_warning:
            step_dict["warning"] = step_warning
        if step_hint:
            step_dict["socratic_hint"] = step_hint

        # Check if any local variable is a dict (Hash Map / Two Sum pattern)
        dict_entries = []
        for dk, dv in curr_locals.items():
            if isinstance(dv, dict):
                dict_entries = [{"key": k, "value": v, "status": "default"} for k, v in list(dv.items())[:10]]
                break

        has_hashmap = bool(dict_entries or any(k in raw_code.lower() for k in ("two_sum", "twosum", "unordered_map", "hashmap", "dict(")))
        if has_hashmap:
            comp_val = curr_locals.get("comp") or curr_locals.get("complement")
            found_key = None
            if comp_val is not None:
                for entry in dict_entries:
                    if str(entry["key"]) == str(comp_val):
                        entry["status"] = "found"
                        found_key = comp_val
            step_dict["visualizer"] = "array_hashmap"
            step_dict["hashMapState"] = {
                "entries": dict_entries,
                "lookupKey": comp_val,
                "foundKey": found_key,
                "complement": comp_val,
                "target": sample_target,
            }

        steps.append(step_dict)
        prev_arr = list(curr_arr)
        return tracer

    terminated = True
    runtime_error: Optional[str] = None
    try:
        sys.settrace(tracer)
        if user_fn is not None:
            sig = inspect.signature(user_fn)
            params = list(sig.parameters.keys())
            if len(params) == 0:
                user_fn()
            elif len(params) == 1:
                user_fn(list(sample_arr))
            else:
                user_fn(list(sample_arr), sample_target)
        else:
            # Top-level script execution under trace
            exec(compiled, {"__builtins__": SAFE_BUILTINS}, {})
    except _StopTrace:
        terminated = False
    except Exception as e:
        # The learner's program crashed (IndexError, MemoryError, ...). Keep the partial
        # trace and tell them what happened - this is exactly what a debugger is for.
        terminated = False
        runtime_error = f"{type(e).__name__}: {e}"[:160]
    finally:
        sys.settrace(old_trace)

    if len(steps) < 2:
        return None

    notice: Optional[str] = None
    is_failure = bool(runtime_error or not terminated or repeated_state_detected)

    if runtime_error:
        notice = f"Your program stopped with an error: {runtime_error}. Showing the steps up to that point."
        steps[-1]["message"] = f"{steps[-1]['message']}  ⚠ then: {runtime_error}"
        steps[-1]["warning"] = f"⚠ RUNTIME ERROR: {runtime_error}"
        steps[-1]["socratic_hint"] = f"Inspect variables at line {steps[-1]['line']} right before execution crashed."
    elif not terminated:
        notice = (f"Stopped after {SOFT_DEADLINE_S:.1f}s: this program did not finish "
                  f"(possible infinite loop). Showing its first {len(steps)} steps.")
        if stalled_info:
            steps[-1]["warning"] = stalled_info["warning"]
            steps[-1]["socratic_hint"] = stalled_info["socratic_hint"]
        else:
            steps[-1]["warning"] = "⚠ TIME LIMIT EXCEEDED: Execution did not terminate."
            steps[-1]["socratic_hint"] = "Check loop termination conditions and ensure indices advance toward termination."
    else:
        if omitted:
            # Program finished; add one closing step carrying the REAL final state.
            end_arr = final_arr if final_arr is not None else steps[-1]["array"]
            steps.append({
                "step": len(steps) + 1,
                "line": steps[-1]["line"],
                "type": "found" if final_ret not in (None, False, [], -1) else "done",
                "array": list(end_arr),
                "active": [],
                "vars": {},
                "message": f"Program finished ({omitted} intermediate steps not shown)." + (f" Returned {final_ret}." if final_ret is not None else ""),
                "narration": {
                    "english": f"The program finished. {omitted} intermediate steps are not shown; this is the real final state.",
                    "hinglish": f"Program pura ho gaya. {omitted} beech ke steps nahi dikhaye gaye; yeh asli final state hai.",
                },
            })
            notice = f"Showing the first {RECORD_STEPS} steps plus the real final state ({omitted} steps omitted)."
        steps[-1]["type"] = "done" if steps[-1]["type"] != "found" else "found"
        steps[-1]["sorted"] = list(range(len(steps[-1]["array"])))

    fn_title = user_fn.__name__.replace("_", " ").title() if user_fn else "Python Live Trace"
    summary = f"Exact runtime trace captured via Python sys.settrace ({len(steps)} steps)."
    if notice:
        summary += " " + notice

    trace_mode = "failure" if is_failure else "verified"
    trace_badge = "🔴 FAILURE TRACE" if is_failure else "🟢 VERIFIED TRACE"
    trace_badge_desc = (
        f"Captured execution failure: {runtime_error or 'infinite loop / stalled state'}."
        if is_failure else
        "Captured from execution state with verified array operations."
    )

    warnings_list = []
    if stalled_info:
        warnings_list.append(stalled_info["warning"])
    elif runtime_error:
        warnings_list.append(f"⚠ RUNTIME ERROR: {runtime_error}")

    return {
        "algorithm_name": algorithm_name if algorithm_name and algorithm_name != "AI Custom Code" else fn_title,
        "language": "python",
        "code_lines": lines,
        "complexity": {"time": "Traced", "space": "Traced"},
        "explanation_summary": summary,
        "steps": steps,
        "terminated": terminated,
        "trace_notice": notice,
        "stdout": stdout_buf,
        "runtime_ms": round((time.monotonic() - t_start) * 1000.0, 2),
        "visualizer": "array_hashmap" if any(s.get("visualizer") == "array_hashmap" for s in steps) else "array",
        "trace_mode": trace_mode,
        "trace_badge": trace_badge,
        "trace_badge_description": trace_badge_desc,
        "warnings": warnings_list,
        "verified": not is_failure,
    }


# ---------------------------------------------------------------------------------------
# Process isolation
# ---------------------------------------------------------------------------------------
def _apply_worker_limits() -> None:
    """Called first thing inside the worker process (POSIX only; best effort)."""
    try:
        import resource
        mem = MEMORY_LIMIT_MB * 1024 * 1024
        cpu = int(HARD_TIMEOUT_S) + 1
        resource.setrlimit(resource.RLIMIT_AS, (mem, mem))
        resource.setrlimit(resource.RLIMIT_CPU, (cpu, cpu))
        resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))   # cannot write files
        resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    except Exception:
        pass


def _worker_main() -> None:
    """Entry point of the isolated worker: JSON on stdin -> JSON on stdout."""
    _apply_worker_limits()
    try:
        req = json.loads(sys.stdin.read())
        result = _trace_in_process(
            code=req.get("code", ""),
            input_data=req.get("input_data"),
            target=req.get("target"),
            algorithm_name=req.get("algorithm_name"),
            max_steps=int(req.get("max_steps", RECORD_STEPS)),
        )
        out = {"ok": True, "result": result}
    except BaseException as e:  # noqa: BLE001 - never let the worker crash noisily
        out = {"ok": False, "error": type(e).__name__, "message": str(e)}
    sys.stdout.write(json.dumps(out, default=str))
    sys.stdout.flush()


def trace_python_code(
    code: str,
    input_data: Optional[str] = None,
    target: Optional[int] = None,
    algorithm_name: Optional[str] = None,
    max_steps: int = RECORD_STEPS,
) -> Optional[Dict[str, Any]]:
    """
    Trace user Python in an isolated subprocess.

    Returns the trace dict, or None if the code is invalid/unsupported (the caller
    may then use another provider). Raises TraceExecutionError if the program had to
    be killed (timeout / resource limit) so the caller can tell the learner, instead
    of silently substituting a made-up trace.
    """
    if not (code or "").strip():
        return None

    payload = json.dumps({
        "code": code, "input_data": input_data, "target": target,
        "algorithm_name": algorithm_name, "max_steps": max_steps,
    })
    env = {k: os.environ[k] for k in ("SYSTEMROOT", "PATH") if k in os.environ}
    env["PYTHONIOENCODING"] = "utf-8"
    env["PYTHONDONTWRITEBYTECODE"] = "1"

    with tempfile.TemporaryDirectory(prefix="algomentor_") as workdir:
        try:
            proc = subprocess.run(
                [sys.executable, "-I", os.path.abspath(__file__)],
                input=payload, capture_output=True, text=True,
                timeout=HARD_TIMEOUT_S, cwd=workdir, env=env,
            )
        except subprocess.TimeoutExpired:
            raise TraceExecutionError(
                f"Your code ran for more than {HARD_TIMEOUT_S:.0f} seconds and was stopped "
                "(infinite loop or a very heavy computation?)."
            )

    if proc.returncode != 0:
        # Killed by a resource limit (SIGXCPU/SIGKILL/SIGSEGV on POSIX) or interpreter crash.
        raise TraceExecutionError(
            "Your code exceeded the sandbox limits (time or memory) and was stopped."
        )
    try:
        data = json.loads(proc.stdout.strip().splitlines()[-1])
    except Exception:
        return None
    if not data.get("ok"):
        if data.get("error") == "TraceExecutionError":
            raise TraceExecutionError(data.get("message") or "Your code could not be run safely.")
        return None
    return data.get("result")


if __name__ == "__main__":
    _worker_main()
