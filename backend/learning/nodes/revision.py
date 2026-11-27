"""
Phase 2 / Phase 4 — Smart Revision Planner Node
Builds a personalized daily revision plan (~25 mins) from mastery, weaknesses,
and mistake memory. Prioritizes chronic mistakes > due items > low mastery.
Deterministic — no LLM.
"""
from __future__ import annotations
import time
from typing import List, Dict, Any
from learning.state import LearningState, RevisionPlanItem
from learning.store import learning_store


PLAN_BUDGET_MINUTES = 25
MIN_ITEM_MINUTES = 5

DEFAULT_REVISION_STARTERS = [
    {
        "topic": "Binary Search: Left vs Mid Bound Updates",
        "concept": "boundary_handling",
        "estimated_minutes": 10,
        "mastery_pct": 50.0,
        "reason": "Core Invariant: always use left = mid + 1 to prevent infinite loops",
        "due": True,
        "action": "review",
    },
    {
        "topic": "Two Pointers: Shrink & Step Invariants",
        "concept": "two_pointers",
        "estimated_minutes": 10,
        "mastery_pct": 50.0,
        "reason": "Core Invariant: check pointer ordering (left < right) on each step",
        "due": True,
        "action": "review",
    },
]


def revision_planner(state: LearningState) -> LearningState:
    """
    Node: Build a ~25-min personalised revision plan.
    Prioritises: chronic mistakes > due revisions > high-weakness concepts > low mastery.
    """
    t0 = time.time()
    mastery = learning_store.get_mastery()
    weaknesses = state.detected_weaknesses
    mistakes = learning_store.get_mistakes()

    plan: List[RevisionPlanItem] = []
    budget = PLAN_BUDGET_MINUTES

    # 1. Chronic or high-severity mistakes from Mistake Memory
    critical_mistakes = [m for m in mistakes if m.get("severity") in ("high", "medium") or m.get("trend") == "chronic"]
    for m in critical_mistakes[:2]:
        topic_name = m.get("title") or m.get("mistake_key", "").replace("_", " ").title()
        mins = min(10, max(MIN_ITEM_MINUTES, budget // 2))
        reason = f"{m.get('severity', 'high').capitalize()} severity mistake ({m.get('occurrence_count', 1)} occurrences) — review recommended remedy"
        plan.append(RevisionPlanItem(
            topic=topic_name,
            concept=m.get("mistake_key"),
            estimated_minutes=mins,
            mastery_pct=40.0,
            reason=reason,
            due=True,
            action="review",
        ))
        budget -= mins
        if budget < MIN_ITEM_MINUTES:
            break

    # 2. Concepts with high/medium weakness
    if budget >= MIN_ITEM_MINUTES:
        weak_concepts = [w for w in weaknesses if w.severity in ("high", "medium")]
        for w in weak_concepts[:3]:
            label = w.related_concept or w.related_algorithm or w.related_pattern or w.weakness_type
            already_in_plan = any(p.concept == label or p.topic.lower() == label.lower() for p in plan)
            if already_in_plan:
                continue
            mastery_pct = mastery.get(f"concept:{label}", mastery.get(f"algo:{label}", 50.0))
            mins = min(10, max(MIN_ITEM_MINUTES, budget // 2))
            plan.append(RevisionPlanItem(
                topic=label.replace("_", " ").title(),
                concept=w.related_concept,
                estimated_minutes=mins,
                mastery_pct=mastery_pct,
                reason=f"{w.severity.capitalize()} weakness — {w.frequency} recent failures",
                due=True,
                action="practice" if mastery_pct < 60 else "review",
            ))
            budget -= mins
            if budget < MIN_ITEM_MINUTES:
                break

    # 3. Low-mastery algorithms (below 60%)
    if budget >= MIN_ITEM_MINUTES:
        low_algos = [(k, v) for k, v in mastery.items() if k.startswith("algo:") and v < 60]
        low_algos.sort(key=lambda x: x[1])
        for key, val in low_algos[:2]:
            name = key.split(":", 1)[1]
            already_in_plan = any(p.topic.lower() == name.lower() for p in plan)
            if already_in_plan or budget < MIN_ITEM_MINUTES:
                continue
            mins = min(10, budget)
            plan.append(RevisionPlanItem(
                topic=name.replace("_", " ").title(),
                estimated_minutes=mins,
                mastery_pct=val,
                reason=f"Low mastery at {val:.0f}%",
                due=False,
                action="practice",
            ))
            budget -= mins

    # 4. If cold start / plan still empty, supply standard starter revision items
    if not plan:
        for starter in DEFAULT_REVISION_STARTERS:
            plan.append(RevisionPlanItem(**starter))

    # Persist plan
    learning_store.save_revision_plan(plan)
    state.revision_plan = plan

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({"node": "revision_planner", "status": "ok", "ms": elapsed, "items": len(plan)})
    return state
