"""
AlgoMentor AI — Phase 2 Mistake Memory Engine
Normalizes, categorizes, and tracks student mistakes across attempts.
Calculates severity, frequency, recurrence trends, and actionable remedies.
"""
from __future__ import annotations
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


# Normalized mistake identifiers & mentor remedies
MISTAKE_DEFINITIONS = {
    "boundary_handling": {
        "title": "Boundary & Index Range Bug",
        "description": "Accessing out-of-bounds indices or incorrect pointer range bounds.",
        "remedy": "Check condition limits (0 <= index < len(arr)) and ensure boundary updates (mid ± 1) prevent index overflow.",
    },
    "off_by_one": {
        "title": "Off-by-One Error",
        "description": "Loop index terminating one step too early or late (e.g. range(n) vs range(n-1)).",
        "remedy": "Dry-run with small inputs of size 0, 1, and 2 to verify exact loop boundaries and stop conditions.",
    },
    "wrong_update": {
        "title": "Stalled or Incorrect State Update",
        "description": "Failing to advance pointers or states (e.g. left = mid causing infinite loop).",
        "remedy": "Always ensure monotonic progression: update left = mid + 1 or right = mid - 1 to guarantee shrinking search space.",
    },
    "wrong_base_case": {
        "title": "Missing or Incorrect Base Case",
        "description": "Recursion base case missing, reachable too late, or returning wrong identity value.",
        "remedy": "Write base cases before the recursive step: identify smallest atomic inputs (empty array, leaf node, 0 or 1).",
    },
    "infinite_loop": {
        "title": "Infinite Loop / Timeout",
        "description": "Loop condition never evaluates to False due to static loop invariants.",
        "remedy": "Identify which variable controls loop termination and ensure every branch makes strict progress toward the exit condition.",
    },
    "missed_edge_case": {
        "title": "Missed Edge Case",
        "description": "Failed to handle empty collection, duplicates, negative numbers, or single elements.",
        "remedy": "Add an explicit pre-check guard at function entry for empty, single-element, or extreme values.",
    },
    "suboptimal_complexity": {
        "title": "Suboptimal Complexity (TLE)",
        "description": "Solution uses O(N^2) or O(2^N) where an O(N) or O(N log N) pattern is expected.",
        "remedy": "Consider HashMap for instant lookups, Two Pointers if sorted, or Prefix Sum / Monotonic Stack to eliminate inner loops.",
    },
    "memory_overhead": {
        "title": "Excessive Memory Allocation",
        "description": "Creating redundant intermediate arrays or deep recursion frames.",
        "remedy": "Mutate in-place where allowed or replace recursion with iterative two-pointer / two-variable state.",
    },
    "compilation_error": {
        "title": "Syntax or Compilation Error",
        "description": "Language syntax error, unclosed brackets, missing imports, or type mismatch.",
        "remedy": "Check syntax diagnostics, import statements, and type signatures before submission.",
    },
    "general_runtime_error": {
        "title": "Uncaught Runtime Exception",
        "description": "Null pointer, division by zero, or unhandled exception during execution.",
        "remedy": "Add defensive checks before dereferencing pointers or performing division/modulo operations.",
    },
}


class MistakeRecord(BaseModel):
    id: Optional[str] = None
    user_id: str = "demo-user"
    mistake_key: str
    topic: str
    pattern: Optional[str] = None
    error_category: Optional[str] = None
    occurrence_count: int = 1
    recent_count: int = 1
    severity: str = "low"  # low | medium | high
    trend: str = "new"     # new | recurring | improving | chronic
    title: str = ""
    description: str = ""
    remedy: str = ""
    last_context: Optional[str] = None
    first_seen_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    last_seen_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat())


def normalize_mistake_key(error_category: Optional[str], failure_reason: Optional[str] = None) -> str:
    """
    Maps Phase 1 error categories, error messages, or classifier keys into
    canonical Phase 2 mistake keys.
    """
    cat = (error_category or "").lower().strip()
    reason = (failure_reason or "").lower().strip()
    combined = f"{cat} {reason}"

    if "off_by_one" in combined or "off by one" in combined:
        return "off_by_one"
    if "wrong_update" in combined or "left = mid" in combined or "stalled" in combined:
        return "wrong_update"
    if "infinite" in combined or "timeout" in combined or "time limit" in combined:
        return "infinite_loop"
    if "out_of_bounds" in combined or "index" in combined or "range" in combined:
        return "boundary_handling"
    if "base_case" in combined or "recursion" in combined or "depth" in combined:
        return "wrong_base_case"
    if "edge_case" in combined or "empty" in combined or "negative" in combined or "duplicate" in combined:
        return "missed_edge_case"
    if "complexity" in combined or "suboptimal" in combined or "o(n^2)" in combined or "nested" in combined:
        return "suboptimal_complexity"
    if "memory" in combined or "overflow" in combined:
        return "memory_overhead"
    if "compil" in combined or "syntax" in combined:
        return "compilation_error"
    if "runtime" in combined:
        return "general_runtime_error"

    return "missed_edge_case" if "wrong answer" in combined else "boundary_handling"


