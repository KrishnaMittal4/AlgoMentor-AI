import asyncio
import json
import logging
from abc import ABC, abstractmethod
from typing import Optional, Dict, Any, List
import httpx

from core.config import settings
from services.python_tracer import trace_python_code, TraceExecutionError
from services.cpp_tracer import trace_cpp_code
from services.pattern_ml import pattern_ml_classifier
from schemas.ai import (
    AIExplanationRequest,
    AIExplanationResponse,
    PatternRecognitionRequest,
    PatternRecognitionResponse,
    OptimizationComparisonRequest,
    OptimizationComparisonResponse,
    CodeVisualizationRequest,
    CodeVisualizationResponse,
    ExecutionStep
)

logger = logging.getLogger("algomentor.ai")

HTTPX_TIMEOUT = httpx.Timeout(connect=1.5, read=4.0, write=4.0, pool=1.5)


class BaseAIProvider(ABC):
    @abstractmethod
    async def generate_explanation(self, req: AIExplanationRequest) -> Optional[str]:
        pass

    @abstractmethod
    async def analyze_pattern(self, req: PatternRecognitionRequest) -> Optional[Dict[str, Any]]:
        pass

    @abstractmethod
    async def compare_optimization(self, req: OptimizationComparisonRequest) -> Optional[Dict[str, Any]]:
        pass

    @abstractmethod
    async def visualize_code(self, req: CodeVisualizationRequest) -> Optional[Dict[str, Any]]:
        pass


class GeminiProvider(BaseAIProvider):
    def __init__(self, api_key: Optional[str]):
        self.api_key = api_key.strip() if api_key and api_key.strip() else None
        model = settings.GEMINI_MODEL or "gemini-1.5-flash"
        self.base_url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    async def generate_explanation(self, req: AIExplanationRequest) -> Optional[str]:
        if not self.api_key:
            return None
        
        system_instruction = (
            "You are AlgoMentor, an expert Data Structures & Algorithms Socratic tutor. "
            "Never give away the final answer outright unless the student explicitly asks for intuition or direct explanation. "
            "Focus on the CURRENT step and CURRENT variables. "
            f"Tone/Mode: {req.mode}. Student level: {req.student_level}. "
            "If mode is 'hinglish', explain using casual English mixed with Hindi terminology where intuitive. "
            "Keep responses concise (3-4 paragraphs max) with clear visual reasoning."
        )

        user_content = (
            f"Algorithm: {req.algorithm_id} (Topic: {req.topic_id})\n"
            f"Step: {req.step_number}/{req.total_steps}, Code line: {req.current_line}\n"
            f"Variables: {json.dumps(req.variables)}\n"
            f"Data state: {json.dumps(req.data_state)}\n"
            f"Student Question: {req.user_question or 'Explain what happens at this exact step and why.'}\n"
        )

        payload = {
            "contents": [
                {
                    "parts": [
                        {"text": f"{system_instruction}\n\n{user_content}"}
                    ]
                }
            ],
            "generationConfig": {
                "temperature": 0.4,
                "maxOutputTokens": 600
            }
        }

        try:
            async with httpx.AsyncClient(timeout=HTTPX_TIMEOUT) as client:
                res = await client.post(
                    f"{self.base_url}?key={self.api_key}",
                    json=payload,
                    headers={"Content-Type": "application/json"}
                )
                if res.status_code == 200:
                    data = res.json()
                    candidates = data.get("candidates", [])
                    if candidates and "content" in candidates[0]:
                        parts = candidates[0]["content"].get("parts", [])
                        if parts:
                            return parts[0].get("text", "")
                logger.warning(f"Gemini API returned status {res.status_code}")
                return None
        except Exception as e:
            logger.warning(f"Gemini request exception: {e}")
            return None

    async def analyze_pattern(self, req: PatternRecognitionRequest) -> Optional[Dict[str, Any]]:
        if not self.api_key:
            return None
        prompt = (
            f"Problem: {req.problem_title}\nDescription: {req.problem_description}\n"
            f"User selected signals: {', '.join(req.selected_signals)}\n"
            "Return valid JSON strictly with keys: recommended_pattern (string), confidence (float between 0 and 1), "
            "reasoning_steps (list of strings), time_complexity_target (string), space_complexity_target (string)."
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}
        }
        try:
            async with httpx.AsyncClient(timeout=HTTPX_TIMEOUT) as client:
                res = await client.post(
                    f"{self.base_url}?key={self.api_key}",
                    json=payload,
                    headers={"Content-Type": "application/json"}
                )
                if res.status_code == 200:
                    data = res.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    return json.loads(text)
                return None
        except Exception as e:
            logger.warning(f"Gemini pattern analysis error: {e}")
            return None

    async def compare_optimization(self, req: OptimizationComparisonRequest) -> Optional[Dict[str, Any]]:
        if not self.api_key:
            return None
        prompt = (
            f"Problem: {req.problem_name}\nBrute Force: {req.brute_force_approach}\nOptimized: {req.optimized_approach}\nInput size N: {req.input_size_n}\n"
            "Explain the trade-off. Return valid JSON strictly with keys: tradeoff_summary, time_comparison, space_comparison, key_insight."
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}
        }
        try:
            async with httpx.AsyncClient(timeout=HTTPX_TIMEOUT) as client:
                res = await client.post(
                    f"{self.base_url}?key={self.api_key}",
                    json=payload,
                    headers={"Content-Type": "application/json"}
                )
                if res.status_code == 200:
                    data = res.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    return json.loads(text)
                return None
        except Exception as e:
            logger.warning(f"Gemini optimization error: {e}")
            return None

    async def visualize_code(self, req: CodeVisualizationRequest) -> Optional[Dict[str, Any]]:
        if not self.api_key:
            return None
        prompt = (
            f"Language: {req.language}\n"
            f"User Code:\n{req.code}\n\n"
            f"Input Data: {req.input_data or 'Sample list of 5-8 integers'}\n"
            f"Target: {req.target if req.target is not None else 'None'}\n\n"
            "Simulate this code step-by-step as an educational visual execution trace. "
            "Return valid JSON strictly with keys:\n"
            "- algorithm_name: string title\n"
            "- complexity: {'time': '...', 'space': '...'}\n"
            "- code_lines: list of individual code line strings\n"
            "- explanation_summary: 1-2 sentence overview\n"
            "- steps: list of step objects (max 14 steps), each with: step (int), line (1-based int), type (string: compare|swap|eliminate|found|window|execute|done), array (list of ints), active (list of 0-based indices), sorted (optional list of indices), dimmed (optional list of indices), vars (dict of variable states), message (concise string), narration (dict with 'english' and 'hinglish')."
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}
        }
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(connect=3.0, read=20.0, write=5.0, pool=3.0)) as client:
                res = await client.post(
                    f"{self.base_url}?key={self.api_key}",
                    json=payload,
                    headers={"Content-Type": "application/json"}
                )
                if res.status_code == 200:
                    data = res.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    return json.loads(text)
                return None
        except Exception as e:
            logger.warning(f"Gemini code visualization error: {e}")
            return None


