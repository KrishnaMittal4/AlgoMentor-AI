"""Schemas for Student Code Intelligence & Test Case Generation."""
from __future__ import annotations

from typing import List, Optional
from pydantic import BaseModel, Field


class CodeReviewRequest(BaseModel):
    code: str = Field(..., min_length=1)
    language: Optional[str] = None
    problem_statement: Optional[str] = None
    input_data: Optional[str] = None
    target: Optional[int] = None
    expected_array: Optional[List[int]] = None


class TestCaseGenRequest(BaseModel):
    problem_statement: str = Field(..., min_length=1)
    pattern: Optional[str] = None
    code: Optional[str] = None
