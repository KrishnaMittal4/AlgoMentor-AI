# Sandbox + Honest Verdicts

## Problems fixed
1. `while True: pass` (or any runaway code) hung the server; the async route froze all users.
2. The C++ "tracer" replayed a canonical algorithm for any code containing keywords, so buggy C++ passed the Practice Lab.
3. A trace cut at 32 steps ended on a half-finished array, giving false "NEEDS REVIEW" for correct code on longer inputs.

## Changes
**Python tracer (`services/python_tracer.py`)**
- Runs in a separate `python -I` subprocess: clean env, empty temp cwd, RLIMIT_AS 256 MB, RLIMIT_CPU, no file writes (POSIX), 3 s hard timeout.
- Soft deadline / event budget inside the worker; the abort is a `BaseException`, so user `except Exception:` cannot swallow it.
- Records the first 32 steps, keeps running so the real final state is shown; reports `terminated=false` + notice for non-terminating code or runtime errors (IndexError etc.).
- AST filter now also blocks frame/code/traceback attributes (`gi_frame`, `f_back`, `f_globals`, `co_*` ...).
- Raises `TraceExecutionError` -> API returns HTTP 422 with the reason, instead of silently substituting an AI-invented trace.

**Server**: tracing runs via `asyncio.to_thread`, so one slow request no longer blocks others.

**C++ tracer**: strips comments/strings; simulates only code that matches the canonical ascending bubble / min-selection / `left <= right` binary-search structure. Anything else returns `None`.

**API**: every visualize response now has `trace_exactness` (`exact_runtime` | `pattern_simulation` | `ai_estimate`), `terminated`, `trace_notice`.

**UI**: Practice shows PASS / NEEDS REVIEW only for exact traces; otherwise UNVERIFIED with an explanation. Debugger and Animator show the notice. `api()` now surfaces the server's error detail (`ApiError`).

## Known limits
- The Python sandbox is defense in depth, not a security boundary. For a public deployment run the backend container with no network, read-only filesystem, non-root user and CPU/memory limits.
- C++ is still not executed. Real C++ verification needs a container sandbox (e.g. Piston or Judge0), never native execution on the web host.

## Tests
`backend/tests/test_sandbox.py` (15 new tests). Full suite: 35 passed.
