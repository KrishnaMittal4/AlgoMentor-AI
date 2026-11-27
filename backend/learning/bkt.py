"""
AlgoMentor AI — Phase 2 Bayesian Knowledge Tracing (BKT) & Confidence Engine
Computes topic, pattern, and concept mastery with assistance discounting,
confidence estimation, and overall DSA readiness scoring.
"""
from __future__ import annotations
from typing import Any, Dict, List, Optional, Tuple
from pydantic import BaseModel


# Core BKT hyperparameters
P_INIT = 0.20      # Prior probability of mastery
P_TRANSIT = 0.15   # Probability of transitioning from unmastered to mastered
P_GUESS = 0.20     # Probability of a correct answer despite lack of mastery
P_SLIP = 0.10      # Probability of an incorrect answer despite mastery

# Core syllabus standards for complete DSA tracking
CORE_TOPICS = [
    "arrays",
    "two_pointers",
    "binary_search",
    "sliding_window",
    "linked_lists",
    "trees",
    "graphs",
    "dynamic_programming",
]

CORE_PATTERNS = [
    "Two Pointers",
    "Sliding Window",
    "Binary Search",
    "Fast & Slow Pointers",
    "DFS / BFS",
    "Prefix Sum",
    "Monotonic Stack",
]


class MasteryProfile(BaseModel):
    name: str
    category: str              # 'topic' | 'pattern' | 'concept'
    mastery_score: float       # 0.0 - 100.0
    attempts_count: int = 0
    independent_solves: int = 0
    hinted_solves: int = 0
    confidence_level: str = "not_assessed"  # 'not_assessed' | 'low' | 'medium' | 'high'
    last_assessed_at: Optional[str] = None


class ReadinessBreakdown(BaseModel):
    overall_score: int         # 0 - 100
    topic_coverage_score: int  # 0 - 100 (25% weight)
    core_mastery_score: int    # 0 - 100 (30% weight)
    pattern_score: int         # 0 - 100 (20% weight)
    independent_rate_score: int# 0 - 100 (15% weight)
    revision_retention_score: int # 0 - 100 (10% weight)
    assessed_topics_count: int
    total_core_topics: int = len(CORE_TOPICS)
    confidence: str            # 'not_assessed' | 'calibrating' | 'confident'


def calculate_bkt_posterior(
    current_score_pct: float,
    is_correct: bool,
    hints_used: int = 0,
    solution_viewed: bool = False,
) -> float:
    """
    Computes updated mastery probability using BKT with hint discounting.
    - Independent solve: full learning transition (P_T = 0.15)
    - 1-2 hints: moderate learning transition (P_T = 0.08)
    - 3+ hints: slight learning transition (P_T = 0.03)
    - Solution viewed: minimal transition (P_T = 0.01)
    """
    p_l = max(0.05, min(0.99, current_score_pct / 100.0))

    if solution_viewed:
        effective_pt = 0.01
    elif hints_used == 0:
        effective_pt = P_TRANSIT
    elif hints_used in (1, 2):
        effective_pt = 0.08
    else:
        effective_pt = 0.03

    if is_correct:
        num = p_l * (1.0 - P_SLIP)
        den = num + (1.0 - p_l) * P_GUESS
        p_post = num / den if den > 0 else p_l
        p_new = p_post + (1.0 - p_post) * effective_pt
    else:
        num = p_l * P_SLIP
        den = num + (1.0 - p_l) * (1.0 - P_GUESS)
        p_post = num / den if den > 0 else p_l
        p_new = p_post + (1.0 - p_post) * (effective_pt * 0.25)

    return round(max(0.0, min(100.0, p_new * 100.0)), 2)


