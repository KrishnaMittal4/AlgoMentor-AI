"""
Phase 2 / Phase 4 — Learning API Routes
POST /learning/event           — submit a learning event and run full graph
POST /learning/analyze         — alias with explicit response body
GET  /learning/mastery         — current mastery snapshot
GET  /learning/profile         — unified learner profile, confidence, DSA readiness
GET  /learning/weaknesses      — structured weakness profile with evidence
GET  /learning/roadmap         — personalized daily/weekly learning roadmap
GET  /learning/mistakes        — student mistake memory breakdown
GET  /learning/recommendations — top recommendations with machine-readable reasons
GET  /learning/revision        — daily revision plan
POST /learning/revision-result — record revision outcome & update intervals
GET  /learning/history         — recent activity history
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional
from datetime import datetime
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from learning.graph import run_learning_graph
from learning.state import LearningEvent
from learning.store import learning_store
from learning.bkt import calculate_dsa_readiness, CORE_TOPICS, CORE_PATTERNS
from schemas.learning import (
    LearningEventRequest,
    LearningAnalysisResponse,
    MasteryResponse,
    HistoryResponse,
)

router = APIRouter(prefix="/learning", tags=["learning"])


def _req_to_event(req: LearningEventRequest) -> LearningEvent:
    return LearningEvent(
        event_type=req.event_type,
        algorithm=req.algorithm,
        pattern=req.pattern,
        concept=req.concept,
        difficulty=req.difficulty,
        outcome=req.outcome,
        hints_used=req.hints_used,
        error_category=req.error_category,
        score=req.score,
        source_feature=req.source_feature,
        session_id=req.session_id or "anonymous",
        metadata=req.metadata,
    )


@router.post("/event", response_model=LearningAnalysisResponse)
async def submit_learning_event(req: LearningEventRequest):
    """Submit a learning event and receive full analysis."""
    try:
        event = _req_to_event(req)
        state = run_learning_graph(event)
        return LearningAnalysisResponse(
            session_id=state.session_id,
            algorithm=state.algorithm,
            pattern=state.pattern,
            concept=state.concept,
            updated_mastery=state.updated_mastery,
            detected_weaknesses=state.detected_weaknesses,
            needs_intervention=state.needs_intervention,
            teaching_intervention=state.teaching_intervention,
            recommendations=state.recommendations,
            revision_plan=state.revision_plan,
            graph_trace=state.graph_trace,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Learning graph error: {str(e)}")


@router.post("/analyze", response_model=LearningAnalysisResponse)
async def analyze_learning_event(req: LearningEventRequest):
    return await submit_learning_event(req)


@router.get("/mastery", response_model=MasteryResponse)
async def get_mastery():
    """Return current mastery for all tracked skills."""
    mastery = learning_store.get_mastery()
    algo = {k.split(":", 1)[1]: v for k, v in mastery.items() if k.startswith("algo:")}
    patterns = {k.split(":", 1)[1]: v for k, v in mastery.items() if k.startswith("pattern:")}
    concepts = {k.split(":", 1)[1]: v for k, v in mastery.items() if k.startswith("concept:")}
    overall = round(sum(mastery.values()) / max(1, len(mastery)), 1) if mastery else 0.0

    return MasteryResponse(
        mastery=mastery,
        summary={
            "overall_pct": overall,
            "algorithms": algo,
            "patterns": patterns,
            "concepts": concepts,
            "strongest": sorted(mastery.items(), key=lambda x: x[1], reverse=True)[:3],
            "weakest": sorted(mastery.items(), key=lambda x: x[1])[:3],
        },
    )


@router.get("/profile")
async def get_learning_profile(user_id: Optional[str] = "demo-user"):
    """
    Unified Phase 2 Learner Profile:
    - Overall DSA Readiness score with breakdown
    - Topic mastery profiles with confidence levels
    - Pattern mastery profiles with confidence levels
    - Attempt statistics (independent vs hinted solves)
    - Recent submissions
    """
    topic_profiles = learning_store.get_topic_profiles(user_id)
    pattern_profiles = learning_store.get_pattern_profiles(user_id)
    attempts = learning_store.get_attempts(user_id, limit=50)
    revision_plan = learning_store.get_revision_plan()

    readiness = calculate_dsa_readiness(topic_profiles, pattern_profiles, attempts, revision_plan)

    total_attempts = len(attempts)
    passed_attempts = sum(1 for a in attempts if a.get("status") == "passed")
    independent_solves = sum(1 for a in attempts if a.get("status") == "passed" and a.get("hints_used", 0) == 0)
    hinted_solves = sum(1 for a in attempts if a.get("status") == "passed" and a.get("hints_used", 0) > 0)

    # Populate unassessed core topics with "not_assessed" so UI never shows false 0%
    formatted_topics = []
    for topic_name in CORE_TOPICS:
        t_data = topic_profiles.get(topic_name)
        if t_data:
            formatted_topics.append({
                "topic": topic_name,
                "title": topic_name.replace("_", " ").title(),
                "mastery_score": t_data.get("mastery_score", 50.0),
                "attempts_count": t_data.get("attempts_count", 0),
                "confidence_level": t_data.get("confidence_level", "low"),
                "status": "assessed",
            })
        else:
            formatted_topics.append({
                "topic": topic_name,
                "title": topic_name.replace("_", " ").title(),
                "mastery_score": 0.0,
                "attempts_count": 0,
                "confidence_level": "not_assessed",
                "status": "not_assessed",
            })

    formatted_patterns = []
    for pat_name in CORE_PATTERNS:
        p_data = pattern_profiles.get(pat_name)
        if p_data:
            formatted_patterns.append({
                "pattern": pat_name,
                "mastery_score": p_data.get("mastery_score", 50.0),
                "attempts_count": p_data.get("attempts_count", 0),
                "confidence_level": p_data.get("confidence_level", "low"),
                "status": "assessed",
            })
        else:
            formatted_patterns.append({
                "pattern": pat_name,
                "mastery_score": 0.0,
                "attempts_count": 0,
                "confidence_level": "not_assessed",
                "status": "not_assessed",
            })

    return {
        "readiness": readiness.dict(),
        "topics": formatted_topics,
        "patterns": formatted_patterns,
        "mastery": learning_store.get_mastery(),
        "stats": {
            "total_attempts": total_attempts,
            "passed_attempts": passed_attempts,
            "independent_solves": independent_solves,
            "hinted_solves": hinted_solves,
            "success_rate": round((passed_attempts / max(1, total_attempts)) * 100, 1),
            "independence_rate": round((independent_solves / max(1, passed_attempts)) * 100, 1) if passed_attempts > 0 else 0.0,
        },
        "recent_attempts": list(reversed(attempts[-10:])),
    }


@router.get("/weaknesses")
async def get_weaknesses():
    """Returns detected weaknesses and chronic mistake patterns."""
    weaknesses = learning_store.get_weaknesses()
    mistakes = learning_store.get_mistakes()
    critical = [m for m in mistakes if m.get("severity") in ("high", "medium") or m.get("trend") == "chronic"]

    return {
        "weaknesses": weaknesses,
        "critical_mistakes": critical,
        "total_active_weaknesses": len(weaknesses),
        "interventions_needed": len(critical) > 0 or any(w.get("severity") == "high" for w in weaknesses),
    }


@router.get("/roadmap")
async def get_personalized_roadmap():
    """
    Returns personalized daily roadmap with time budget (~30-45 mins),
    actionable practice & revision tasks, and machine-readable reasons.
    """
    recs = learning_store.get_recommendations()
    plan = learning_store.get_revision_plan()
    mistakes = learning_store.get_mistakes()

    # Time budget calculation
    revision_mins = sum(item.get("estimated_minutes", 5) for item in plan)
    practice_mins = len(recs[:3]) * 15
    total_budget_mins = revision_mins + practice_mins

    # Format actionable roadmap items
    tasks = []
    # 1. Revision tasks
    for item in plan[:2]:
        tasks.append({
            "type": "revision",
            "title": f"Revise {item.get('topic')}",
            "topic": item.get("topic"),
            "estimated_minutes": item.get("estimated_minutes", 10),
            "priority": "high" if item.get("due") else "medium",
            "reason": item.get("reason"),
            "action": item.get("action", "review"),
        })

    # 2. Targeted Practice tasks
    for rec in recs[:3]:
        algo = rec.get("algorithm") or rec.get("pattern") or "Problem"
        tasks.append({
            "type": "practice",
            "title": f"Practice {algo.replace('_', ' ').title()}",
            "topic": algo,
            "difficulty": rec.get("difficulty", "medium"),
            "estimated_minutes": 15,
            "priority": "high" if rec.get("priority_score", 0) > 0.8 else "medium",
            "reason": (rec.get("reasons") or ["Targeted skill building"])[0],
            "action": "practice",
        })

    return {
        "title": "Your Daily Adaptive DSA Roadmap",
        "total_time_minutes": total_budget_mins,
        "tasks_count": len(tasks),
        "tasks": tasks,
        "recommendations": recs[:5],
        "active_mistakes_focus": [m.get("title") for m in mistakes if m.get("severity") in ("high", "medium")][:3],
    }


@router.get("/mistakes")
async def get_mistakes(user_id: Optional[str] = "demo-user"):
    """Returns student mistake memory records grouped by severity and trend."""
    mistakes = learning_store.get_mistakes(user_id)
    chronic = [m for m in mistakes if m.get("trend") == "chronic"]
    recurring = [m for m in mistakes if m.get("trend") == "recurring"]
    improving = [m for m in mistakes if m.get("trend") == "improving"]
    new_mistakes = [m for m in mistakes if m.get("trend") == "new"]

    return {
        "mistakes": mistakes,
        "summary": {
            "total": len(mistakes),
            "chronic_count": len(chronic),
            "recurring_count": len(recurring),
            "improving_count": len(improving),
            "new_count": len(new_mistakes),
        },
        "grouped": {
            "chronic": chronic,
            "recurring": recurring,
            "improving": improving,
            "new": new_mistakes,
        },
    }


@router.get("/recommendations")
async def get_recommendations():
    """Return stored recommendations."""
    recs = learning_store.get_recommendations()
    if not recs:
        # Generate cold start recommendations
        from learning.nodes.recommend import COLD_START_RECOMMENDATIONS
        return {"recommendations": COLD_START_RECOMMENDATIONS}
    return {"recommendations": recs}


@router.get("/revision")
async def get_revision_plan():
    """Return today's personalised revision plan."""
    plan = learning_store.get_revision_plan()
    if not plan:
        from learning.nodes.revision import DEFAULT_REVISION_STARTERS
        plan = DEFAULT_REVISION_STARTERS
    total_mins = sum(item.get("estimated_minutes", 5) for item in plan)
    return {
        "plan": plan,
        "total_minutes": total_mins,
        "generated": True if plan else False,
    }


