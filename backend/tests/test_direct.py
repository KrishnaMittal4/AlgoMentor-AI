import os
import sys
import asyncio

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from core.config import settings
from schemas.ai import AIExplanationRequest, PatternRecognitionRequest, OptimizationComparisonRequest
from schemas.progress import ProgressUpdateRequest
from services.ai_service import ai_service
from services.progress_service import progress_service


async def main():
    print("--- 1. Testing AI Service Explanation (Fallback Mode) ---")
    req = AIExplanationRequest(
        algorithm_id="binary_search",
        topic_id="searching",
        step_number=3,
        total_steps=7,
        variables={"left": 0, "right": 6, "mid": 3, "target": 23},
        data_state={"array": [2, 5, 8, 12, 16, 23, 38]},
        mode="socratic",
        student_level="intermediate"
    )
    res = await ai_service.explain_step(req)
    assert res.status == "success"
    assert len(res.content) > 10
    print(f"AI Provider used: {res.provider_used}")
    print(f"Sample explanation: {res.content[:80]}...")

    print("\n--- 2. Testing Pattern Recognition (Fallback Mode) ---")
    pat_req = PatternRecognitionRequest(
        problem_title="Longest Substring Without Repeating Characters",
        problem_description="Find length of the longest substring without repeating characters.",
        selected_signals=["Contiguous subarray/substring", "Dynamic window size"]
    )
    pat_res = await ai_service.analyze_pattern(pat_req)
    assert "Sliding Window" in pat_res.recommended_pattern
    print(f"Recommended pattern: {pat_res.recommended_pattern} (Confidence: {pat_res.confidence})")

    print("\n--- 3. Testing Optimization Comparison ---")
    opt_req = OptimizationComparisonRequest(
        problem_name="Two Sum",
        brute_force_approach="Nested loops checking all pairs",
        optimized_approach="Hash Map storing seen complements",
        input_size_n=10000
    )
    opt_res = await ai_service.compare_optimization(opt_req)
    assert "ops" in opt_res.time_comparison
    print(f"Time comparison: {opt_res.time_comparison}")

    print("\n--- 4. Testing Progress and Mastery Service ---")
    prog = progress_service.get_user_progress()
    assert len(prog.topics) >= 8
    print(f"User XP: {prog.xp}, Weak topics: {prog.weak_topics}, Recommended: {prog.recommended_topic}")

    upd = progress_service.update_progress(ProgressUpdateRequest(
        topic_id="binary_search",
        prediction_correct=True,
        step_completed=True,
        xp_earned=25
    ))
    assert upd["xp_earned"] == 25
    print(f"Progress updated successfully! New Total XP: {upd['total_xp']}")

    print("\n--- 5. Testing Spaced Revision System ---")
    items = progress_service.get_revision_items()
    assert len(items) > 0
    res_rev = progress_service.record_revision_result(items[0].concept_key, "good")
    assert res_rev["status"] == "success"
    print(f"Spaced revision updated for '{items[0].concept_title}': next due {res_rev['updated_item']['next_review_due']}")

    print("\n>>> ALL BACKEND SERVICES AND TEST SUITES PASSED DETERMINISTICALLY! <<<")


if __name__ == "__main__":
    asyncio.run(main())
