"""Schemas for Student Code Intelligence, Runner, Submissions & Review."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class CodeRunRequest(BaseModel):
    code: str = Field(..., min_length=1)
    language: str = Field(..., min_length=1)  # python | cpp | java
    stdin: Optional[str] = ""
    timeout: Optional[float] = 3.0


class CodeSubmitRequest(BaseModel):
    code: str = Field(..., min_length=1)
    language: str = Field(..., min_length=1)
    problem_statement: str = Field(..., min_length=1)
    test_cases: Optional[List[Dict[str, Any]]] = None
    custom_input: Optional[str] = None
    target: Optional[int] = None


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


class ExplainFailureRequest(BaseModel):
    failing_test: Dict[str, Any]
    code: str
    language: str
    detected_pattern: Optional[str] = None
