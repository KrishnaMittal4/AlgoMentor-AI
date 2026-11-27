"""Routes for Student Code Intelligence, Execution Sandbox, and Submission Pipeline."""
from __future__ import annotations

import shutil
from dataclasses import asdict
from fastapi import APIRouter, HTTPException

from core.config import settings
from schemas.intelligence import (
    CodeReviewRequest,
    CodeRunRequest,
    CodeSubmitRequest,
    ExplainFailureRequest,
    TestCaseGenRequest,
)
from services.code_executor import (
    CodeSecurityError,
    SUPPORTED_LANGUAGES,
    UnsupportedLanguageError,
    execute_code,
    normalize_language,
)
from services.code_intelligence import (
    explain_failing_test,
    generate_test_cases,
    review_student_code,
    submit_student_code,
)
from services.embedding_service import embedding_service

router = APIRouter(prefix="/api/intelligence", tags=["code-intelligence"])


@router.get("/languages")
async def get_supported_languages():
    """Return all supported execution languages and environment availability."""
    return {
        "supported_languages": sorted(list(SUPPORTED_LANGUAGES)),
        "default_language": "python",
        "aliases": {
            "python": ["python", "python3", "py"],
            "cpp": ["cpp", "c++", "cplusplus"],
            "java": ["java"],
        },
        "compilers": {
            "python": "Local CPython 3.11 Subprocess (Isolated)",
            "cpp": "Local g++" if shutil.which("g++") else "Remote Wandbox (gcc-head)",
            "java": "Local javac" if shutil.which("javac") else "Remote Wandbox (openjdk-jdk-21+35)",
        },
    }


@router.post("/run")
async def run_code_endpoint(req: CodeRunRequest):
    """Safely compile and run student code against stdin input."""
    try:
        norm_lang = normalize_language(req.language)
        result = await execute_code(
            code=req.code,
            language=norm_lang,
            stdin_data=req.stdin or "",
            timeout=req.timeout or 3.0,
        )
        return asdict(result)
    except UnsupportedLanguageError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except CodeSecurityError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Execution failed: {str(exc)}")


@router.post("/submit")
async def submit_code_endpoint(req: CodeSubmitRequest):
    """
    Unified Phase 1 Submission Pipeline:
    Executes all test cases, classifies errors, computes complexity, detects DSA pattern,
    generates deterministic review scores, and produces Visual Debugger hook payload.
    """
    try:
        norm_lang = normalize_language(req.language)
        return await submit_student_code(
            code=req.code,
            language=norm_lang,
            problem_statement=req.problem_statement,
            test_cases=req.test_cases,
            custom_input=req.custom_input,
            target=req.target,
        )
    except UnsupportedLanguageError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except CodeSecurityError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Submission pipeline failed: {str(exc)}")


@router.post("/review")
async def code_review(req: CodeReviewRequest):
    """Detailed code review and scoring for student submission."""
    try:
        return await review_student_code(
            code=req.code,
            language=req.language,
            problem_statement=req.problem_statement,
            input_data=req.input_data,
            target=req.target,
            expected_array=req.expected_array,
        )
    except UnsupportedLanguageError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except CodeSecurityError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Review failed: {str(exc)}")


@router.post("/test-cases")
async def test_case_generator(req: TestCaseGenRequest):
    """Generate categorized test cases (Normal, Boundary, Edge, Adversarial)."""
    return generate_test_cases(
        problem_statement=req.problem_statement,
        pattern=req.pattern,
        code=req.code,
    )


@router.post("/explain-failure")
async def explain_failure_endpoint(req: ExplainFailureRequest):
    """Explain a failing test case with educational Socratic hints."""
    try:
        norm_lang = normalize_language(req.language)
        return explain_failing_test(
            failing_test=req.failing_test,
            code=req.code,
            language=norm_lang,
            detected_pattern=req.detected_pattern,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error explanation failed: {str(exc)}")


@router.get("/providers")
async def provider_health():
    return {
        "gemini_configured": bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip()),
        "groq_configured": bool(settings.GROQ_API_KEY and settings.GROQ_API_KEY.strip()),
        "embedding_backend": embedding_service.backend_used,
        "local_gpp_available": bool(shutil.which("g++")),
        "local_javac_available": bool(shutil.which("javac")),
        "python_sandbox": "sys.settrace-isolated-subprocess",
    }
