"""
RAG Knowledge System for DSA Mentorship.
Provides chunked, metadata-tagged DSA knowledge across 23+ core topics,
vector similarity search via `embedding_service` (plus optional Supabase pgvector),
and grounded LLM explanation with deterministic offline fallback.
"""
from __future__ import annotations

import logging
import os
from typing import Any, Dict, List, Optional

import httpx

from core.config import settings
from services.embedding_service import embedding_service
from services.nlp_service import conversation_memory

logger = logging.getLogger("algomentor.rag")
HTTPX_TIMEOUT = httpx.Timeout(connect=2.0, read=7.0, write=4.0, pool=2.0)


DSA_KNOWLEDGE_CHUNKS: List[Dict[str, Any]] = [
    {"id": "arrays-1", "topic": "Arrays", "subtopic": "Contiguous Memory & Indexing", "difficulty": "easy", "pattern": "Arrays", "language": "all", "source": "algomentor-curated",
     "content": "Arrays store elements in contiguous memory with O(1) random access by index (0 to n-1). Always guard index bounds with i < len(arr) and check adjacent accesses like arr[i+1] when i < n - 1."},
    {"id": "strings-1", "topic": "Strings", "subtopic": "Character Frequency & Substrings", "difficulty": "easy", "pattern": "Sliding Window", "language": "all", "source": "algomentor-curated",
     "content": "String problems involving substrings without repeating characters or anagrams typically use a frequency map/array of size 26/128 combined with a Sliding Window."},
    {"id": "linked-list-1", "topic": "Linked Lists", "subtopic": "In-Place Reversal & Cycle Detection", "difficulty": "medium", "pattern": "Two Pointers", "language": "all", "source": "algomentor-curated",
     "content": "Linked List traversal uses prev/curr/next pointers for O(1) space reversal, or fast/slow pointers (Floyd's cycle detection) where fast advances 2 steps and slow 1 step. Always check fast and fast.next."},
    {"id": "stack-1", "topic": "Stack", "subtopic": "Monotonic Stack & LIFO", "difficulty": "medium", "pattern": "Monotonic Stack", "language": "all", "source": "algomentor-curated",
     "content": "A Stack processes elements LIFO in O(1) push/pop. Monotonic stacks solve Next Greater Element, Daily Temperatures, and Stock Span in O(n) by popping elements that violate the monotonic order."},
    {"id": "queue-1", "topic": "Queue", "subtopic": "FIFO & Level-Order BFS", "difficulty": "easy", "pattern": "BFS", "language": "all", "source": "algomentor-curated",
     "content": "A Queue (FIFO) powers Breadth-First Search (BFS), processing nodes level-by-level to guarantee shortest path in unweighted graphs and trees."},
    {"id": "hashing-1", "topic": "Hashing", "subtopic": "Two Sum & Frequency Lookup", "difficulty": "easy", "pattern": "Hashing", "language": "all", "source": "algomentor-curated",
     "content": "Hash Maps and Hash Sets provide O(1) average lookup for complements (like Two Sum: check target - x in seen), duplicates, grouping anagrams, and frequency counting."},
    {"id": "trees-1", "topic": "Trees", "subtopic": "DFS Traversals & Subtree Aggregation", "difficulty": "medium", "pattern": "DFS", "language": "all", "source": "algomentor-curated",
     "content": "Binary Tree problems decompose naturally into Preorder, Inorder, Postorder DFS (recursion/stack) or Level-order BFS (queue). Postorder aggregates child results bottom-up."},
    {"id": "bst-1", "topic": "BST", "subtopic": "Sorted Invariant", "difficulty": "medium", "pattern": "Binary Search", "language": "all", "source": "algomentor-curated",
     "content": "In a Binary Search Tree (BST), all left subtree values are strictly less than the node and right subtree values are greater. An inorder traversal yields sorted order."},
    {"id": "graphs-1", "topic": "Graphs", "subtopic": "Connected Components & Shortest Path", "difficulty": "medium", "pattern": "BFS / DFS", "language": "all", "source": "algomentor-curated",
     "content": "Graph traversal tracks a visited set to avoid cycles. Use DFS/BFS for connected components and islands, Topological Sort for DAG dependencies, and Dijkstra for non-negative weighted shortest paths."},
    {"id": "heap-1", "topic": "Heap", "subtopic": "Top-K & Priority Queue", "difficulty": "medium", "pattern": "Heap / Priority Queue", "language": "all", "source": "algomentor-curated",
     "content": "A Min/Max Heap maintains the extreme element in O(1) peek and O(log n) push/pop, ideal for Kth Largest, Top-K Frequent Elements, and Dijkstra's priority queue."},
    {"id": "recursion-1", "topic": "Recursion", "subtopic": "Base Case & Call Stack", "difficulty": "easy", "pattern": "Divide and Conquer", "language": "all", "source": "algomentor-curated",
     "content": "Every recursive function needs a reachable base case and a recursive step that strictly shrinks the problem size, otherwise the call stack overflows."},
    {"id": "backtracking-1", "topic": "Backtracking", "subtopic": "Choose-Explore-Unchoose", "difficulty": "hard", "pattern": "Backtracking", "language": "all", "source": "algomentor-curated",
     "content": "Backtracking explores decision trees (subsets, permutations, N-Queens) by making a choice, recursing, and undoing the choice before trying the next branch."},
    {"id": "dp-1", "topic": "Dynamic Programming", "subtopic": "Overlapping Subproblems & Tabulation", "difficulty": "medium", "pattern": "Dynamic Programming", "language": "all", "source": "algomentor-curated",
     "content": "Dynamic Programming applies when a problem has overlapping subproblems and optimal substructure (Climbing Stairs, House Robber, Coin Change). Define state dp[i], transition, and base cases."},
    {"id": "greedy-1", "topic": "Greedy", "subtopic": "Local Optimal Choice", "difficulty": "medium", "pattern": "Greedy", "language": "all", "source": "algomentor-curated",
     "content": "Greedy algorithms make the locally optimal choice at each step (interval scheduling, jump game) without revisiting previous decisions."},
    {"id": "binary-search-1", "topic": "Binary Search", "subtopic": "Midpoint & Boundary Updates", "difficulty": "medium", "pattern": "Binary Search", "language": "all", "source": "algomentor-curated",
     "content": "Binary Search requires a sorted or monotonic search space. Use mid = left + (right - left) // 2 and strictly advance left = mid + 1 or right = mid - 1 in standard 3-way search to avoid infinite loops when right == left + 1."},
    {"id": "sliding-window-1", "topic": "Sliding Window", "subtopic": "Expand & Shrink Invariant", "difficulty": "medium", "pattern": "Sliding Window", "language": "all", "source": "algomentor-curated",
     "content": "Sliding Window maintains a contiguous [left, right] range in O(n). Expand right to include elements and shrink left while the window constraint is violated."},
    {"id": "two-pointers-1", "topic": "Two Pointers", "subtopic": "Converging & Slow/Fast Pointers", "difficulty": "easy", "pattern": "Two Pointers", "language": "all", "source": "algomentor-curated",
     "content": "Two Pointers avoids O(n^2) nested loops by moving left/right inward on sorted arrays (Two Sum II) or slow/fast pointers for in-place compaction (Move Zeroes)."},
    {"id": "prefix-sum-1", "topic": "Prefix Sum", "subtopic": "Range Sum Queries", "difficulty": "easy", "pattern": "Prefix Sum", "language": "all", "source": "algomentor-curated",
     "content": "Precomputing prefix[i] = prefix[i-1] + arr[i] answers any subarray sum [L, R] in O(1) via prefix[R] - prefix[L-1]. Combine with a Hash Map for Subarray Sum Equals K."},
    {"id": "sorting-1", "topic": "Sorting", "subtopic": "Comparison Sorts & Trade-offs", "difficulty": "easy", "pattern": "Sorting", "language": "all", "source": "algomentor-curated",
     "content": "Bubble/Selection/Insertion Sort take O(n^2) worst-case comparisons in O(1) space. Merge Sort guarantees O(n log n) with O(n) space; Quick Sort averages O(n log n) in-place."},
    {"id": "searching-1", "topic": "Searching", "subtopic": "Linear vs Binary Search", "difficulty": "easy", "pattern": "Binary Search", "language": "all", "source": "algomentor-curated",
     "content": "Linear Search scans unsorted arrays in O(n). Binary Search requires sorted/monotonic data and halves the search space each step for O(log n) worst-case time."},
    {"id": "complexity-1", "topic": "Complexity Analysis", "subtopic": "Time & Space Big-O", "difficulty": "easy", "pattern": "Complexity", "language": "all", "source": "algomentor-curated",
     "content": "Time complexity counts dominant operations as input size n grows: single loop -> O(n), nested loops -> O(n^2), halving -> O(log n), sort -> O(n log n). Space complexity counts auxiliary memory beyond the input."},
    {"id": "patterns-1", "topic": "Common Coding Patterns", "subtopic": "Clue-to-Pattern Mapping", "difficulty": "medium", "pattern": "Pattern Recognition", "language": "all", "source": "algomentor-curated",
     "content": "Clues: contiguous subarray -> Sliding Window; sorted pairs -> Two Pointers; monotonic/sorted search -> Binary Search; next greater/smaller -> Monotonic Stack; complement/frequency -> Hash Map; overlapping subproblems -> DP."},
]


