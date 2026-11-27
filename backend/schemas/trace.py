"""
AlgoMentor AI — Phase 3 Normalized Trace Schemas
Universal execution-aware trace representation supporting:
- Verified Trace (captured from execution state)
- AI Simulation (inferred from recognized code structure)
- Failure Trace (execution-captured bug / invariant violation)
"""
from __future__ import annotations
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class OperationCounter(BaseModel):
    comparisons: int = 0
    array_reads: int = 0
    array_writes: int = 0
    swaps: int = 0
    iterations: int = 0


class TraceExplanation(BaseModel):
    what: str = ""
    why: str = ""
    code: str = ""
    concept: str = ""


class TraceReadOp(BaseModel):
    structure: str = "arr"
    index: int
    value: Any


class TraceWriteOp(BaseModel):
    structure: str = "arr"
    index: int
    old_value: Optional[Any] = None
    new_value: Any


class NormalizedTraceStep(BaseModel):
    step: int
    line: int
    event: str  # 'array_read' | 'array_write' | 'array_swap' | 'array_insert' | 'pointer_move' | 'comparison' | 'condition' | 'warning' | 'error' | 'done' | 'init'
    array: List[Any] = Field(default_factory=list)
    active: List[int] = Field(default_factory=list)
    dimmed: List[int] = Field(default_factory=list)
    sorted: List[int] = Field(default_factory=list)
    vars: Dict[str, Any] = Field(default_factory=dict)
    changed_vars: Dict[str, Any] = Field(default_factory=dict)
    pointers: Dict[str, Any] = Field(default_factory=dict)
    read: Optional[TraceReadOp] = None
    write: Optional[TraceWriteOp] = None
    condition: Optional[Dict[str, Any]] = None
    warning: Optional[str] = None
    socratic_hint: Optional[str] = None
    message: str = ""
    explanation: Optional[TraceExplanation] = None
    narration: Dict[str, str] = Field(default_factory=dict)


class UniversalTraceResponse(BaseModel):
    trace_id: str
    trace_mode: str  # 'verified' | 'simulation' | 'failure'
    trace_badge: str  # '🟢 VERIFIED TRACE' | '✨ AI SIMULATION' | '🔴 FAILURE TRACE'
    trace_badge_description: str
    algorithm: str
    operation: str  # e.g. 'Array Insertion', 'Binary Search', 'Two Pointers'
    language: str
    code_lines: List[str]
    initial_state: Dict[str, Any] = Field(default_factory=dict)
    steps: List[NormalizedTraceStep] = Field(default_factory=list)
    final_state: Dict[str, Any] = Field(default_factory=dict)
    operations_summary: OperationCounter = Field(default_factory=OperationCounter)
    complexity: Dict[str, str] = Field(default_factory=dict)
    warnings: List[str] = Field(default_factory=list)
    visualizer: str = "array"  # 'array' | 'linked_list' | 'stack' | 'tree' | 'graph' | 'dp'
    verified: bool = False
    compression_notice: Optional[str] = None
