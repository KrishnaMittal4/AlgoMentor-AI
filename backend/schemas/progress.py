from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class TopicProgressItem(BaseModel):
    topic_id: str
    topic_name: str
    mastery_score: int
    problems_solved: int
    total_problems: int
    status: str  # not_started | learning | practicing | mastered


class UserProgressResponse(BaseModel):
    user_id: str
    xp: int
    streak_days: int
    topics: List[TopicProgressItem]
    weak_topics: List[str]
    recommended_topic: str
    daily_goal_target: int
    daily_goal_current: int


class ProgressUpdateRequest(BaseModel):
    topic_id: str
    problem_id: Optional[str] = None
    prediction_correct: Optional[bool] = None
    step_completed: bool = False
    xp_earned: int = 10


class RevisionItem(BaseModel):
    id: str
    concept_key: str
    concept_title: str
    topic_id: str
    difficulty: str  # easy | good | hard
    next_review_due: str
    notes: Optional[str] = None


class RevisionResultRequest(BaseModel):
    concept_key: str
    rating: str  # easy | good | hard
