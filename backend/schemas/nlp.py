"""Pydantic v2 schemas for NLP, RAG, Error Classification, and Mentor endpoints."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class IntentRequest(BaseModel):
    query: str = Field(..., min_length=1)


class ErrorClassificationRequest(BaseModel):
    error_message: Optional[str] = None
    code: Optional[str] = None
    verdict: Optional[str] = None
    diagnostics: List[str] = Field(default_factory=list)


class SemanticSearchRequest(BaseModel):
    query: str = Field(..., min_length=1)
    top_k: int = Field(default=3, ge=1, le=10)
    topic_filter: Optional[str] = None


class CodeSearchRequest(BaseModel):
    query: str = Field(..., min_length=1)
    code: str = Field(..., min_length=1)
    language: str = "python"


class NLPAnalyzeRequest(BaseModel):
    query: str = Field(..., min_length=1)
    code: Optional[str] = None
    language: str = "python"
    error_message: Optional[str] = None
    verdict: Optional[str] = None


class MentorFeedbackRequest(BaseModel):
    question: Optional[str] = None
    code: Optional[str] = None
    language: str = "python"
    algorithm: Optional[str] = None
    verdict: Optional[str] = None
    error_message: Optional[str] = None
    diagnostics: List[str] = Field(default_factory=list)
    hint_level: int = Field(default=1, ge=1, le=5)
    difficulty: str = "medium"


class MentorHintRequest(BaseModel):
    algorithm: str
    pattern: Optional[str] = None
    hint_level: int = Field(default=1, ge=1, le=5)
    code: Optional[str] = None
    error_message: Optional[str] = None
    reveal_solution: bool = False


class MentorExplainRequest(BaseModel):
    query: str = Field(..., min_length=1)
    session_id: str = "default"
    algorithm: Optional[str] = None
    code: Optional[str] = None
    mode: str = "socratic"