class GroqProvider(BaseAIProvider):
    def __init__(self, api_key: Optional[str]):
        self.api_key = api_key.strip() if api_key and api_key.strip() else None
        self.base_url = "https://api.groq.com/openai/v1/chat/completions"
        self.model = settings.GROQ_MODEL or "llama-3.1-8b-instant"

    async def generate_explanation(self, req: AIExplanationRequest) -> Optional[str]:
        if not self.api_key:
            return None
        system_instruction = (
            "You are AlgoMentor, an expert DSA Socratic tutor. "
            f"Mode: {req.mode}. Level: {req.student_level}. Guide the student through the current step."
        )
        user_content = (
            f"Algorithm: {req.algorithm_id}. Step: {req.step_number}/{req.total_steps}. "
            f"Variables: {json.dumps(req.variables)}. Data: {json.dumps(req.data_state)}. "
            f"Question: {req.user_question or 'Explain this step.'}"
        )
        try:
            async with httpx.AsyncClient(timeout=HTTPX_TIMEOUT) as client:
                res = await client.post(
                    self.base_url,
                    json={
                        "model": self.model,
                        "messages": [
                            {"role": "system", "content": system_instruction},
                            {"role": "user", "content": user_content}
                        ],
                        "temperature": 0.3,
                        "max_tokens": 500
                    },
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json"
                    }
                )
                if res.status_code == 200:
                    data = res.json()
                    return data["choices"][0]["message"]["content"]
                return None
        except Exception as e:
            logger.warning(f"Groq request error: {e}")
            return None

    async def analyze_pattern(self, req: PatternRecognitionRequest) -> Optional[Dict[str, Any]]:
        if not self.api_key:
            return None
        try:
            async with httpx.AsyncClient(timeout=HTTPX_TIMEOUT) as client:
                res = await client.post(
                    self.base_url,
                    json={
                        "model": self.model,
                        "messages": [
                            {"role": "system", "content": "You are a DSA Pattern Recognizer. Output JSON strictly with keys: recommended_pattern, confidence, reasoning_steps, time_complexity_target, space_complexity_target."},
                            {"role": "user", "content": f"Problem: {req.problem_title}. Description: {req.problem_description}."}
                        ],
                        "response_format": {"type": "json_object"}
                    },
                    headers={"Authorization": f"Bearer {self.api_key}"}
                )
                if res.status_code == 200:
                    data = res.json()
                    return json.loads(data["choices"][0]["message"]["content"])
                return None
        except Exception as e:
            logger.warning(f"Groq pattern error: {e}")
            return None

    async def compare_optimization(self, req: OptimizationComparisonRequest) -> Optional[Dict[str, Any]]:
        if not self.api_key:
            return None
        try:
            async with httpx.AsyncClient(timeout=HTTPX_TIMEOUT) as client:
                res = await client.post(
                    self.base_url,
                    json={
                        "model": self.model,
                        "messages": [
                            {"role": "system", "content": "You are a DSA optimization analyzer. Output JSON strictly with keys: tradeoff_summary, time_comparison, space_comparison, key_insight."},
                            {"role": "user", "content": f"Problem: {req.problem_name}. Brute: {req.brute_force_approach}. Optimized: {req.optimized_approach}."}
                        ],
                        "response_format": {"type": "json_object"}
                    },
                    headers={"Authorization": f"Bearer {self.api_key}"}
                )
                if res.status_code == 200:
                    data = res.json()
                    return json.loads(data["choices"][0]["message"]["content"])
                return None
        except Exception as e:
            logger.warning(f"Groq optimization error: {e}")
            return None

    async def visualize_code(self, req: CodeVisualizationRequest) -> Optional[Dict[str, Any]]:
        if not self.api_key:
            return None
        prompt = (
            f"Language: {req.language}\n"
            f"User Code:\n{req.code}\n\n"
            f"Input Data: {req.input_data or 'Sample list of 5-8 integers'}\n"
            f"Target: {req.target if req.target is not None else 'None'}\n\n"
            "Simulate this code step-by-step as an educational visual execution trace. "
            "Output valid JSON strictly with keys:\n"
            "algorithm_name, complexity, code_lines, explanation_summary, steps (list of step objects with step, line, type, array, active, vars, message, narration)."
        )
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(connect=3.0, read=20.0, write=5.0, pool=3.0)) as client:
                res = await client.post(
                    self.base_url,
                    json={
                        "model": self.model,
                        "messages": [
                            {"role": "system", "content": "You are AlgoMentor's code visualizer. Output valid JSON trace simulation."},
                            {"role": "user", "content": prompt}
                        ],
                        "response_format": {"type": "json_object"}
                    },
                    headers={"Authorization": f"Bearer {self.api_key}"}
                )
                if res.status_code == 200:
                    data = res.json()
                    return json.loads(data["choices"][0]["message"]["content"])
                return None
        except Exception as e:
            logger.warning(f"Groq code visualization error: {e}")
            return None


