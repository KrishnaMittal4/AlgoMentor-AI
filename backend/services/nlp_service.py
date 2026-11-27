"""
Core NLP Service:
  1. Intent Classification (14 coding/mentorship intents via semantic similarity + rules)
  2. Natural-Language Code Search (AST + structural + semantic line matching)
  3. Natural-Language Complexity Explanation (grounded in actual submitted code)
  4. Bounded Conversational Context (session-scoped follow-up memory)
"""
from __future__ import annotations

import ast
import re
from collections import deque
from typing import Any, Deque, Dict, List, Optional

from services.embedding_service import embedding_service


# ---------------------------------------------------------------------------
# 1. Intent Classification (14 Intents)
# ---------------------------------------------------------------------------

INTENT_PROTOTYPES: List[Dict[str, str]] = [
    {"intent": "debug_code", "text": "Why is my code failing giving wrong answer bug fix error not working"},
    {"intent": "explain_error", "text": "What does IndexError TypeError compile error mean why did it crash"},
    {"intent": "explain_code", "text": "Explain what this code does line by line walk through my function"},
    {"intent": "optimize_code", "text": "How can I make this faster optimize time or space complexity reduce O(n^2)"},
    {"intent": "complexity_analysis", "text": "What is the time and space complexity Big O of this code"},
    {"intent": "give_hint", "text": "Give me a hint without spoiling the answer help me get unstuck"},
    {"intent": "solve_problem", "text": "Show me how to solve this problem write the full solution"},
    {"intent": "explain_algorithm", "text": "Explain how binary search sliding window two pointers BFS DFS works"},
    {"intent": "compare_algorithms", "text": "Compare bubble sort vs merge sort BFS vs DFS trade-offs"},
    {"intent": "generate_practice", "text": "Recommend a practice problem or next exercise to train"},
    {"intent": "edge_case_analysis", "text": "What edge cases could break my code empty array duplicates"},
    {"intent": "pattern_identification", "text": "Which coding pattern fits this problem sliding window or two pointers"},
    {"intent": "dry_run", "text": "Trace or dry run this code step by step on input"},
    {"intent": "general_programming_question", "text": "General programming question syntax data structure concept"},
]

INTENT_KEYWORD_BOOST: Dict[str, List[str]] = {
    "debug_code": ["wrong answer", "bug", "failing", "doesn't work", "not working", "why is my"],
    "explain_error": ["indexerror", "syntaxerror", "typeerror", "keyerror", "compile error", "crash", "exception"],
    "optimize_code": ["optimize", "faster", "improve", "reduce complexity", "tle", "time limit"],
    "complexity_analysis": ["time complexity", "space complexity", "big o", "o(n", "complexity"],
    "give_hint": ["hint", "clue", "nudge", "stuck"],
    "solve_problem": ["full solution", "solve this", "give me the code", "write code"],
    "explain_algorithm": ["how does", "explain", "what is", "why do we use"],
    "compare_algorithms": ["compare", "vs", "versus", "difference between", "tradeoff"],
    "generate_practice": ["practice", "recommend problem", "next question", "exercise"],
    "edge_case_analysis": ["edge case", "corner case", "empty array", "duplicates", "boundary"],
    "pattern_identification": ["which pattern", "what pattern", "pattern", "approach"],
    "dry_run": ["dry run", "trace", "step by step", "walkthrough"],
    "explain_code": ["this code", "my code", "line by line"],
}


