"""
Phase 4 — LangGraph Learning State
Typed state passed through every graph node.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Learning Event Model
# ---------------------------------------------------------------------------

class LearningEvent(BaseModel):
    """Atomic evidence unit produced by any AlgoMentor feature."""
    event_type: str          # PRACTICE_SUCCESS | PRACTICE_FAILURE | HINT_USED |
                             # PATTERN_CORRECT | PATTERN_INCORRECT |
                             # PREDICTION_CORRECT | PREDICTION_INCORRECT |
                             # DEBUGGING_ERROR | EDGE_CASE_FAILURE |
                             # COMPLEXITY_MISUNDERSTANDING | ALGORITHM_COMPLETED |
                             # QUIZ_CORRECT | QUIZ_INCORRECT
    algorithm: str           # e.g. "binary_search", "bubble_sort", "bfs"
    pattern: Optional[str] = None      # e.g. "Sliding Window", "Two Pointers"
    concept: Optional[str] = None      # e.g. "boundary_handling", "index_safety"
    difficulty: str = "medium"         # easy | medium | hard
    outcome: str = "unknown"           # success | failure | partial | unknown
    hints_used: int = 0
    error_category: Optional[str] = None   # off_by_one | wrong_update | edge_case | etc.
    score: float = 0.0                 # 0.0 – 1.0
    source_feature: str = "unknown"    # practice | debugger | pattern | prediction | complexity
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    session_id: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# Weakness Model
# ---------------------------------------------------------------------------

class Weakness(BaseModel):
    weakness_type: str         # e.g. "boundary_handling", "binary_search_boundaries"
    related_algorithm: Optional[str] = None
    related_pattern: Optional[str] = None
    related_concept: Optional[str] = None
    frequency: int = 1
    severity: str = "low"      # low | medium | high
    last_occurrence: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    supporting_event_ids: List[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Recommendation Model
# ---------------------------------------------------------------------------

class Recommendation(BaseModel):
    algorithm: Optional[str] = None
    pattern: Optional[str] = None
    concept: Optional[str] = None
    activity_type: str = "practice"   # practice | review | quiz | debugger
    difficulty: str = "medium"
    priority_score: float = 0.0       # higher = more urgent
    reasons: List[str] = Field(default_factory=list)
    mastery_snapshot: float = 0.0


# ---------------------------------------------------------------------------
# Revision Item Model
# ---------------------------------------------------------------------------

class RevisionPlanItem(BaseModel):
    topic: str
    concept: Optional[str] = None
    estimated_minutes: int = 5
    mastery_pct: float = 0.0
    reason: str = ""
    due: bool = False
    action: str = "review"            # review | practice | quiz


# ---------------------------------------------------------------------------
# Teaching Intervention
# ---------------------------------------------------------------------------

class TeachingIntervention(BaseModel):
    trigger: str                      # weakness | low_mastery | stagnation
    algorithm: Optional[str] = None
    concept: Optional[str] = None
    message: str = ""                 # AI-generated personalized text
    provider_used: str = "none"
    socratic_question: Optional[str] = None


# ---------------------------------------------------------------------------
# Central Graph State
# ---------------------------------------------------------------------------

class LearningState(BaseModel):
    """Full typed state threaded through the LangGraph workflow."""

    # --- Input ---
    session_id: str = "anonymous"
    event: Optional[LearningEvent] = None
    activity_type: str = "unknown"

    # --- Analysis output ---
    algorithm: str = "unknown"
    pattern: Optional[str] = None
    concept: Optional[str] = None
    difficulty: str = "medium"
    hints_used: int = 0
    outcome: str = "unknown"
    error_category: Optional[str] = None

    # --- Mastery ---
    current_mastery: Dict[str, float] = Field(default_factory=dict)   # key → 0–100
    updated_mastery: Dict[str, float] = Field(default_factory=dict)

    # --- Weakness ---
    detected_weaknesses: List[Weakness] = Field(default_factory=list)
    needs_intervention: bool = False

    # --- Recommendations ---
    recommendations: List[Recommendation] = Field(default_factory=list)

    # --- Revision ---
    revision_plan: List[RevisionPlanItem] = Field(default_factory=list)

    # --- Teaching ---
    teaching_intervention: Optional[TeachingIntervention] = None

    # --- Observability ---
    graph_trace: List[Dict[str, Any]] = Field(default_factory=list)   # node name → status/timing

    class Config:
        arbitrary_types_allowed = True