class LocalDeterministicProvider(BaseAIProvider):
    async def generate_explanation(self, req: AIExplanationRequest) -> Optional[str]:
        alg = req.algorithm_id.lower()
        vars_str = ", ".join([f"{k}={v}" for k, v in req.variables.items()])
        
        if "binary" in alg or "search" in alg:
            mid = req.variables.get("mid", "unknown")
            left = req.variables.get("left", "0")
            right = req.variables.get("right", "N-1")
            target = req.variables.get("target", "target")
            
            if req.mode == "hinglish":
                return (
                    f"Notice karo step {req.step_number}: Search space abhi index [{left} se {right}] tak hai. "
                    f"Middle element mid={mid} pe check ho raha hai. Agar target {target} chota ya bada hai, "
                    "ek poora half discard ho jaayega bina check kiye! Isi wajah se time complexity O(log n) aati hai."
                )
            elif req.mode == "hint":
                return (
                    f"Hint: Compare the target ({target}) with the value at mid ({mid}). "
                    "Since the array is sorted, do you need to check elements before or after mid?"
                )
            elif req.mode == "why":
                return (
                    f"Why this operation? The algorithm eliminates half the search space because all elements to the left "
                    f"of mid are smaller and all to the right are larger. With left={left} and right={right}, "
                    "we maintain the invariant that if the target exists, it must lie within [left, right]."
                )
            else:
                return (
                    f"At step {req.step_number} of {req.algorithm_id}, the search boundaries are left={left} and right={right}. "
                    f"The midpoint is calculated at index {mid}. The current condition checks whether the target matches arr[mid]. "
                    f"State variables: {vars_str}."
                )

        if "sort" in alg:
            if "bubble" in alg:
                return (
                    f"Bubble Sort Step {req.step_number}: Comparing adjacent items at indices ({vars_str}). "
                    "If the left element is larger than the right element, they swap. "
                    "Notice how the largest unsorted element bubbles up to its final position at the end of each pass."
                )
            elif "merge" in alg:
                return (
                    f"Merge Sort Step {req.step_number}: Divide and conquer in action. "
                    "Two already-sorted subarrays are being merged into a single sorted array using two pointer comparisons."
                )
            elif "quick" in alg:
                return (
                    f"Quick Sort Step {req.step_number}: Partitioning phase with pivot. "
                    f"Variables: {vars_str}. Elements smaller than the pivot shift left; elements greater shift right."
                )

        if "dijkstra" in alg:
            curr = req.variables.get("current_node", "node")
            dist = req.variables.get("current_distance", "0")
            return (
                f"Dijkstra Step {req.step_number}: Visiting node {curr} with current shortest recorded distance {dist}. "
                "We greedily extract the minimum distance node from the priority queue and relax all outgoing adjacent edges."
            )

        if "dp" in alg or "knapsack" in alg or "lcs" in alg:
            return (
                f"Dynamic Programming Step {req.step_number}: Solving subproblem for state ({vars_str}). "
                "The result of this cell depends on previously computed subproblems stored in the DP table, avoiding exponential re-computation."
            )

        return (
            f"Step {req.step_number}/{req.total_steps} of {req.algorithm_id}. "
            f"Current state: {vars_str}. The algorithm executes the current instruction according to its defined invariant."
        )

    async def analyze_pattern(self, req: PatternRecognitionRequest) -> Optional[Dict[str, Any]]:
        text = f"{req.problem_title} {req.problem_description} {req.constraints or ''}".strip()
        try:
            return pattern_ml_classifier.predict(text, req.selected_signals)
        except Exception as e:
            logger.warning(f"Pattern ML classifier fallback triggered: {e}")
            desc = (req.problem_title + " " + req.problem_description).lower()
            if "substring" in desc or "window" in desc or "contiguous" in desc:
                return {
                    "recommended_pattern": "Sliding Window",
                    "confidence": 0.94,
                    "reasoning_steps": ["Contiguous subarray/substring constraint detected."],
                    "signals_matched": ["Contiguous subarray/substring"],
                    "time_complexity_target": "O(n)",
                    "space_complexity_target": "O(k)"
                }
            return {
                "recommended_pattern": "Hash Map / Frequency Counter",
                "confidence": 0.85,
                "reasoning_steps": ["Fast O(1) lookup of seen elements or frequencies."],
                "signals_matched": ["Fast lookup required"],
                "time_complexity_target": "O(n)",
                "space_complexity_target": "O(n)"
            }

    async def compare_optimization(self, req: OptimizationComparisonRequest) -> Optional[Dict[str, Any]]:
        n = req.input_size_n
        brute_ops = n * n
        opt_ops = n
        return {
            "tradeoff_summary": f"By caching lookups or maintaining state, operations decrease from ~{brute_ops:,} to ~{opt_ops:,} for N={n:,}.",
            "time_comparison": f"Brute Force O(N^2) ≈ {brute_ops:,} ops vs Optimized O(N) ≈ {opt_ops:,} ops",
            "space_comparison": "Brute Force O(1) auxiliary space vs Optimized O(N) hash/table memory",
            "key_insight": "Space-Time Tradeoff: We store past computations to eliminate redundant re-evaluation."
        }

    async def visualize_code(self, req: CodeVisualizationRequest) -> Optional[Dict[str, Any]]:
        import re
        raw_code = req.code.strip() if req.code else "def process(arr):\n    return sorted(arr)"
        lines = [line.rstrip() for line in raw_code.splitlines()]
        if not lines:
            lines = ["# User code executed", "def custom_algorithm(arr):", "    return arr"]

        # Parse user numbers if provided, or extract inline array literal from pasted code
        arr: List[int] = []
        if req.input_data:
            try:
                cleaned = req.input_data.replace("[", "").replace("]", "").replace("{", "").replace("}", "").replace(",", " ")
                for part in cleaned.split():
                    p = part.strip()
                    if p and (p.isdigit() or (p.startswith("-") and p[1:].isdigit())):
                        arr.append(int(p))
            except Exception:
                pass

        # Extract inline array literal (e.g. {1, 2, 2, 3} or [1, 2, 2, 3]) if input_data was empty
        if not arr:
            match = re.search(r'[\[{]\s*(-?\d+(?:\s*,\s*-?\d+)+)\s*[\]}]', raw_code)
            if match:
                arr = [int(x.strip()) for x in match.group(1).split(",") if x.strip()]

        if not arr:
            arr = [7, 3, 9, 2, 5, 8]

        code_lower = raw_code.lower()
        steps: List[Dict[str, Any]] = []

        # Helper to find first line matching any keyword (1-based)
        def find_line(keywords: List[str], default: int = 1) -> int:
            for idx_l, l in enumerate(lines, start=1):
                ll = l.lower()
                if any(kw in ll for kw in keywords):
                    return idx_l
            return min(len(lines), default)

        # Strip template angle brackets / stream operators before checking sorting comparisons
        cleaned_for_cmp = re.sub(r'#include\s*<[^>]+>', '', code_lower)
        cleaned_for_cmp = re.sub(r'\b(?:set|unordered_set|vector|map|unordered_map|list|array|pair|queue|stack)<[^>]+>', '', cleaned_for_cmp)
        cleaned_for_cmp = cleaned_for_cmp.replace('->', '').replace('<<', '').replace('>>', '')

        is_two_sum = any(kw in code_lower for kw in ["twosum", "two_sum", "unordered_map", "hashmap", "map<", "dict(", "target -", "target-", "complement", "hash_map", "prev_map"]) or ("target" in code_lower and any(m in code_lower for m in ["map", "dict", "find(", "in "]))
        is_dedup_set = any(kw in code_lower for kw in ["set<", "unordered_set", "set(", "duplicate", "unique", "s.insert", "seen.add"])
        is_sort = any(kw in cleaned_for_cmp for kw in ["swap", "bubble", "selection_sort", "insertion_sort", "quicksort", "mergesort", "sorted("]) or bool(re.search(r'\w+\[\w+\]\s*[><]', cleaned_for_cmp))
        is_reverse = "reverse" in code_lower

        if is_two_sum:
            alg_name = req.algorithm_name if req.algorithm_name and req.algorithm_name != "AI Custom Code" else "Two Sum Hash Map Lookup"
            curr_arr = list(arr)
            t = req.target if req.target is not None else (curr_arr[0] + curr_arr[-1] if len(curr_arr) >= 2 else 9)
            hash_map: Dict[int, int] = {}
            step_idx = 1
            loop_line = find_line(["for ", "while "], 2)
            check_line = find_line(["if ", "complement", "target -", "contains"], loop_line + 1)
            insert_line = find_line(["[", "put(", "insert("], check_line + 1)
            done_line = find_line(["return"], len(lines))

            steps.append({
                "step": step_idx,
                "line": loop_line,
                "type": "init",
                "array": list(curr_arr),
                "active": [],
                "vars": {"target": t, "map": "{}"},
                "visualizer": "array_hashmap",
                "hashMapState": {
                    "entries": [],
                    "lookupKey": None,
                    "foundKey": None,
                    "complement": None,
                    "target": t,
                },
                "message": f"Initialize empty Hash Map to find two elements summing to target {t}.",
                "narration": {
                    "english": f"We initialize an empty Hash Map for one-pass Two Sum lookup with target {t}.",
                    "hinglish": f"Hum empty Hash Map initialize kar rahe hain target {t} ke liye One-Pass lookup karne."
                }
            })

            found_pair = None
            for i, val in enumerate(curr_arr[:8]):
                comp = t - val
                step_idx += 1
                is_hit = comp in hash_map

                entries = [{"key": k, "value": v, "status": "found" if is_hit and k == comp else "default"} for k, v in hash_map.items()]

                # Step A: Lookup complement
                steps.append({
                    "step": step_idx,
                    "line": check_line,
                    "type": "compare",
                    "array": list(curr_arr),
                    "active": [i],
                    "vars": {"i": i, "arr[i]": val, "complement": f"{t} - {val} = {comp}", "found_in_map": is_hit},
                    "visualizer": "array_hashmap",
                    "hashMapState": {
                        "entries": entries,
                        "lookupKey": comp,
                        "foundKey": comp if is_hit else None,
                        "complement": comp,
                        "target": t,
                    },
                    "message": f"Index {i} (val={val}): Complement is {t} - {val} = {comp}. Looking up {comp} in Hash Map...",
                    "narration": {
                        "english": f"At index {i}, current value is {val}. We need complement {comp}. Checking Hash Map.",
                        "hinglish": f"Index {i} par value {val} hai. Complement {comp} ko Hash Map mein check kar rahe hain."
                    }
                })

                if is_hit:
                    prev_i = hash_map[comp]
                    found_pair = (prev_i, i)
                    step_idx += 1
                    steps.append({
                        "step": step_idx,
                        "line": done_line,
                        "type": "found",
                        "array": list(curr_arr),
                        "active": [prev_i, i],
                        "vars": {"result": f"[{prev_i}, {i}]", "sum": f"{curr_arr[prev_i]} + {curr_arr[i]} = {t}"},
                        "visualizer": "array_hashmap",
                        "hashMapState": {
                            "entries": [{"key": k, "value": v, "status": "found" if k == comp else "default"} for k, v in hash_map.items()],
                            "lookupKey": comp,
                            "foundKey": comp,
                            "complement": comp,
                            "target": t,
                        },
                        "message": f"Target found! Complement {comp} exists at index {prev_i}. Returning indices [{prev_i}, {i}].",
                        "narration": {
                            "english": f"Found pair! Elements at indices {prev_i} and {i} sum to {t}.",
                            "hinglish": f"Pair mil gaya! Indices {prev_i} aur {i} ka sum {t} hai."
                        }
                    })
                    break
                else:
                    hash_map[val] = i
                    step_idx += 1
                    new_entries = [{"key": k, "value": v, "status": "inserted" if k == val else "default"} for k, v in hash_map.items()]
                    steps.append({
                        "step": step_idx,
                        "line": insert_line,
                        "type": "insert",
                        "array": list(curr_arr),
                        "active": [i],
                        "vars": {"inserted_key": val, "stored_index": i, "map_size": len(hash_map)},
                        "visualizer": "array_hashmap",
                        "hashMapState": {
                            "entries": new_entries,
                            "lookupKey": None,
                            "foundKey": None,
                            "complement": None,
                            "target": t,
                        },
                        "message": f"Complement {comp} not in map. Store key {val} -> index {i} into Hash Map for future lookups.",
                        "narration": {
                            "english": f"Complement {comp} not yet seen. We insert key {val} with index {i} into the Hash Map.",
                            "hinglish": f"Complement {comp} abhi map mein nahi hai. Value {val} ko index {i} ke sath insert kar diya."
                        }
                    })

            if not found_pair:
                step_idx += 1
                steps.append({
                    "step": step_idx,
                    "line": done_line,
                    "type": "done",
                    "array": list(curr_arr),
                    "active": [],
                    "vars": {"status": "No valid pair found"},
                    "visualizer": "array_hashmap",
                    "hashMapState": {
                        "entries": [{"key": k, "value": v, "status": "default"} for k, v in hash_map.items()],
                        "lookupKey": None,
                        "foundKey": None,
                        "complement": None,
                        "target": t,
                    },
                    "message": f"Finished pass. No two elements in the array sum to {t}.",
                    "narration": {
                        "english": f"Scanned all elements. No two numbers sum to {t}.",
                        "hinglish": f"Saare elements check kar liye. Koi do numbers ka sum {t} nahi bana."
                    }
                })

            complexity = {"time": "O(n)", "space": "O(n)"}
            summary = "One-pass Hash Map lookup reducing Two Sum search complexity from O(n²) to O(n)."

        elif is_dedup_set:
            alg_name = req.algorithm_name if req.algorithm_name and req.algorithm_name != "AI Custom Code" else "Set Deduplication"
            curr_arr = list(arr)
            seen: List[int] = []
            dimmed: List[int] = []
            insert_line = find_line(["insert(", ".add(", "seen"], default=max(1, len(lines) // 2))
            loop_line = find_line(["for ", "while "], default=max(1, insert_line - 1))
            done_line = find_line(["cout", "print", "return"], default=len(lines))

            step_idx = 1
            steps.append({
                "step": step_idx,
                "line": loop_line,
                "type": "init",
                "array": list(curr_arr),
                "active": [],
                "vars": {"n": len(curr_arr), "set": "{}"},
                "message": f"Initialize empty set and iterate over {len(curr_arr)} elements.",
                "narration": {
                    "english": f"We initialize an empty set to remove duplicates from {len(curr_arr)} elements.",
                    "hinglish": f"Hum ek empty set initialize kar rahe hain {len(curr_arr)} elements se duplicates hatane ke liye."
                }
            })

            for i, val in enumerate(curr_arr[:10]):
                step_idx += 1
                is_dup = val in seen
                if not is_dup:
                    seen.append(val)
                else:
                    dimmed.append(i)
                steps.append({
                    "step": step_idx,
                    "line": insert_line,
                    "type": "eliminate" if is_dup else "insert",
                    "array": list(curr_arr),
                    "active": [i],
                    "dimmed": list(dimmed),
                    "vars": {"i": i, "arr[i]": val, "duplicate": is_dup, "set": "{" + ", ".join(map(str, seen)) + "}"},
                    "message": f"arr[{i}] = {val} is {'already in set (skipped)' if is_dup else 'unique — inserted into set'}.",
                    "narration": {
                        "english": f"Value {val} is {'already present, so the set ignores it' if is_dup else 'unique, so we insert it into the set'}.",
                        "hinglish": f"Value {val} {'pehle se set mein hai, skip hoga' if is_dup else 'unique hai, set mein insert ho gayi'}."
                    }
                })

            step_idx += 1
            steps.append({
                "step": step_idx,
                "line": done_line,
                "type": "done",
                "array": list(seen),
                "active": [],
                "sorted": list(range(len(seen))),
                "vars": {"unique_count": len(seen), "result": "[" + ", ".join(map(str, seen)) + "]"},
                "message": f"Duplicates removed! Unique elements: {seen}.",
                "narration": {
                    "english": f"Complete. {len(seen)} unique elements remain in the set.",
                    "hinglish": f"Complete. Set mein {len(seen)} unique elements bache hain."
                }
            })
            complexity = {"time": "O(n log n)" if "set<" in code_lower else "O(n)", "space": "O(n)"}
            summary = "Uses a Set data structure to filter duplicate values and retain unique elements."

        elif is_reverse:
            alg_name = req.algorithm_name if req.algorithm_name and req.algorithm_name != "AI Custom Code" else "Array Reversal"
            curr_arr = list(arr)
            left, right = 0, len(curr_arr) - 1
            step_idx = 1
            steps.append({
                "step": step_idx,
                "line": 1,
                "type": "init",
                "array": list(curr_arr),
                "active": [left, right] if right > 0 else [],
                "vars": {"left": left, "right": right},
                "message": "Initialize two pointers at start and end.",
                "narration": {"english": "Initialize left and right pointers.", "hinglish": "Left aur right pointers set kar rahe hain."}
            })
            while left < right:
                curr_arr[left], curr_arr[right] = curr_arr[right], curr_arr[left]
                step_idx += 1
                steps.append({
                    "step": step_idx,
                    "line": find_line(["swap", "left", "right"], 2),
                    "type": "swap",
                    "array": list(curr_arr),
                    "active": [left, right],
                    "vars": {"left": left, "right": right},
                    "message": f"Swapped index {left} and index {right}.",
                    "narration": {"english": f"Swapped elements at {left} and {right}.", "hinglish": f"Index {left} aur {right} swap ho gaye."}
                })
                left += 1
                right -= 1
            step_idx += 1
            steps.append({
                "step": step_idx,
                "line": len(lines),
                "type": "done",
                "array": list(curr_arr),
                "active": [],
                "sorted": list(range(len(curr_arr))),
                "vars": {"status": "Reversed"},
                "message": "Array reversal complete.",
                "narration": {"english": "Array has been reversed.", "hinglish": "Array reverse ho chuka hai."}
            })
            complexity = {"time": "O(n)", "space": "O(1)"}
            summary = "Two-pointer in-place array reversal."

        elif is_sort:
            alg_name = req.algorithm_name if req.algorithm_name and req.algorithm_name != "AI Custom Code" else "Custom Sorting Algorithm"
            curr_arr = list(arr)
            n = len(curr_arr)
            step_idx = 1
            steps.append({
                "step": step_idx,
                "line": 1,
                "type": "execute",
                "array": list(curr_arr),
                "active": [],
                "vars": {"n": n, "status": "Initializing array"},
                "message": f"Begin execution on array of {n} elements.",
                "narration": {
                    "english": f"We begin executing the custom algorithm on an array of {n} elements.",
                    "hinglish": f"Hum custom algorithm shuru kar rahe hain {n} elements ke array par."
                }
            })
            comp_line = find_line(["if ", ">", "<"], min(len(lines), 3))
            swap_line = find_line(["swap", "arr[", "nums["], min(len(lines), comp_line + 1))
            for i in range(min(n, 4)):
                for j in range(min(n - i - 1, 4)):
                    step_idx += 1
                    steps.append({
                        "step": step_idx,
                        "line": comp_line,
                        "type": "compare",
                        "array": list(curr_arr),
                        "active": [j, j + 1],
                        "vars": {"i": i, "j": j, f"arr[{j}]": curr_arr[j], f"arr[{j+1}]": curr_arr[j+1]},
                        "message": f"Comparing index {j} ({curr_arr[j]}) and index {j+1} ({curr_arr[j+1]}).",
                        "narration": {
                            "english": f"Comparing {curr_arr[j]} and {curr_arr[j+1]} at line {comp_line}.",
                            "hinglish": f"Index {j} aur {j+1} ko compare kar rahe hain."
                        }
                    })
                    if curr_arr[j] > curr_arr[j+1]:
                        curr_arr[j], curr_arr[j+1] = curr_arr[j+1], curr_arr[j]
                        step_idx += 1
                        steps.append({
                            "step": step_idx,
                            "line": swap_line,
                            "type": "swap",
                            "array": list(curr_arr),
                            "active": [j, j + 1],
                            "vars": {"i": i, "j": j, "action": "swapped"},
                            "message": f"Swapped! {curr_arr[j+1]} exchanged with {curr_arr[j]}.",
                            "narration": {
                                "english": f"Swapped elements {curr_arr[j+1]} and {curr_arr[j]}.",
                                "hinglish": "Dono elements swap ho gaye."
                            }
                        })
            step_idx += 1
            steps.append({
                "step": step_idx,
                "line": len(lines),
                "type": "done",
                "array": list(curr_arr),
                "active": [],
                "sorted": list(range(len(curr_arr))),
                "vars": {"status": "Complete"},
                "message": "Algorithm execution successfully completed.",
                "narration": {
                    "english": "Execution complete. Array has been processed successfully.",
                    "hinglish": "Algorithm execute ho gaya. Array process ho chuka hai."
                }
            })
            complexity = {"time": "O(n²)", "space": "O(1)"}
            summary = "Iterative comparison and in-place exchange algorithm."
        else:
            alg_name = req.algorithm_name if req.algorithm_name and req.algorithm_name != "AI Custom Code" else "Custom Array Processing"
            curr_arr = list(arr)
            step_idx = 1
            loop_line = find_line(["for ", "while "], 1)
            steps.append({
                "step": step_idx,
                "line": loop_line,
                "type": "execute",
                "array": list(curr_arr),
                "active": [],
                "vars": {"length": len(curr_arr)},
                "message": "Start iterating through collection.",
                "narration": {
                    "english": "Beginning execution loop across elements.",
                    "hinglish": "Elements ke loop ki shuruat kar rahe hain."
                }
            })
            for idx in range(min(len(curr_arr), 8)):
                step_idx += 1
                curr_line = min(len(lines), loop_line + 1)
                steps.append({
                    "step": step_idx,
                    "line": curr_line,
                    "type": "visit",
                    "array": list(curr_arr),
                    "active": [idx],
                    "vars": {"index": idx, "val": curr_arr[idx]},
                    "message": f"Processing element at index {idx}: value={curr_arr[idx]}.",
                    "narration": {
                        "english": f"Evaluating index {idx} with value {curr_arr[idx]}.",
                        "hinglish": f"Index {idx} par value {curr_arr[idx]} ko evaluate kar rahe hain."
                    }
                })
            step_idx += 1
            steps.append({
                "step": step_idx,
                "line": len(lines),
                "type": "done",
                "array": list(curr_arr),
                "active": [],
                "sorted": list(range(len(curr_arr))),
                "vars": {"status": "Complete"},
                "message": "Custom algorithm finished running.",
                "narration": {
                    "english": "All steps executed successfully.",
                    "hinglish": "Saare steps successfully complete ho gaye."
                }
            })
            complexity = {"time": "O(n)", "space": "O(1)"}
            summary = "Linear pass executing user-defined operations over array."

        return {
            "algorithm_name": alg_name,
            "language": req.language,
            "code_lines": lines,
            "complexity": complexity,
            "explanation_summary": summary,
            "steps": steps
        }


class AIService:
    def __init__(self):
        self.gemini = GeminiProvider(settings.GEMINI_API_KEY)
        self.groq = GroqProvider(settings.GROQ_API_KEY)
        self.local = LocalDeterministicProvider()

    async def explain_step(self, req: AIExplanationRequest) -> AIExplanationResponse:
        primary = settings.AI_PRIMARY_PROVIDER.lower()
        provider_used = "deterministic-offline"
        content = None

        if primary == "gemini" and self.gemini.api_key:
            content = await self.gemini.generate_explanation(req)
            if content:
                provider_used = "gemini"
                exactness = "ai_estimate"
        elif primary == "groq" and self.groq.api_key:
            content = await self.groq.generate_explanation(req)
            if content:
                provider_used = "groq"
                exactness = "ai_estimate"

        if not content:
            fallback = settings.AI_FALLBACK_PROVIDER.lower()
            if fallback == "groq" and self.groq.api_key:
                content = await self.groq.generate_explanation(req)
                if content:
                    provider_used = "groq"
            elif fallback == "gemini" and self.gemini.api_key:
                content = await self.gemini.generate_explanation(req)
                if content:
                    provider_used = "gemini"

        if not content:
            content = await self.local.generate_explanation(req)
            provider_used = "deterministic-local (no API keys required)"

        # Infer visual highlight elements from variables
        highlight_indices: List[int] = []
        highlight_nodes: List[str] = []

        if "mid" in req.variables and isinstance(req.variables["mid"], int):
            highlight_indices.append(req.variables["mid"])
        if "j" in req.variables and isinstance(req.variables["j"], int):
            highlight_indices.extend([req.variables["j"], req.variables["j"] + 1])
        if "current_node" in req.variables:
            highlight_nodes.append(str(req.variables["current_node"]))

        return AIExplanationResponse(
            provider_used=provider_used,
            content=content or "Step executed successfully.",
            socratic_question="What invariant is maintained after this operation?",
            key_takeaway=f"Algorithm {req.algorithm_id} invariant preserved at step {req.step_number}.",
            highlight_indices=highlight_indices,
            highlight_nodes=highlight_nodes,
            status="success"
        )

    async def analyze_pattern(self, req: PatternRecognitionRequest) -> PatternRecognitionResponse:
        data = None
        provider_used = "deterministic-local"

        if self.gemini.api_key:
            data = await self.gemini.analyze_pattern(req)
            if data:
                provider_used = "gemini"

        if not data and self.groq.api_key:
            data = await self.groq.analyze_pattern(req)
            if data:
                provider_used = "groq"

        if not data:
            data = await self.local.analyze_pattern(req)
            provider_used = "ml-tfidf-classifier"

        return PatternRecognitionResponse(
            recommended_pattern=data.get("recommended_pattern", "Two Pointers"),
            confidence=data.get("confidence", 0.9),
            reasoning_steps=data.get("reasoning_steps", []),
            signals_matched=data.get("signals_matched", req.selected_signals),
            time_complexity_target=data.get("time_complexity_target", "O(n)"),
            space_complexity_target=data.get("space_complexity_target", "O(1)"),
            provider_used=provider_used,
            top_predictions=data.get("top_predictions", [{"pattern": data.get("recommended_pattern", "Unknown"), "confidence": data.get("confidence", 0.0)}])
        )

    async def compare_optimization(self, req: OptimizationComparisonRequest) -> OptimizationComparisonResponse:
        data = None
        provider_used = "deterministic-local"

        if self.gemini.api_key:
            data = await self.gemini.compare_optimization(req)
            if data:
                provider_used = "gemini"

        if not data and self.groq.api_key:
            data = await self.groq.compare_optimization(req)
            if data:
                provider_used = "groq"

        if not data:
            data = await self.local.compare_optimization(req)

        return OptimizationComparisonResponse(
            tradeoff_summary=data.get("tradeoff_summary", "Optimization trades auxiliary space for linear time."),
            time_comparison=data.get("time_comparison", "O(N^2) to O(N)"),
            space_comparison=data.get("space_comparison", "O(1) to O(N)"),
            key_insight=data.get("key_insight", "Lookups become instantaneous via hash indexing."),
            provider_used=provider_used
        )

    @staticmethod
    def _default_notice(exactness: str) -> Optional[str]:
        if exactness == "pattern_simulation":
            return "Simulated from a recognised algorithm pattern - your code was not executed, so this does not prove it is correct."
        if exactness == "ai_estimate":
            return "AI-predicted trace - your code was not executed and the prediction may contain mistakes."
        return None

    async def visualize_code(self, req: CodeVisualizationRequest) -> CodeVisualizationResponse:
        data = None
        provider_used = "deterministic-local"
        exactness = "pattern_simulation"   # local fallback simulates keywords; it never runs the code

        # 1. Exact sandboxed Python runtime tracing (zero hallucination)
        if req.language.lower() in ("python", "py", "python3"):
            traced = trace_python_code(
                code=req.code,
                input_data=req.input_data,
                target=req.target,
                algorithm_name=req.algorithm_name,
            )
            if traced and traced.get("steps"):
                data = traced
                provider_used = "python-sys-settrace"
                exactness = "exact_runtime"

        # 2. Deterministic C++ / Java tracer for recognized placement-style DSA patterns.
        # It accurately tracks reads, writes, pointer moves, shifts, and detects invariant bugs.
        if not data and req.language.lower() in ("cpp", "c++", "cplusplus", "java"):
            traced = trace_cpp_code(
                code=req.code, input_data=req.input_data, target=req.target,
                algorithm_name=req.algorithm_name,
            )
            if traced and traced.get("steps"):
                data = traced
                data["language"] = req.language
                provider_used = f"{req.language.lower()}-deterministic-pattern-tracer"
                exactness = "exact_runtime" if traced.get("verified") else "pattern_simulation"

        if not data and self.gemini.api_key:
            data = await self.gemini.visualize_code(req)
            if data and "steps" in data:
                provider_used = "gemini"

        if not data and self.groq.api_key:
            data = await self.groq.visualize_code(req)
            if data and "steps" in data:
                provider_used = "groq"

        if not data or "steps" not in data:
            data = await self.local.visualize_code(req)

        raw_lines = data.get("code_lines") if data and isinstance(data.get("code_lines"), list) else (req.code.splitlines() if req.code else ["# Code"])
        code_lines = [str(l) for l in raw_lines] or ["# Code"]
        max_line = len(code_lines)

        def to_optional_int_list(val: Any) -> List[Optional[int]]:
            if not isinstance(val, list):
                return []
            out: List[Optional[int]] = []
            for x in val:
                if x is None:
                    out.append(None)
                else:
                    try:
                        out.append(int(x))
                    except (TypeError, ValueError):
                        pass
            return out

        def to_int_list(val: Any) -> List[int]:
            if not isinstance(val, list):
                return []
            out: List[int] = []
            for x in val:
                if x is not None:
                    try:
                        out.append(int(x))
                    except (TypeError, ValueError):
                        pass
            return out

        raw_steps = data.get("steps", []) if data else []
        clean_steps: List[ExecutionStep] = []
        for i, s in enumerate(raw_steps):
            if not isinstance(s, dict):
                continue
            try:
                line_num = max(1, min(max_line, int(s.get("line", 1))))
            except (TypeError, ValueError):
                line_num = 1
            try:
                step_num = int(s.get("step", i + 1))
            except (TypeError, ValueError):
                step_num = i + 1

            msg = str(s.get("message") or "Processing step...")
            raw_narr = s.get("narration")
            if isinstance(raw_narr, dict):
                narration = {
                    "english": str(raw_narr.get("english") or msg),
                    "hinglish": str(raw_narr.get("hinglish") or msg),
                }
            elif isinstance(raw_narr, str) and raw_narr.strip():
                narration = {"english": raw_narr, "hinglish": raw_narr}
            else:
                narration = {"english": msg, "hinglish": msg}

            raw_vars = s.get("vars")
            vars_dict = raw_vars if isinstance(raw_vars, dict) else {}

            clean_steps.append(
                ExecutionStep(
                    step=step_num,
                    line=line_num,
                    type=str(s.get("type") or s.get("event") or "execute"),
                    event=str(s.get("event")) if s.get("event") else None,
                    array=to_optional_int_list(s.get("array", [])),
                    active=to_int_list(s.get("active", [])),
                    sorted=to_int_list(s["sorted"]) if s.get("sorted") is not None else None,
                    dimmed=to_int_list(s["dimmed"]) if s.get("dimmed") is not None else None,
                    vars=vars_dict,
                    changed_vars=s.get("changed_vars") if isinstance(s.get("changed_vars"), dict) else {},
                    pointers=s.get("pointers") if isinstance(s.get("pointers"), dict) else {},
                    read=s.get("read") if isinstance(s.get("read"), dict) else None,
                    write=s.get("write") if isinstance(s.get("write"), dict) else None,
                    condition=s.get("condition") if isinstance(s.get("condition"), dict) else None,
                    warning=s.get("warning"),
                    socratic_hint=s.get("socratic_hint"),
                    message=msg,
                    explanation=s.get("explanation") if isinstance(s.get("explanation"), dict) else None,
                    narration=narration,
                    prediction=s.get("prediction") if isinstance(s.get("prediction"), dict) else None,
                    stdout_upto=int(s.get("stdout_upto") or 0),
                    hashMapState=s.get("hashMapState") if isinstance(s.get("hashMapState"), dict) else None,
                    visualizer=str(s.get("visualizer")) if s.get("visualizer") else None,
                )
            )

        raw_comp = data.get("complexity") if data and isinstance(data.get("complexity"), dict) else {}
        complexity = {
            "time": str(raw_comp.get("time") or "O(n)"),
            "space": str(raw_comp.get("space") or "O(1)"),
        }

        # Resolve Phase 3 trace mode & badges
        trace_mode = str((data or {}).get("trace_mode") or ("verified" if exactness == "exact_runtime" else "simulation"))
        trace_badge = str((data or {}).get("trace_badge") or ("🟢 VERIFIED TRACE" if trace_mode == "verified" else ("🔴 FAILURE TRACE" if trace_mode == "failure" else "✨ AI SIMULATION")))
        trace_badge_desc = str((data or {}).get("trace_badge_description") or (
            "Captured from execution state with verified array operations." if trace_mode == "verified" else (
                "Captured execution state of a failing test case or bug condition." if trace_mode == "failure" else
                "Generated from recognized code structure. The code has not been executed, so this visualization does not prove correctness."
            )
        ))

        return CodeVisualizationResponse(
            algorithm_name=str((data or {}).get("algorithm_name") or req.algorithm_name or "Custom User Algorithm"),
            language=req.language,
            code_lines=code_lines,
            complexity=complexity,
            steps=clean_steps,
            explanation_summary=str((data or {}).get("explanation_summary") or "Custom code execution trace generated by AlgoMentor AI."),
            provider_used=provider_used,
            status="success",
            visualizer=str((data or {}).get("visualizer") or ("array_hashmap" if any(s.get("visualizer") == "array_hashmap" for s in raw_steps) else "array")),
            trace_mode=trace_mode,
            trace_badge=trace_badge,
            trace_badge_description=trace_badge_desc,
            trace_exactness=exactness,
            terminated=bool((data or {}).get("terminated", True)),
            trace_notice=(data or {}).get("trace_notice") or self._default_notice(exactness),
            stdout=[str(x) for x in (data or {}).get("stdout", [])] if isinstance((data or {}).get("stdout"), list) else [],
            runtime_ms=(data or {}).get("runtime_ms"),
            operations_summary=(data or {}).get("operations_summary") if isinstance((data or {}).get("operations_summary"), dict) else {},
            warnings=(data or {}).get("warnings") if isinstance((data or {}).get("warnings"), list) else [],
            verified=bool((data or {}).get("verified", False) or trace_mode == "verified"),
        )


ai_service = AIService()
