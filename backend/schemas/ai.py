from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field


class AIExplanationRequest(BaseModel):
    algorithm_id: str
    topic_id: str
    step_number: int
    total_steps: int
    current_line: Optional[int] = None
    code_snippet: Optional[str] = None
    variables: Dict[str, Any] = Field(default_factory=dict)
    data_state: Dict[str, Any] = Field(default_factory=dict)
    user_question: Optional[str] = None
    mode: str = "socratic"  # socratic | hint | simple | hinglish | why | next_step | intuition
    student_level: str = "intermediate"  # beginner | intermediate | advanced


class AIExplanationResponse(BaseModel):
    provider_used: str
    content: str
    socratic_question: Optional[str] = None
    key_takeaway: Optional[str] = None
    highlight_indices: List[int] = Field(default_factory=list)
    highlight_nodes: List[str] = Field(default_factory=list)
    status: str = "success"


class PatternRecognitionRequest(BaseModel):
    problem_title: str
    problem_description: str
    constraints: Optional[str] = None
    selected_signals: List[str] = Field(default_factory=list)


class PatternRecognitionResponse(BaseModel):
    recommended_pattern: str
    confidence: float
    reasoning_steps: List[str]
    signals_matched: List[str]
    time_complexity_target: str
    space_complexity_target: str
    provider_used: str
    top_predictions: List[Dict[str, Any]] = Field(default_factory=list)


class OptimizationComparisonRequest(BaseModel):
    problem_name: str
    brute_force_approach: str
    optimized_approach: str
    input_size_n: int


class OptimizationComparisonResponse(BaseModel):
    tradeoff_summary: str
    time_comparison: str
    space_comparison: str
    key_insight: str
    provider_used: str


class CodeVisualizationRequest(BaseModel):
    code: str
    language: str = "python"  # python | javascript | typescript | cpp | java
    input_data: Optional[str] = None  # e.g. "4, 2, 7, 1, 3"
    target: Optional[int] = None
    algorithm_name: Optional[str] = None


class ExecutionStep(BaseModel):
    step: int
    line: int
    type: str = "execute"
    event: Optional[str] = None
    array: List[Optional[int]] = Field(default_factory=list)
    active: List[int] = Field(default_factory=list)
    sorted: Optional[List[int]] = None
    dimmed: Optional[List[int]] = None
    vars: Dict[str, Any] = Field(default_factory=dict)
    changed_vars: Dict[str, Any] = Field(default_factory=dict)
    pointers: Dict[str, Any] = Field(default_factory=dict)
    read: Optional[Dict[str, Any]] = None
    write: Optional[Dict[str, Any]] = None
    condition: Optional[Dict[str, Any]] = None
    warning: Optional[str] = None
    socratic_hint: Optional[str] = None
    message: str
    explanation: Optional[Dict[str, Any]] = None
    narration: Dict[str, str] = Field(default_factory=dict)
    prediction: Optional[Dict[str, Any]] = None
    stdout_upto: int = 0
    hashMapState: Optional[Dict[str, Any]] = None
    visualizer: Optional[str] = None


class CodeVisualizationResponse(BaseModel):
    algorithm_name: str
    language: str
    code_lines: List[str]
    complexity: Dict[str, str] = Field(default_factory=lambda: {"time": "O(n)", "space": "O(1)"})
    steps: List[ExecutionStep]
    explanation_summary: str
    provider_used: str
    status: str = "success"
    visualizer: Optional[str] = None
    # Phase 3: Explicit Trace Modes
    #   verified   - runtime state genuinely captured
    #   simulation - inferred from recognized patterns
    #   failure    - execution state of a failing test case
    trace_mode: str = "simulation"
    trace_badge: str = "✨ AI SIMULATION"
    trace_badge_description: str = "Generated from recognized code structure. The code has not been executed, so this visualization does not prove correctness."
    trace_exactness: str = "ai_estimate"
    terminated: bool = True              # False if the program had to be stopped
    trace_notice: Optional[str] = None   # human-readable caveat shown in the UI
    stdout: List[str] = Field(default_factory=list)
    runtime_ms: Optional[float] = None
    operations_summary: Dict[str, int] = Field(default_factory=dict)
    warnings: List[str] = Field(default_factory=list)
    verified: bool = False


class CppCompileRequest(BaseModel):
    code: str
    input_data: Optional[str] = None
    target: Optional[int] = None


class CppCompileResponse(BaseModel):
    compiled: bool
    verdict: str  # Executed | Compile Error | Runtime Error | Time Limit Exceeded
    compile_error: Optional[str] = None
    stdout: List[str] = Field(default_factory=list)
    stderr: str = ""
    final_array: List[int] = Field(default_factory=list)
    return_value: Optional[int] = None
    runtime_ms: float = 0.0
    provider_used: str = "piston-g++"


class JavaCompileRequest(BaseModel):
    code: str
    input_data: Optional[str] = None
    target: Optional[int] = None


class JavaCompileResponse(BaseModel):
    compiled: bool
    verdict: str  # Executed | Compile Error | Runtime Error | Time Limit Exceeded
    compile_error: Optional[str] = None
    stdout: List[str] = Field(default_factory=list)
    stderr: str = ""
    runtime_ms: float = 0.0
    exit_code: int = 0
    provider_used: str = "local-java"
