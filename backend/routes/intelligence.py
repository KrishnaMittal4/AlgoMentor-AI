"""Routes for Student Code Intelligence, Test Case Generation, and Provider Health."""
from __future__ import annotations

import shutil
from fastapi import APIRouter

from core.config import settings
from schemas.intelligence import CodeReviewRequest, TestCaseGenRequest
from services.code_intelligence import generate_test_cases, review_student_code
from services.embedding_service import embedding_service

router = APIRouter(prefix="/api/intelligence", tags=["code-intelligence"])


@router.post("/review")
async def code_review(req: CodeReviewRequest):
    return await review_student_code(
        code=req.code,
        language=req.language,
        problem_statement=req.problem_statement,
        input_data=req.input_data,
        target=req.target,
        expected_array=req.expected_array,
    )


@router.post("/test-cases")
async def test_case_generator(req: TestCaseGenRequest):
    return generate_test_cases(
        problem_statement=req.problem_statement,
        pattern=req.pattern,
        code=req.code,
    )


@router.get("/providers")
async def provider_health():
    return {
        "gemini_configured": bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip()),
        "groq_configured": bool(settings.GROQ_API_KEY and settings.GROQ_API_KEY.strip()),
        "embedding_backend": embedding_service.backend_used,
        "local_gpp_available": bool(shutil.which("g++")),
        "python_sandbox": "sys.settrace-subprocess",
    }
