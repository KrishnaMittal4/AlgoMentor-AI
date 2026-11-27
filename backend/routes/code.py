"""
API Router for /api/code endpoints (Phase 1 Code Lab & Judge Convention).
Delegates to unified code execution and intelligence engine.
"""
from __future__ import annotations

from fastapi import APIRouter
from routes.intelligence import (
    code_review,
    explain_failure_endpoint,
    get_supported_languages,
    provider_health,
    run_code_endpoint,
    submit_code_endpoint,
    test_case_generator,
)
from schemas.intelligence import (
    CodeReviewRequest,
    CodeRunRequest,
    CodeSubmitRequest,
    ExplainFailureRequest,
    TestCaseGenRequest,
)

router = APIRouter(prefix="/api/code", tags=["code-execution"])

router.add_api_route("/languages", get_supported_languages, methods=["GET"])
router.add_api_route("/run", run_code_endpoint, methods=["POST"])
router.add_api_route("/submit", submit_code_endpoint, methods=["POST"])
router.add_api_route("/review", code_review, methods=["POST"])
router.add_api_route("/generate-tests", test_case_generator, methods=["POST"])
router.add_api_route("/explain-failure", explain_failure_endpoint, methods=["POST"])
router.add_api_route("/providers", provider_health, methods=["GET"])
