import pytest
try:
    from services.cpp_tracer import trace_cpp_code
    from services.ai_service import ai_service
    from schemas.ai import CodeVisualizationRequest
except ImportError:
    from backend.services.cpp_tracer import trace_cpp_code
    from backend.services.ai_service import ai_service
    from backend.schemas.ai import CodeVisualizationRequest

MANDATORY_ARRAY_INSERTION_CODE = """#include <iostream>
using namespace std;

int main() {
    int arr[100] = {10, 20, 30, 40, 50};
    int n = 5;
    int position = 3;
    int value = 25;

    for (int i = n; i >= position; i--) {
        arr[i] = arr[i - 1];
    }
    arr[position - 1] = value;
    n++;

    return 0;
}
"""

FORWARD_SHIFT_BUG_CODE = """#include <iostream>
using namespace std;

int main() {
    int arr[100] = {10, 20, 30, 40, 50};
    int n = 5;
    int position = 3;
    int value = 25;

    for (int i = position - 1; i < n; i++) {
        arr[i + 1] = arr[i];
    }
    arr[position - 1] = value;
    n++;

    return 0;
}
"""

STALLED_BINARY_SEARCH_CODE = """#include <iostream>
using namespace std;

int binarySearch(int arr[], int n, int target) {
    int left = 0, right = n - 1;
    while (left < right) {
        int mid = (left + right) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) left = mid; // BUG: search space fails to advance
        else right = mid - 1;
    }
    return -1;
}
"""

PYTHON_CODE = """def process(arr):
    arr = [x * 2 for x in arr]
    return arr
"""


@pytest.mark.asyncio
async def test_mandatory_cpp_array_insertion():
    """
    Mandatory Phase 3 Test Case:
    C++ Array Insertion:
    Initial: [10, 20, 30, 40, 50, _]
    Right-to-left shifting:
      50 -> idx 5
      40 -> idx 4
      30 -> idx 3
    Insertion: 25 at idx 2
    n increases to 6: [10, 20, 25, 30, 40, 50]
    Verified Badge: 🟢 VERIFIED TRACE
    """
    res = await ai_service.visualize_code(CodeVisualizationRequest(
        code=MANDATORY_ARRAY_INSERTION_CODE,
        language="cpp"
    ))

    assert res.trace_mode == "verified"
    assert res.trace_badge == "🟢 VERIFIED TRACE"
    assert res.algorithm_name == "Array Insertion"

    # Verify steps
    steps = res.steps
    assert len(steps) >= 6

    # Step 1: Initial state
    step1 = steps[0]
    assert step1.array[:5] == [10, 20, 30, 40, 50]
    assert step1.array[5] is None  # Slot 5 is empty slot _
    assert step1.vars.get("n") == 5
    assert step1.vars.get("position") == 3
    assert step1.vars.get("value") == 25

    # Step 2: 50 copied to index 5
    shift1 = next((s for s in steps if s.write and s.write.get("index") == 5), None)
    assert shift1 is not None
    assert shift1.read.get("value") == 50
    assert shift1.write.get("value") == 50
    assert "right-to-left" in shift1.explanation.get("why", "").lower() or "preserves" in shift1.explanation.get("why", "").lower()

    # Step 3: 40 copied to index 4
    shift2 = next((s for s in steps if s.write and s.write.get("index") == 4), None)
    assert shift2 is not None
    assert shift2.write.get("value") == 40

    # Step 4: 30 copied to index 3
    shift3 = next((s for s in steps if s.write and s.write.get("index") == 3), None)
    assert shift3 is not None
    assert shift3.write.get("value") == 30

    # Step 5: 25 inserted at position-1 (index 2)
    insert_step = next((s for s in steps if s.event == "array_insert"), None)
    assert insert_step is not None
    assert insert_step.write.get("index") == 2
    assert insert_step.write.get("value") == 25

    # Final step: n = 6 and final array is [10, 20, 25, 30, 40, 50]
    last_step = steps[-1]
    assert last_step.array == [10, 20, 25, 30, 40, 50]
    assert last_step.vars.get("n") == 6


@pytest.mark.asyncio
async def test_forward_shift_bug_detection():
    """
    Verify forward-shift bug detection:
    Looping left-to-right overwrites elements before they are moved,
    flagging a ⚠ VALUE LOST warning and trace_mode='failure'.
    """
    res = await ai_service.visualize_code(CodeVisualizationRequest(
        code=FORWARD_SHIFT_BUG_CODE,
        language="cpp"
    ))

    assert res.trace_mode == "failure"
    assert res.trace_badge == "🔴 FAILURE TRACE"
    assert any("VALUE LOST" in w for w in res.warnings)
    assert len(res.steps) > 0
    assert res.steps[0].warning is not None
    assert "VALUE LOST" in res.steps[0].warning
    assert res.steps[0].socratic_hint is not None


@pytest.mark.asyncio
async def test_binary_search_stalled_loop_detection():
    """
    Verify Binary Search 'left = mid' stalled loop detection:
    Identified as ⚠ SEARCH SPACE DID NOT SHRINK and marked trace_mode='failure'.
    """
    res = await ai_service.visualize_code(CodeVisualizationRequest(
        code=STALLED_BINARY_SEARCH_CODE,
        language="cpp",
        input_data="1, 3, 5, 7, 9",
        target=6
    ))

    assert res.trace_mode == "failure"
    assert res.trace_badge == "🔴 FAILURE TRACE"
    assert any("DID NOT SHRINK" in w for w in res.warnings)
    stalled_step = next((s for s in res.steps if s.warning and "DID NOT SHRINK" in s.warning), None)
    assert stalled_step is not None
    assert "left = mid + 1" in stalled_step.socratic_hint or "mid + 1" in stalled_step.socratic_hint


@pytest.mark.asyncio
async def test_verified_vs_simulation_badges():
    """
    Verify that real execution / deterministic tracers produce VERIFIED TRACE,
    while AI or pattern fallbacks produce AI SIMULATION without pretending to execute.
    """
    # Python code -> exact sandboxed runtime
    py_res = await ai_service.visualize_code(CodeVisualizationRequest(
        code=PYTHON_CODE,
        language="python",
        input_data="1, 2, 3"
    ))
    assert py_res.trace_mode == "verified"
    assert "VERIFIED" in py_res.trace_badge

    # General unsupported code fallback -> AI Simulation
    fallback_res = await ai_service.visualize_code(CodeVisualizationRequest(
        code="int unknown_function() { return 42; }",
        language="rust"
    ))
    assert fallback_res.trace_mode == "simulation"
    assert "SIMULATION" in fallback_res.trace_badge