class RAGService:
    """Retrieves relevant DSA chunks via semantic similarity and builds grounded explanations."""

    def retrieve(self, query: str, top_k: int = 3, topic_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        pool = DSA_KNOWLEDGE_CHUNKS
        if topic_filter:
            filtered = [c for c in pool if topic_filter.lower() in c["topic"].lower() or topic_filter.lower() in c["pattern"].lower()]
            if filtered:
                pool = filtered

        ranked = embedding_service.semantic_search(
            query=query,
            items=pool,
            text_fn=lambda c: f"{c['topic']} {c['subtopic']} {c['pattern']}: {c['content']}",
            top_k=top_k,
        )
        return [{**chunk, "similarity": score} for chunk, score in ranked]

    async def explain_with_rag(
        self,
        query: str,
        session_id: str = "default",
        algorithm: Optional[str] = None,
        code: Optional[str] = None,
        mode: str = "socratic",
    ) -> Dict[str, Any]:
        # Resolve follow-up context if query is short/referential
        active_topic = conversation_memory.active_topic(session_id)
        effective_query = query
        if active_topic and len(query.split()) <= 10 and active_topic.lower() not in query.lower():
            effective_query = f"{active_topic}: {query}"

        retrieved = self.retrieve(effective_query, top_k=3)
        context_block = "\n".join(
            f"- [{c['topic']} / {c['pattern']}]: {c['content']}" for c in retrieved
        )
        history = conversation_memory.get_context(session_id)
        history_block = "\n".join(f"{h['role']}: {h['content']}" for h in history[-4:])

        prompt = (
            "You are AlgoMentor, an expert DSA Socratic coding mentor.\n"
            f"Mode: {mode}. Algorithm context: {algorithm or active_topic or 'general'}.\n"
            f"Retrieved DSA Knowledge:\n{context_block}\n\n"
            + (f"Recent Conversation:\n{history_block}\n\n" if history_block else "")
            + (f"Submitted Code:\n{code[:800]}\n\n" if code else "")
            + f"Student Question: {query}\n"
            "Answer concisely (2-3 short paragraphs) grounded in the retrieved knowledge. Do not spoil full solutions unless asked."
        )

        answer: Optional[str] = None
        provider = "rag-deterministic"

        # Primary: Gemini
        gemini_key = (settings.GEMINI_API_KEY or "").strip()
        if gemini_key:
            try:
                model = settings.GEMINI_MODEL or "gemini-1.5-flash"
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
                async with httpx.AsyncClient(timeout=HTTPX_TIMEOUT) as client:
                    res = await client.post(
                        f"{url}?key={gemini_key}",
                        json={"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.35, "maxOutputTokens": 450}},
                    )
                    if res.status_code == 200:
                        parts = res.json()["candidates"][0]["content"]["parts"]
                        answer = parts[0].get("text", "").strip()
                        provider = "gemini-rag"
            except Exception as exc:
                logger.warning("Gemini RAG fallback: %s", exc)

        # Fallback: Groq
        if not answer and (settings.GROQ_API_KEY or "").strip():
            try:
                groq_key = settings.GROQ_API_KEY.strip()
                async with httpx.AsyncClient(timeout=HTTPX_TIMEOUT) as client:
                    res = await client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        json={
                            "model": settings.GROQ_MODEL or "llama-3.1-8b-instant",
                            "messages": [{"role": "user", "content": prompt}],
                            "temperature": 0.35,
                            "max_tokens": 400,
                        },
                        headers={"Authorization": f"Bearer {groq_key}"},
                    )
                    if res.status_code == 200:
                        answer = res.json()["choices"][0]["message"]["content"].strip()
                        provider = "groq-rag"
            except Exception as exc:
                logger.warning("Groq RAG fallback: %s", exc)

        # Deterministic RAG fallback
        if not answer:
            top = retrieved[0] if retrieved else None
            answer = (
                f"**{top['topic']} ({top['pattern']})**: {top['content']} "
                "Focus on maintaining the loop/pointer invariant on each step and verify boundary conditions."
                if top
                else "Break the problem down by identifying the data structure invariant and tracing a small 3-element example."
            )

        topic_tag = algorithm or (retrieved[0]["topic"] if retrieved else active_topic)
        conversation_memory.add_turn(session_id, "user", query, topic=topic_tag)
        conversation_memory.add_turn(session_id, "assistant", answer, topic=topic_tag)

        return {
            "answer": answer,
            "provider_used": provider,
            "retrieved_knowledge": retrieved,
            "active_topic": topic_tag,
        }


rag_service = RAGService()