def calculate_severity_and_trend(occurrence_count: int, recent_count: int, is_resolved_recently: bool = False) -> tuple[str, str]:
    """
    Computes mistake severity and recurrence trend.
    - Severity: low (1), medium (2-3), high (4+)
    - Trend: new (1), recurring (2-3), chronic (4+), improving (resolved in recent tests)
    """
    if is_resolved_recently and occurrence_count > 1:
        trend = "improving"
    elif occurrence_count >= 4:
        trend = "chronic"
    elif occurrence_count >= 2:
        trend = "recurring"
    else:
        trend = "new"

    if occurrence_count >= 4:
        severity = "high"
    elif occurrence_count >= 2:
        severity = "medium"
    else:
        severity = "low"

    return severity, trend


class MistakeMemoryEngine:
    """
    Manages student mistake memory lifecycle:
    recording mistakes, computing severity, and retrieving persistent patterns.
    """

    def process_attempt_mistake(
        self,
        user_id: str,
        topic: str,
        pattern: Optional[str],
        error_category: Optional[str],
        failure_reason: Optional[str],
        existing_mistakes: List[Dict[str, Any]],
        is_success: bool = False,
    ) -> tuple[Optional[Dict[str, Any]], List[Dict[str, Any]]]:
        """
        Processes a submission outcome and updates the mistake memory.
        Returns: (updated_or_new_mistake, all_mistakes)
        """
        normalized_key = normalize_mistake_key(error_category, failure_reason)
        normalized_topic = (topic or "general_dsa").lower().strip()
        now = datetime.utcnow().isoformat()

        updated_list: List[Dict[str, Any]] = [dict(m) for m in existing_mistakes]
        target_mistake: Optional[Dict[str, Any]] = None

        # Look for matching mistake for (user, mistake_key, topic)
        for m in updated_list:
            if m.get("mistake_key") == normalized_key and m.get("topic", "").lower() == normalized_topic:
                target_mistake = m
                break

        if is_success:
            # If the student succeeded, mark matching mistake as improving if present
            if target_mistake:
                target_mistake["trend"] = "improving"
                target_mistake["last_seen_at"] = now
                target_mistake["recent_count"] = max(0, target_mistake.get("recent_count", 1) - 1)
            return target_mistake, updated_list

        # It is a failure: update or create
        meta = MISTAKE_DEFINITIONS.get(normalized_key, {
            "title": normalized_key.replace("_", " ").title(),
            "description": "Algorithmic logic issue observed during testing.",
            "remedy": "Review edge cases and dry-run with step-by-step state checks.",
        })

        if target_mistake:
            count = target_mistake.get("occurrence_count", 1) + 1
            recent = target_mistake.get("recent_count", 1) + 1
            severity, trend = calculate_severity_and_trend(count, recent, is_resolved_recently=False)
            target_mistake["occurrence_count"] = count
            target_mistake["recent_count"] = recent
            target_mistake["severity"] = severity
            target_mistake["trend"] = trend
            target_mistake["last_seen_at"] = now
            if failure_reason:
                target_mistake["last_context"] = failure_reason[:200]
            if pattern and not target_mistake.get("pattern"):
                target_mistake["pattern"] = pattern
            return target_mistake, updated_list

        # New mistake record
        new_record = MistakeRecord(
            user_id=user_id,
            mistake_key=normalized_key,
            topic=normalized_topic,
            pattern=pattern,
            error_category=error_category,
            occurrence_count=1,
            recent_count=1,
            severity="low",
            trend="new",
            title=meta["title"],
            description=meta["description"],
            remedy=meta["remedy"],
            last_context=failure_reason[:200] if failure_reason else None,
            first_seen_at=now,
            last_seen_at=now,
        ).dict()

        updated_list.append(new_record)
        return new_record, updated_list


mistake_engine = MistakeMemoryEngine()
