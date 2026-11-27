"""
Phase 4 — Learning API Schemas
"""
from __future__ import annotations
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from learning.state import (
    LearningEvent, Weakness, Recommendation,
    RevisionPlanItem, TeachingIntervention
)


class LearningEventRequest(BaseModel):
    """POST /learning/event"""
    event_type: str
    algorithm: str
    pattern: Optional[str] = None
    concept: Optional[str] = None
    difficulty: str = "medium"
    outcome: str = "unknown"
    hints_used: int = 0
    error_category: Optional[str] = None
    score: float = 0.0
    source_feature: str = "unknown"
    session_id: Optional[str] = "anonymous"
    metadata: Dict[str, Any] = Field(default_factory=dict)


class GraphNodeTrace(BaseModel):
    node: str
    status: str
    ms: float = 0.0


class LearningAnalysisResponse(BaseModel):
    """POST /learning/analyze response"""
    session_id: str
    algorithm: str
    pattern: Optional[str]
    concept: Optional[str]
    updated_mastery: Dict[str, float]
    detected_weaknesses: List[Weakness]
    needs_intervention: bool
    teaching_intervention: Optional[TeachingIntervention]
    recommendations: List[Recommendation]
    revision_plan: List[RevisionPlanItem]
    graph_trace: List[Dict[str, Any]]


class MasteryResponse(BaseModel):
    """GET /learning/mastery"""
    mastery: Dict[str, float]
    summary: Dict[str, Any]


class HistoryResponse(BaseModel):
    """GET /learning/history"""
    events: List[Dict[str, Any]]
    total: int
