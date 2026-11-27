"""
Phase 4 — Learning API Routes
POST /learning/event   — submit a learning event and run full graph
POST /learning/analyze — alias with explicit response body
GET  /learning/mastery — current mastery snapshot
GET  /learning/recommendations — top recommendations
GET  /learning/revision — daily revision plan
GET  /learning/history — recent activity history
"""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from learning.graph import run_learning_graph
from learning.state import LearningEvent
from learning.store import learning_store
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


# Alias
@router.post("/analyze", response_model=LearningAnalysisResponse)
async def analyze_learning_event(req: LearningEventRequest):
    return await submit_learning_event(req)


@router.get("/mastery", response_model=MasteryResponse)
async def get_mastery():
    """Return current mastery for all tracked skills."""
    mastery = learning_store.get_mastery()
    algo    = {k.split(":", 1)[1]: v for k, v in mastery.items() if k.startswith("algo:")}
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
            "weakest":   sorted(mastery.items(), key=lambda x: x[1])[:3],
        },
    )


@router.get("/recommendations")
async def get_recommendations():
    """Return stored recommendations."""
    recs = learning_store.get_recommendations()
    if not recs:
        return {"recommendations": [], "message": "No recommendations yet. Complete some activities first."}
    return {"recommendations": recs}


@router.get("/revision")
async def get_revision_plan():
    """Return today's personalised revision plan."""
    plan = learning_store.get_revision_plan()
    total_mins = sum(item.get("estimated_minutes", 5) for item in plan)
    return {
        "plan": plan,
        "total_minutes": total_mins,
        "generated": True if plan else False,
    }


@router.get("/history", response_model=HistoryResponse)
async def get_learning_history():
    """Return recent learning activity."""
    activities = learning_store.get_activity_history()
    return HistoryResponse(events=list(reversed(activities[-50:])), total=len(activities))


@router.post("/revision/complete")
async def complete_revision_item(body: dict):
    """Mark a revision item as completed/skipped."""
    topic  = body.get("topic", "")
    action = body.get("action", "complete")
    if not topic:
        raise HTTPException(status_code=400, detail="topic is required")
    learning_store.record_revision_completion(topic, action)
    return {"status": "recorded", "topic": topic, "action": action}