class RevisionResultRequest(BaseModel):
    topic: str
    concept: Optional[str] = None
    outcome: str = "remembered"  # 'remembered' | 'forgot' | 'skipped'
    time_spent_seconds: int = 0


@router.post("/revision-result")
async def record_revision_result(body: RevisionResultRequest):
    """
    Records outcome of a spaced revision item.
    - 'remembered': increases interval, marks improving
    - 'forgot': resets interval, flags for reinforcement
    """
    learning_store.record_revision_completion(body.topic, action="revision", outcome=body.outcome)
    return {
        "status": "success",
        "topic": body.topic,
        "outcome": body.outcome,
        "next_interval_days": 3 if body.outcome == "remembered" else 1,
    }


@router.post("/revision/complete")
async def complete_revision_item(body: dict):
    """Mark a revision item as completed/skipped."""
    topic = body.get("topic", "")
    action = body.get("action", "complete")
    if not topic:
        raise HTTPException(status_code=400, detail="topic is required")
    learning_store.record_revision_completion(topic, action)
    return {"status": "recorded", "topic": topic, "action": action}


@router.get("/history", response_model=HistoryResponse)
async def get_learning_history():
    """Return recent learning activity."""
    activities = learning_store.get_activity_history()
    return HistoryResponse(events=list(reversed(activities[-50:])), total=len(activities))