def classify_intent(query: str) -> Dict[str, Any]:
    """Classify a student's natural-language query into one of 14 intents."""
    q = (query or "").strip()
    if not q:
        return {"intent": "general_programming_question", "confidence": 0.5, "alternatives": []}

    ranked = embedding_service.semantic_search(
        query=q,
        items=INTENT_PROTOTYPES,
        text_fn=lambda item: item["text"],
        top_k=5,
    )

    q_lower = q.lower()
    boosted: List[Dict[str, Any]] = []
    for item, sim in ranked:
        intent = item["intent"]
        bonus = 0.0
        for kw in INTENT_KEYWORD_BOOST.get(intent, []):
            if kw in q_lower:
                bonus += 0.14
        score = min(0.98, max(0.25, round(sim * 0.85 + bonus + 0.15, 3)))
        boosted.append({"intent": intent, "confidence": score})

    boosted.sort(key=lambda x: x["confidence"], reverse=True)
    top = boosted[0] if boosted else {"intent": "general_programming_question", "confidence": 0.5}
    return {
        "intent": top["intent"],
        "confidence": top["confidence"],
        "alternatives": boosted[1:3],
    }


# ---------------------------------------------------------------------------
# 2. Natural-Language Code Search
# ---------------------------------------------------------------------------

def search_code_nl(query: str, code: str, language: str = "python") -> List[Dict[str, Any]]:
    """
    Locate relevant lines/blocks in `code` matching a natural-language question
    such as "Where is recursion happening?" or "Which part causes O(n^2)?".
    """
    lines = code.splitlines()
    if not lines or not query.strip():
        return []

    q_lower = query.lower()
    matches: List[Dict[str, Any]] = []

    # Structural heuristics (exact AST/pattern detection)
    if "recurs" in q_lower:
        fn_names = re.findall(r"(?:def|void|int|bool|long)\s+([A-Za-z_]\w*)\s*\(", code)
        for idx, line in enumerate(lines, start=1):
            for fn in fn_names:
                if re.search(rf"\b{re.escape(fn)}\s*\(", line) and not re.match(rf"^\s*(?:def|void|int|bool|long)\s+{re.escape(fn)}\b", line):
                    matches.append({"line": idx, "code": line.strip(), "reason": f"Recursive call to `{fn}`", "score": 0.96})

    if "o(n^2)" in q_lower or "o(n²)" in q_lower or "nested" in q_lower or "slow" in q_lower:
        loop_depth = 0
        for idx, line in enumerate(lines, start=1):
            stripped = line.strip()
            if re.match(r"^(for|while)\b", stripped):
                indent = len(line) - len(line.lstrip())
                if indent > 0 and loop_depth > 0:
                    matches.append({"line": idx, "code": stripped, "reason": "Nested loop driving O(n²) quadratic work", "score": 0.94})
                loop_depth += 1

    if "index" in q_lower or "bound" in q_lower or "out of range" in q_lower:
        for idx, line in enumerate(lines, start=1):
            if re.search(r"\[\s*[A-Za-z_]\w*\s*[\+\-]\s*1\s*\]|<=\s*(?:len|arr\.size)", line):
                matches.append({"line": idx, "code": line.strip(), "reason": "Boundary / adjacent index access", "score": 0.91})

    if "never terminate" in q_lower or "infinite" in q_lower or "loop" in q_lower:
        for idx, line in enumerate(lines, start=1):
            if re.match(r"^\s*while\b", line) or "left = mid" in line or "right = mid" in line:
                matches.append({"line": idx, "code": line.strip(), "reason": "Loop condition or pointer update affecting termination", "score": 0.90})

    # Semantic fallback over individual non-empty lines
    if not matches:
        line_items = [{"line": idx, "code": l.strip()} for idx, l in enumerate(lines, start=1) if l.strip()]
        sem = embedding_service.semantic_search(
            query=query,
            items=line_items,
            text_fn=lambda it: f"line {it['line']}: {it['code']}",
            top_k=3,
        )
        for it, score in sem:
            matches.append({"line": it["line"], "code": it["code"], "reason": "Semantically closest code line", "score": max(0.35, score)})

    # Deduplicate by line number preserving highest score
    best_by_line: Dict[int, Dict[str, Any]] = {}
    for m in matches:
        ln = m["line"]
        if ln not in best_by_line or m["score"] > best_by_line[ln]["score"]:
            best_by_line[ln] = m
    return sorted(best_by_line.values(), key=lambda x: x["score"], reverse=True)[:5]


