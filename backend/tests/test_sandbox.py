"""Tests for the code-execution sandbox, trace honesty and server responsiveness."""
import asyncio
import time

import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from services.python_tracer import trace_python_code, TraceExecutionError
from services.cpp_tracer import trace_cpp_code

client = TestClient(app)

BUBBLE = (
    "def bubble(arr):\n    n = len(arr)\n    for i in range(n):\n"
    "        for j in range(n - 1 - i):\n            if arr[j] > arr[j + 1]:\n"
    "                arr[j], arr[j + 1] = arr[j + 1], arr[j]\n    return arr\n"
)
CPP_BUBBLE = (
    "void bubbleSort(vector<int>& a){ int n=a.size();\n"
    " for(int i=0;i<n-1;i++){ for(int j=0;j<n-i-1;j++){\n"
    "  if(a[j]>a[j+1]) swap(a[j],a[j+1]); } } }"
)


# ---- Python sandbox -------------------------------------------------------------------
def test_long_program_ends_with_real_final_state():
    r = trace_python_code(BUBBLE, "[5, 2, 9, 1, 7, 3]")
    assert r["terminated"] is True
    assert r["steps"][-1]["array"] == [1, 2, 3, 5, 7, 9]   # not cut off mid-run


def test_infinite_loop_is_stopped_quickly_and_flagged():
    t = time.time()
    r = trace_python_code("def f(arr):\n    while True:\n        pass\n", "[1,2,3]")
    assert time.time() - t < 5
    assert r["terminated"] is False
    assert "did not finish" in r["trace_notice"]


def test_top_level_infinite_loop_raises_clear_error():
    with pytest.raises(TraceExecutionError):
        trace_python_code("x = 0\nwhile True:\n    x += 1\n", "[1]")


def test_single_heavy_statement_is_killed_by_hard_timeout():
    t = time.time()
    with pytest.raises(TraceExecutionError):
        trace_python_code("def f(arr):\n    return 10**10**10\n", "[1]")
    assert time.time() - t < 8


def test_runtime_error_is_reported_not_hidden():
    r = trace_python_code("def f(arr):\n    for i in range(len(arr)+1):\n        x = arr[i]\n    return x\n", "[1,2,3]")
    assert r["terminated"] is False
    assert "IndexError" in r["trace_notice"]


@pytest.mark.parametrize("code", [
    "def f(arr):\n    g = (1 for _ in [1])\n    return g.gi_frame.f_back.f_globals\n",
    "import os\ndef f(arr):\n    return os.getcwd()\n",
    "def f(arr):\n    return ().__class__.__bases__\n",
])
def test_escape_attempts_are_rejected(code):
    assert trace_python_code(code, "[1,2,3]") is None


# ---- C++ tracer honesty ----------------------------------------------------------------
def test_cpp_recognised_pattern_is_simulated():
    assert trace_cpp_code(CPP_BUBBLE, "5, 2, 9, 1") is not None


@pytest.mark.parametrize("code", [
    CPP_BUBBLE.replace("a[j]>a[j+1]", "a[j]<a[j+1]"),                      # sorts descending
    CPP_BUBBLE.replace("swap(a[j],a[j+1]);", "{ /* forgot */ }"),          # never swaps
    "int s(vector<int>&a,int t){int left=0,right=a.size()-1;while(left<right){int mid=(left+right)/2;"
    "if(a[mid]==t)return mid;if(a[mid]<t)left=mid+1;else right=mid-1;}return -1;}",
])
def test_cpp_variants_are_not_replayed_as_canonical(code):
    assert trace_cpp_code(code, "5, 2, 9, 1", 9) is None


# ---- API: exactness labels + errors ------------------------------------------------------
def test_api_labels_python_as_exact_and_cpp_as_simulation():
    py = client.post("/api/ai/visualize-code", json={"code": BUBBLE, "language": "python", "input_data": "5, 2, 9, 1"}).json()
    assert py["trace_exactness"] == "exact_runtime" and py["terminated"] is True
    cpp = client.post("/api/ai/visualize-code", json={"code": CPP_BUBBLE, "language": "cpp", "input_data": "5, 2, 9, 1"}).json()
    assert cpp["trace_exactness"] == "pattern_simulation"
    assert cpp["trace_notice"]


def test_api_returns_422_with_reason_for_runaway_code():
    res = client.post("/api/ai/visualize-code", json={"code": "x = 0\nwhile True:\n    x += 1\n", "language": "python"})
    assert res.status_code == 422
    assert "infinite loop" in res.json()["detail"]


# ---- A runaway request must not freeze other users ---------------------------------------
def test_slow_trace_does_not_block_other_requests():
    async def scenario():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://t") as ac:
            slow = asyncio.create_task(ac.post("/api/ai/visualize-code", json={
                "code": "def f(arr):\n    return 10**10**10\n", "language": "python"}))
            await asyncio.sleep(0.4)                 # let the slow request start
            t = time.time()
            health = await ac.get("/health")
            elapsed = time.time() - t
            await slow
            return health.status_code, elapsed
    status, elapsed = asyncio.run(scenario())
    assert status == 200
    assert elapsed < 1.0, f"/health took {elapsed:.2f}s while a trace was running"


# ---- Stage B: Real C++ compiler & judge -------------------------------------------------
def test_cpp_compiler_executes_valid_code():
    res = client.post("/api/ai/compile-cpp", json={"code": CPP_BUBBLE, "input_data": "5, 2, 9, 1"})
    assert res.status_code == 200
    data = res.json()
    assert data["compiled"] is True
    assert data["verdict"] == "Executed"
    assert data["final_array"] == [1, 2, 5, 9]


def test_cpp_compiler_reports_compile_error():
    bad_cpp = "void broken(vector<int>& a) { int x = ; }"
    res = client.post("/api/ai/compile-cpp", json={"code": bad_cpp, "input_data": "1, 2"})
    assert res.status_code == 200
    data = res.json()
    assert data["compiled"] is False
    assert data["verdict"] == "Compile Error"
    assert data["compile_error"]
