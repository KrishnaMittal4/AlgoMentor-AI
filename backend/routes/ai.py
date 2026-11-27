from fastapi import APIRouter, HTTPException
from schemas.ai import (
    AIExplanationRequest,
    AIExplanationResponse,
    PatternRecognitionRequest,
    PatternRecognitionResponse,
    OptimizationComparisonRequest,
    OptimizationComparisonResponse,
    CodeVisualizationRequest,
    CodeVisualizationResponse,
    CppCompileRequest,
    CppCompileResponse,
    JavaCompileRequest,
    JavaCompileResponse,
)
from services.ai_service import ai_service
from services.cpp_compiler import compile_and_run_cpp
from services.java_compiler import compile_and_run_java
from services.python_tracer import TraceExecutionError

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/explain", response_model=AIExplanationResponse)
async def explain_step(req: AIExplanationRequest):
    try:
        return await ai_service.explain_step(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate explanation: {str(e)}")


@router.post("/hint", response_model=AIExplanationResponse)
async def get_hint(req: AIExplanationRequest):
    req.mode = "hint"
    try:
        return await ai_service.explain_step(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate hint: {str(e)}")


@router.post("/socratic", response_model=AIExplanationResponse)
async def socratic_query(req: AIExplanationRequest):
    req.mode = "socratic"
    try:
        return await ai_service.explain_step(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process query: {str(e)}")


@router.post("/pattern", response_model=PatternRecognitionResponse)
async def recognize_pattern(req: PatternRecognitionRequest):
    try:
        return await ai_service.analyze_pattern(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to recognize pattern: {str(e)}")


@router.post("/optimize", response_model=OptimizationComparisonResponse)
async def compare_optimization(req: OptimizationComparisonRequest):
    try:
        return await ai_service.compare_optimization(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to compare optimizations: {str(e)}")


@router.post("/visualize-code", response_model=CodeVisualizationResponse)
async def visualize_user_code(req: CodeVisualizationRequest):
    try:
        return await ai_service.visualize_code(req)
    except TraceExecutionError as e:
        # The learner's own program could not be run safely: tell them why (422),
        # instead of substituting an invented trace.
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate code animation: {str(e)}")


@router.post("/compile-cpp", response_model=CppCompileResponse)
async def compile_cpp(req: CppCompileRequest):
    try:
        result = await compile_and_run_cpp(req.code, req.input_data, req.target)
        return CppCompileResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"C++ compiler unavailable: {str(e)}")


@router.post("/compile-java", response_model=JavaCompileResponse)
async def compile_java(req: JavaCompileRequest):
    try:
        stdin_data = ""
        if req.input_data:
            stdin_data += req.input_data.strip() + "\n"
        if req.target is not None:
            stdin_data += str(req.target) + "\n"
        result = await compile_and_run_java(req.code, stdin_data=stdin_data)
        stdout_lines = [l for l in (result.get("stdout") or "").splitlines() if l.strip()]
        return JavaCompileResponse(
            compiled=bool(result.get("compiled", False)),
            verdict=str(result.get("verdict", "Executed")),
            compile_error=result.get("compile_error"),
            stdout=stdout_lines,
            stderr=str(result.get("stderr") or ""),
            runtime_ms=float(result.get("runtime_ms") or 0.0),
            exit_code=int(result.get("exit_code") or 0),
            provider_used=str(result.get("provider_used") or "java"),
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Java compiler unavailable: {str(e)}")
