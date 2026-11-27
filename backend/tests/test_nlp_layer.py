"""
Tests for the NLP + Generative AI Layer:
- Intent classification (14 intents)
- Semantic similarity & embedding service
- Error classification (13 categories) + beginner breakdown
- RAG retrieval & grounded explanation
- Progressive hints (Levels 1-5)
- Natural-language code search
- Complexity explanation
- API validation & fallback behavior
"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi.testclient import TestClient
from main import app
from services.error_classifier import classify_error
from services.feedback_service import generate_progressive_hint
from services.nlp_service import classify_intent, explain_complexity_nl, search_code_nl
from services.rag_service import rag_service

client = TestClient(app)


def test_nlp_intent_classification_debug():
    res = classify_intent("Why is my binary search giving the wrong answer?")
    assert res["intent"] == "debug_code"
    assert res["confidence"] > 0.5


def test_nlp_intent_classification_complexity():
    res = classify_intent("What is the time and space complexity of this code?")
    assert res["intent"] == "complexity_analysis"


def test_nlp_semantic_rag_retrieval():
    hits = rag_service.retrieve("How can I find two numbers whose sum is X?", top_k=3)
    assert len(hits) >= 1
    topics = " ".join(h["topic"] + " " + h["subtopic"] + " " + h["content"] for h in hits).lower()
    assert "hash" in topics or "two sum" in topics or "two pointers" in topics


def test_error_classification_index_error():
    res = classify_error(error_message="IndexError: list index out of range", code="for i in range(len(arr)+1): arr[i]")
    assert res["error_type"] in ("Indexing Error", "Index Out of Bounds")
    assert res["confidence"] > 0.8
    assert res["original_error"] == "IndexError: list index out of range"
    assert "array position" in res["beginner_breakdown"]["problem"].lower()


def test_error_classification_infinite_loop():
    res = classify_error(error_message="Time Limit Exceeded", code="while left < right:\n    left = mid")
    assert res["error_type"] in ("Infinite Loop", "Infinite Loop / Timeout")


def test_progressive_hints_levels_1_to_5():
    h1 = generate_progressive_hint("binary_search", "Binary Search", hint_level=1)
    h2 = generate_progressive_hint("binary_search", "Binary Search", hint_level=2)
    h3 = generate_progressive_hint("binary_search", "Binary Search", hint_level=3)
    h4 = generate_progressive_hint("binary_search", "Binary Search", hint_level=4)
    # Level 5 without explicit reveal_solution must cap at Level 4
    h5_blocked = generate_progressive_hint("binary_search", "Binary Search", hint_level=5, reveal_solution=False)
    h5_allowed = generate_progressive_hint("binary_search", "Binary Search", hint_level=5, reveal_solution=True)

    assert h1["hint_level"] == 1
    assert h2["hint_level"] == 2
    assert h3["hint_level"] == 3
    assert h4["hint_level"] == 4
    assert h5_blocked["hint_level"] == 4
    assert h5_allowed["hint_level"] == 5


def test_natural_language_code_search():
    code = "def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\n"
    matches = search_code_nl("Where is recursion happening?", code, "python")
    assert len(matches) >= 1
    assert any(m["line"] == 4 for m in matches)


def test_natural_language_complexity_explanation():
    code = "for i in range(n):\n    for j in range(n):\n        pass\n"
    res = explain_complexity_nl(code, "python")
    assert res["time_complexity"] == "O(n²)"
    assert "quadratic" in res["explanation"].lower()


def test_nlp_api_endpoints():
    r1 = client.post("/api/nlp/intent", json={"query": "Give me a hint"})
    assert r1.status_code == 200
    assert r1.json()["intent"] == "give_hint"

    r2 = client.post("/api/rag/search", json={"query": "sliding window substring", "top_k": 2})
    assert r2.status_code == 200
    assert len(r2.json()["results"]) == 2

    r3 = client.post("/api/mentor/hint", json={"algorithm": "binary_search", "hint_level": 2})
    assert r3.status_code == 200
    assert r3.json()["hint_level"] == 2

    r4 = client.post("/api/mentor/feedback", json={"question": "Why is my code slow?", "code": "for i in range(n):\n    for j in range(n):\n        pass", "verdict": "Time Limit Exceeded"})
    assert r4.status_code == 200
    assert "strengths" in r4.json()
    assert "next_step" in r4.json()

    r5 = client.get("/api/learning/profile")
    assert r5.status_code == 200
    assert "mastery" in r5.json()