def get_confidence_level(attempts_count: int) -> str:
    """
    Determines confidence tier based on observation sample size:
    - 0 attempts: not_assessed (cold start)
    - 1-2 attempts: low (early estimate)
    - 3-6 attempts: medium (calibrating)
    - 7+ attempts: high (solid statistical foundation)
    """
    if attempts_count <= 0:
        return "not_assessed"
    if attempts_count <= 2:
        return "low"
    if attempts_count <= 6:
        return "medium"
    return "high"


def calculate_dsa_readiness(
    topic_profiles: Dict[str, Dict[str, Any]],
    pattern_profiles: Dict[str, Dict[str, Any]],
    attempts: List[Dict[str, Any]],
    revision_items: List[Dict[str, Any]],
) -> ReadinessBreakdown:
    """
    Deterministic calculation of Overall DSA Readiness.
    Weighted combination:
      - 25% Topic Coverage
      - 30% Core Mastery Average
      - 20% Pattern Recognition Average
      - 15% Independent Solve Rate
      - 10% Revision Retention
    """
    total_attempts = len(attempts)
    if total_attempts == 0:
        return ReadinessBreakdown(
            overall_score=0,
            topic_coverage_score=0,
            core_mastery_score=0,
            pattern_score=0,
            independent_rate_score=0,
            revision_retention_score=0,
            assessed_topics_count=0,
            confidence="not_assessed",
        )

    # 1. Topic Coverage: fraction of CORE_TOPICS assessed with mastery >= 50%
    mastered_core = 0
    assessed_topics = 0
    core_mastery_sum = 0.0

    for topic in CORE_TOPICS:
        t_data = topic_profiles.get(topic) or topic_profiles.get(f"topic:{topic}")
        if t_data and t_data.get("attempts_count", 0) > 0:
            assessed_topics += 1
            score = float(t_data.get("mastery_score", 0.0))
            core_mastery_sum += score
            if score >= 50.0:
                mastered_core += 1

    topic_coverage_score = int(round((mastered_core / len(CORE_TOPICS)) * 100))
    core_mastery_score = int(round(core_mastery_sum / max(1, assessed_topics))) if assessed_topics > 0 else 0

    # 2. Pattern Score: average mastery of assessed patterns
    assessed_patterns = 0
    pattern_sum = 0.0
    for pat in CORE_PATTERNS:
        p_data = pattern_profiles.get(pat) or pattern_profiles.get(f"pattern:{pat}")
        if p_data and p_data.get("attempts_count", 0) > 0:
            assessed_patterns += 1
            pattern_sum += float(p_data.get("mastery_score", 0.0))

    pattern_score = int(round(pattern_sum / max(1, assessed_patterns))) if assessed_patterns > 0 else 0

    # 3. Independent Solve Rate
    independent_solves = sum(1 for a in attempts if a.get("status") == "passed" and a.get("hints_used", 0) == 0)
    passed_attempts = sum(1 for a in attempts if a.get("status") == "passed")
    independent_rate_score = int(round((independent_solves / max(1, passed_attempts)) * 100)) if passed_attempts > 0 else 0

    # 4. Revision Retention
    completed_revisions = sum(1 for r in revision_items if not r.get("due", False))
    revision_retention_score = int(round((completed_revisions / max(1, len(revision_items))) * 100)) if revision_items else 80

    # Weighted Overall Score
    overall = (
        0.25 * topic_coverage_score +
        0.30 * core_mastery_score +
        0.20 * pattern_score +
        0.15 * independent_rate_score +
        0.10 * revision_retention_score
    )
    overall_score = int(round(max(0, min(100, overall))))

    if total_attempts < 3:
        conf = "not_assessed"
    elif total_attempts < 8:
        conf = "calibrating"
    else:
        conf = "confident"

    return ReadinessBreakdown(
        overall_score=overall_score,
        topic_coverage_score=topic_coverage_score,
        core_mastery_score=core_mastery_score,
        pattern_score=pattern_score,
        independent_rate_score=independent_rate_score,
        revision_retention_score=revision_retention_score,
        assessed_topics_count=assessed_topics,
        confidence=conf,
    )
