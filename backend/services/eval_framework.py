"""
Reproducible NLP & RAG Evaluation Framework.
Computes real metrics (no fabricated numbers):
  - Intent Classification: Accuracy, Macro Precision/Recall/F1, Confusion Matrix
  - Pattern Detection: Top-1 Accuracy, Top-3 Accuracy, Macro Precision/Recall/F1
  - Error Classification: Accuracy, Macro Precision/Recall/F1
  - RAG Retrieval: Precision@K, Recall@K, Hit Rate@K, MRR
Run via:
  python -m services.eval_framework
"""
from __future__ import annotations

import json
from typing import Any, Dict, List, Tuple
from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support

from services.error_classifier import classify_error
from services.nlp_service import classify_intent
from services.pattern_ml import pattern_ml_classifier
from services.rag_service import rag_service


INTENT_EVAL_SET: List[Tuple[str, str]] = [
    ("Why is my binary search giving the wrong answer?", "debug_code"),
    ("What does IndexError list index out of range mean?", "explain_error"),
    ("What is the time and space complexity of this code?", "complexity_analysis"),
    ("Give me a hint without spoiling the answer", "give_hint"),
    ("Which coding pattern fits this problem?", "pattern_identification"),
    ("How can I optimize this O(n^2) loop?", "optimize_code"),
    ("Compare BFS vs DFS trade-offs", "compare_algorithms"),
    ("Trace this code step by step on [1, 2, 3]", "dry_run"),
    ("What edge cases could break my code?", "edge_case_analysis"),
    ("Recommend a practice problem for me", "generate_practice"),
]

PATTERN_EVAL_SET: List[Tuple[str, str]] = [
    ("longest contiguous substring without repeating characters", "Sliding Window"),
    ("two sum in a sorted array return indices", "Two Pointers"),
    ("search target in a sorted array in O(log n)", "Binary Search"),
    ("coin change fewest coins to make amount", "Dynamic Programming"),
    ("binary tree level order traversal", "Trees / BFS & DFS"),
    ("number of islands grid connected components", "Graphs / Shortest Path"),
    ("daily temperatures next greater element", "Stacks & Monotonic Stack"),
    ("group anagrams by character frequency", "Hash Map / Frequency Counting"),
]

ERROR_EVAL_SET: List[Tuple[str, str, str]] = [
    ("IndexError: list index out of range", "for i in range(len(arr)+1): arr[i]", "Indexing Error"),
    ("SyntaxError: invalid syntax", "if x == 1 print(x)", "Syntax Error"),
    ("RecursionError: maximum recursion depth exceeded", "def f(n): return f(n)", "Recursion Issue"),
    ("Time Limit Exceeded", "while left < right:\n    left = mid", "Infinite Loop"),
    ("Wrong Answer", "if arr[i] < arr[i+1]: pass", "Logical Error"),
]

RAG_EVAL_SET: List[Tuple[str, str]] = [
    ("How do I avoid infinite loop in binary search?", "Binary Search"),
    ("How to find two numbers summing to target in O(n)?", "Hashing"),
    ("How does sliding window shrink condition work?", "Sliding Window"),
    ("When to use monotonic stack?", "Stack"),
    ("How does dynamic programming avoid duplicate recursion?", "Dynamic Programming"),
]


def evaluate_all(k: int = 3) -> Dict[str, Any]:
    # 1. Intent
    y_true_i = [y for _, y in INTENT_EVAL_SET]
    y_pred_i = [classify_intent(q)["intent"] for q, _ in INTENT_EVAL_SET]
    p_i, r_i, f1_i, _ = precision_recall_fscore_support(y_true_i, y_pred_i, average="macro", zero_division=0)
    labels_i = sorted(set(y_true_i) | set(y_pred_i))
    cm_i = confusion_matrix(y_true_i, y_pred_i, labels=labels_i).tolist()

    # 2. Pattern
    y_true_p = [y for _, y in PATTERN_EVAL_SET]
    preds_p = [pattern_ml_classifier.predict(q) for q, _ in PATTERN_EVAL_SET]
    y_pred_p = [p["recommended_pattern"] for p in preds_p]
    top3_hits = sum(
        1 for p, (_, truth) in zip(preds_p, PATTERN_EVAL_SET)
        if truth in [t["pattern"] for t in p.get("top_predictions", [])[:3]]
    )
    p_p, r_p, f1_p, _ = precision_recall_fscore_support(y_true_p, y_pred_p, average="macro", zero_division=0)

    # 3. Error
    y_true_e = [y for _, _, y in ERROR_EVAL_SET]
    y_pred_e = [classify_error(error_message=err, code=code)["error_type"] for err, code, _ in ERROR_EVAL_SET]
    p_e, r_e, f1_e, _ = precision_recall_fscore_support(y_true_e, y_pred_e, average="macro", zero_division=0)

    # 4. RAG
    hits_at_k = 0
    rr_sum = 0.0
    prec_sum = 0.0
    for q, expected_topic in RAG_EVAL_SET:
        res = rag_service.retrieve(q, top_k=k)
        topics = [r["topic"] for r in res]
        matched_positions = [idx + 1 for idx, t in enumerate(topics) if expected_topic.lower() in t.lower()]
        if matched_positions:
            hits_at_k += 1
            rr_sum += 1.0 / matched_positions[0]
            prec_sum += len(matched_positions) / max(1, len(res))
    n_rag = len(RAG_EVAL_SET)

    return {
        "intent_classification": {
            "samples": len(INTENT_EVAL_SET),
            "accuracy": round(float(accuracy_score(y_true_i, y_pred_i)), 4),
            "precision": round(float(p_i), 4),
            "recall": round(float(r_i), 4),
            "f1": round(float(f1_i), 4),
            "labels": labels_i,
            "confusion_matrix": cm_i,
        },
        "pattern_detection": {
            "samples": len(PATTERN_EVAL_SET),
            "top1_accuracy": round(float(accuracy_score(y_true_p, y_pred_p)), 4),
            "top3_accuracy": round(top3_hits / max(1, len(PATTERN_EVAL_SET)), 4),
            "precision": round(float(p_p), 4),
            "recall": round(float(r_p), 4),
            "f1": round(float(f1_p), 4),
        },
        "error_classification": {
            "samples": len(ERROR_EVAL_SET),
            "accuracy": round(float(accuracy_score(y_true_e, y_pred_e)), 4),
            "precision": round(float(p_e), 4),
            "recall": round(float(r_e), 4),
            "f1": round(float(f1_e), 4),
        },
        "rag_retrieval": {
            "k": k,
            "samples": n_rag,
            "hit_rate_at_k": round(hits_at_k / max(1, n_rag), 4),
            "precision_at_k": round(prec_sum / max(1, n_rag), 4),
            "recall_at_k": round(hits_at_k / max(1, n_rag), 4),
            "mrr": round(rr_sum / max(1, n_rag), 4),
        },
    }


if __name__ == "__main__":
    print(json.dumps(evaluate_all(), indent=2))
