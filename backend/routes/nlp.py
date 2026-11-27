"""
API Routes for NLP Intent, Semantic Search, Error Classification,
RAG Knowledge Retrieval, Progressive Hints, and Personalized Mentor Feedback.
"""
from __future__ import annotations

from fastapi import APIRouter

from learning.store import learning_store
from schemas.nlp import (
    CodeSearchRequest,
    ErrorClassificationRequest,
    IntentRequest,
    MentorExplainRequest,
    MentorFeedbackRequest,
    MentorHintRequest,
    NLPAnalyzeRequest,
    SemanticSearchRequest,
)
from services.embedding_service import embedding_service
from services.error_classifier import classify_error
from services.feedback_service import generate_personalized_feedback, generate_progressive_hint
from services.nlp_service import classify_intent, explain_complexity_nl, search_code_nl
from services.rag_service import rag_service
from services.counterexample_service import find_counterexample

router = APIRouter(tags=["nlp-mentor"])


@router.post("/api/nlp/intent")
async def detect_intent(req: IntentRequest):
    return classify_intent(req.query)


@router.post("/api/nlp/error-classification")
async def classify_code_error(req: ErrorClassificationRequest):
    return classify_error(
        error_message=req.error_message,
        code=req.code,
        verdict=req.verdict,
        diagnostics=req.diagnostics,
    )


@router.post("/api/nlp/semantic-search")
@router.post("/api/rag/search")
async def semantic_rag_search(req: SemanticSearchRequest):
    results = rag_service.retrieve(req.query, top_k=req.top_k, topic_filter=req.topic_filter)
    return {
        "query": req.query,
        "embedding_backend": embedding_service.backend_used,
        "results": results,
    }


@router.post("/api/nlp/code-search")
async def natural_language_code_search(req: CodeSearchRequest):
    matches = search_code_nl(req.query, req.code, language=req.language)
    return {"query": req.query, "matches": matches}


@router.post("/api/nlp/analyze")
async def analyze_nlp_pipeline(req: NLPAnalyzeRequest):
    intent = classify_intent(req.query)
    rag_hits = rag_service.retrieve(req.query, top_k=3)
    complexity = explain_complexity_nl(req.code, req.language) if req.code else None
    code_matches = search_code_nl(req.query, req.code, req.language) if req.code else []
    error_info = (
        classify_error(error_message=req.error_message, code=req.code, verdict=req.verdict)
        if (req.error_message or req.verdict)
        else None
    )
    return {
        "intent": intent,
        "complexity": complexity,
        "error_classification": error_info,
        "code_matches": code_matches,
        "rag_context": rag_hits,
    }


@router.post("/api/mentor/feedback")
async def mentor_feedback(req: MentorFeedbackRequest):
    return generate_personalized_feedback(
        question=req.question,
        code=req.code,
        language=req.language,
        algorithm=req.algorithm,
        verdict=req.verdict,
        error_message=req.error_message,
        diagnostics=req.diagnostics,
        hint_level=req.hint_level,
        difficulty=req.difficulty,
    )


@router.post("/api/mentor/hint")
async def mentor_progressive_hint(req: MentorHintRequest):
    return generate_progressive_hint(
        algorithm=req.algorithm,
        pattern=req.pattern,
        hint_level=req.hint_level,
        code=req.code,
        error_message=req.error_message,
        reveal_solution=req.reveal_solution,
    )


@router.post("/api/mentor/explain")
async def mentor_rag_explain(req: MentorExplainRequest):
    intent = classify_intent(req.query)
    rag_res = await rag_service.explain_with_rag(
        query=req.query,
        session_id=req.session_id,
        algorithm=req.algorithm,
        code=req.code,
        mode=req.mode,
    )
    return {"intent": intent, **rag_res}


@router.get("/api/learning/profile")
async def get_learning_profile():
    mastery = learning_store.get_mastery()
    weaknesses = learning_store.get_weaknesses()
    history = learning_store.get_activity_history()
    strong = sorted(mastery.items(), key=lambda x: x[1], reverse=True)[:5]
    weak = sorted(mastery.items(), key=lambda x: x[1])[:5]
    return {
        "mastery": mastery,
        "strong_topics": [{"topic": k, "score": v} for k, v in strong],
        "weak_topics": [{"topic": k, "score": v} for k, v in weak],
        "repeated_mistakes": weaknesses,
        "recent_history": list(reversed(history[-20:])),
        "recommended_next_topic": weak[0][0] if weak else None,
    }


@router.get("/api/learning/recommendations")
async def get_api_learning_recommendations():
    return {"recommendations": learning_store.get_recommendations()}


@router.post("/api/judge/counterexample")
async def run_counterexample_finder(body: dict):
    code = str(body.get("code") or "")
    problem_id = str(body.get("problem_id") or "sort")
    if not code.strip():
        return {"found": False, "reason": "No code provided."}
    return find_counterexample(code=code, problem_id=problem_id)
