"""
Phase 4 — Smart Revision Planner Node
Builds a personalized daily plan from mastery + weakness data.
Deterministic — no LLM.
"""
from __future__ import annotations
import time
from typing import List
from learning.state import LearningState, RevisionPlanItem
from learning.store import learning_store


PLAN_BUDGET_MINUTES = 25
MIN_ITEM_MINUTES = 5


def revision_planner(state: LearningState) -> LearningState:
    """
    Node: Build a ~25-min personalised revision plan.
    Prioritises: due revisions > high-weakness concepts > low mastery.
    """
    t0 = time.time()
    mastery = learning_store.get_mastery()
    weaknesses = state.detected_weaknesses
    revision_history = learning_store.get_revision_history()

    plan: List[RevisionPlanItem] = []
    budget = PLAN_BUDGET_MINUTES

    # 1. Concepts with high/medium weakness
    weak_concepts = [w for w in weaknesses if w.severity in ("high", "medium")]
    for w in weak_concepts[:3]:
        label = w.related_concept or w.related_algorithm or w.related_pattern or w.weakness_type
        mastery_pct = mastery.get(f"concept:{label}", mastery.get(f"algo:{label}", 50.0))
        mins = min(10, max(MIN_ITEM_MINUTES, budget // 3))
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

    # 2. Low-mastery algorithms (below 60%)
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

    # 3. Patterns due for review (not practiced recently)
    if budget >= MIN_ITEM_MINUTES:
        low_pats = [(k, v) for k, v in mastery.items() if k.startswith("pattern:") and v < 65]
        low_pats.sort(key=lambda x: x[1])
        for key, val in low_pats[:2]:
            name = key.split(":", 1)[1]
            if budget < MIN_ITEM_MINUTES:
                break
            mins = MIN_ITEM_MINUTES
            plan.append(RevisionPlanItem(
                topic=f"{name} Pattern",
                estimated_minutes=mins,
                mastery_pct=val,
                reason="Pattern mastery below target",
                due=False,
                action="practice",
            ))
            budget -= mins

    # Persist plan
    learning_store.save_revision_plan(plan)
    state.revision_plan = plan

    elapsed = round((time.time() - t0) * 1000, 1)
    state.graph_trace.append({"node": "revision_planner", "status": "ok", "ms": elapsed, "items": len(plan)})
    return state