# ---------------------------------------------------------------------------
# 3. Natural-Language Complexity Explanation
# ---------------------------------------------------------------------------

def explain_complexity_nl(code: str, language: str = "python") -> Dict[str, str]:
    """Analyze submitted code structure and produce a grounded WHY explanation."""
    c = code or ""
    lines = c.splitlines()

    # Count loop nesting
    max_loop_indent = -1
    loop_count = 0
    halving = bool(re.search(r"//\s*2|/\s*2|>>\s*1|left\s*\+\s*\(right\s*-\s*left\)\s*/\s*2", c))
    has_hash = bool(re.search(r"\bset\(|dict\(|\{\}|unordered_map|unordered_set|stack\s*=|deque", c))
    has_sort = bool(re.search(r"\.sort\(|sorted\(|std::sort", c))

    # Python AST depth check when possible
    nested_loops = False
    if language == "python":
        try:
            tree = ast.parse(c)
            for node in ast.walk(tree):
                if isinstance(node, (ast.For, ast.While)):
                    loop_count += 1
                    for child in ast.walk(node):
                        if child is not node and isinstance(child, (ast.For, ast.While)):
                            nested_loops = True
        except SyntaxError:
            pass

    if not nested_loops and loop_count == 0:
        indents = [len(l) - len(l.lstrip()) for l in lines if re.match(r"^\s*(for|while)\b", l)]
        loop_count = len(indents)
        if len(indents) >= 2 and max(indents) > min(indents):
            nested_loops = True

    if halving and not nested_loops:
        time_o = "O(log n)"
        time_why = "The search space is halved on each iteration (`mid` / division by 2), giving logarithmic steps."
    elif nested_loops:
        time_o = "O(n²)"
        time_why = "A loop runs inside another loop over the input, producing quadratic comparisons as n grows."
    elif has_sort:
        time_o = "O(n log n)"
        time_why = "Sorting dominates the runtime at O(n log n), followed by linear passes."
    elif loop_count >= 1:
        time_o = "O(n)"
        time_why = "A single-level loop processes each element a constant number of times, producing linear time."
    else:
        time_o = "O(1)"
        time_why = "Only constant-time operations execute with no input-dependent loops."

    if has_hash:
        space_o = "O(n)"
        space_why = "An auxiliary hash map, set, or stack may store up to n elements in the worst case."
    else:
        space_o = "O(1)"
        space_why = "Only a fixed number of scalar variables/pointers are used in-place."

    return {
        "time_complexity": time_o,
        "space_complexity": space_o,
        "explanation": f"Time {time_o}: {time_why} Space {space_o}: {space_why}",
    }


# ---------------------------------------------------------------------------
# 4. Bounded Conversational Context
# ---------------------------------------------------------------------------

class ConversationMemory:
    """Keeps up to `max_turns` recent turns per session so follow-ups stay bounded."""

    def __init__(self, max_turns: int = 6) -> None:
        self.max_turns = max_turns
        self._sessions: Dict[str, Deque[Dict[str, str]]] = {}

    def add_turn(self, session_id: str, role: str, content: str, topic: Optional[str] = None) -> None:
        sid = session_id or "default"
        if sid not in self._sessions:
            self._sessions[sid] = deque(maxlen=self.max_turns)
        self._sessions[sid].append({"role": role, "content": content[:400], "topic": topic or ""})

    def get_context(self, session_id: str) -> List[Dict[str, str]]:
        return list(self._sessions.get(session_id or "default", []))

    def active_topic(self, session_id: str) -> Optional[str]:
        turns = self._sessions.get(session_id or "default")
        if not turns:
            return None
        for t in reversed(turns):
            if t.get("topic"):
                return t["topic"]
        return None


conversation_memory = ConversationMemory(max_turns=6)
