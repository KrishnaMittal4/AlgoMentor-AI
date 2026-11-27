# AlgoMentor AI — Core v2 Phase 4: Adaptive Learning Orchestration (LangGraph)

Phase 4 transforms AlgoMentor from a collection of DSA tools into an **adaptive AI learning system** coordinated by **LangGraph**.

> **Core Principle:** *Deterministic systems determine facts. AI explains and personalizes those facts. LangGraph coordinates what happens next.*

---

## 1. Architecture Overview

```
Frontend (Practice / Debugger / Animator / Patterns / Complexity / Prediction)
   ↓
FastAPI (/learning/*)
   ↓
┌──────────────────────────────────────────────┐
│ Deterministic Execution Layer                │
│  • Python sys.settrace / C++ Tracer          │
│  • Normalized TraceEvent                     │
│  • Phase 3 Shared Metrics Engine             │
└──────────────────────┬───────────────────────┘
                       ↓
                 LearningEvent
                       ↓
┌──────────────────────────────────────────────┐
│ LangGraph Learning Orchestrator              │
│                                              │
│  Analyze Activity                            │
│        ↓                                     │
│  Detect Weakness                             │
│        ↓                                     │
│  Update BKT Mastery                          │
│        ↓                                     │
│  Needs Intervention? ──YES──▶ Teaching (LLM) │
│        │ NO                        │         │
│        └───────────┬───────────────┘         │
│                    ↓                         │
│           Rank Recommendations               │
│                    ↓                         │
│            Revision Planner                  │
└──────────────────────┬───────────────────────┘
                       ↓
   Personalized Progress / Revision / Hints
```

LangGraph **never** executes or simulates user code. The deterministic execution/tracing layer remains the single source of truth for execution facts.

---

## 2. LangGraph State & Nodes

Implemented in `backend/learning/`:

- **`state.py`**: Defines `LearningEvent`, `Weakness`, `Recommendation`, `RevisionPlanItem`, `TeachingIntervention`, and the typed `LearningState` (with `graph_trace` for observability).
- **`graph.py`**: Compiles the `StateGraph(dict)` workflow and exposes `run_learning_graph(event)`.

### Graph Nodes (`backend/learning/nodes/`)
1. **`analyze_activity.py`** (`analyze_activity`): Normalizes the incoming `LearningEvent`, maps debugger `error_category` values (`off_by_one` → `boundary_handling`, `wrong_update` / `non_progressing` → `binary_search_boundaries`, `out_of_bounds` → `index_safety`), and populates analysis fields.
2. **`detect_weakness.py`** (`detect_weakness`): Scans stored learning events deterministically for recurring failures (`PRACTICE_FAILURE`, `PREDICTION_INCORRECT`, `PATTERN_INCORRECT`, `DEBUGGING_ERROR`, `EDGE_CASE_FAILURE`, `COMPLEXITY_MISUNDERSTANDING`, `QUIZ_INCORRECT`). Requires ≥ 2 occurrences for `low`, ≥ 3 for `medium`, ≥ 4 for `high` severity. Sets `needs_intervention = True` if any `medium`/`high` weakness exists or `hints_used >= 3`.
3. **`update_mastery.py`** (`update_mastery`): Applies Bayesian Knowledge Tracing (BKT) posterior updates (`P(T)=0.15`, `P(G)=0.20`, `P(S)=0.10`) across three independent tracks:
   - `algo:<algorithm>`
   - `pattern:<pattern>`
   - `concept:<concept>`
4. **Conditional Edge** (`_intervention_router`): Routes to `teaching` if `needs_intervention` is `True`, otherwise skips directly to `recommend`.
5. **`teaching.py`** (`generate_teaching_intervention`): Calls Gemini (primary) → Groq (fallback) to generate a concise 2–3 sentence Socratic intervention + guiding question. Falls back to a deterministic Socratic prompt if both providers fail or have no keys.
6. **`recommend.py`** (`recommend`): Deterministic priority scoring:
   `priority = 0.40 * mastery_gap + 0.30 * weakness_weight + 0.20 * failure_weight + 0.10 * hint_weight`
   Skills at ≥ 85% mastery are excluded so strong skills are not constantly recommended. Returns top 5 recommendations with human-readable `reasons`.
7. **`revision.py`** (`revision_planner`): Builds a ~25-minute daily revision plan prioritizing `medium`/`high` weaknesses, low-mastery algorithms (< 60%), and patterns below target (< 65%).

---

## 3. Deterministic vs. Generative Responsibilities

| Deterministic (Python) | Generative (Gemini / Groq with fallback) |
|---|---|
| BKT mastery updates | Personalized Socratic teaching interventions |
| Weakness frequency & severity | Mistake mental-model explanations |
| Recommendation priority scoring | Motivational, concise guiding questions |
| Revision plan time-budgeting | |
| Activity history & trace metrics | |

---

## 4. Connected Features & Learning Events

- **Practice Lab** (`frontend/app/practice/page.tsx`): Emits `PRACTICE_SUCCESS` or `PRACTICE_FAILURE` based on verified `exact_runtime` execution results.
- **Visual Debugger** (`frontend/app/playground/debugger/page.tsx`): Emits `DEBUGGING_ERROR` with mapped `error_category` and `concept` (`boundary_handling`, `binary_search_boundaries`, `index_safety`, `edge_case_reasoning`).
- **Pattern Detector** (`frontend/app/patterns/page.tsx`): Optional pattern guess selector emits `PATTERN_CORRECT` / `PATTERN_INCORRECT` and displays live mastery delta; adds `[Learn Pattern]`, `[Visualize Example]`, `[Practice Pattern]` actions.
- **Prediction Mode** (`frontend/app/playground/page.tsx`): Emits `PREDICTION_CORRECT` / `PREDICTION_INCORRECT` when the learner answers a step prediction prompt.
- **Complexity Lab** (`frontend/app/playground/complexity/page.tsx`): Interactive Complexity Check quiz emits `QUIZ_CORRECT` / `COMPLEXITY_MISUNDERSTANDING`.

---

## 5. Local Persistence & Phase 5 Supabase Migration

- **Backend**: `backend/learning/store.py` (`LearningStore`) persists JSON files under `backend/.learning_data/` (`events.json`, `mastery.json`, `weaknesses.json`, `recommendations.json`, `revision_plan.json`, `revision_history.json`, `activity_history.json`).
- **Frontend**: `frontend/lib/learningStore.ts` (`learningStore`) centralizes all `localStorage` caching and `/learning/*` API calls. No UI component touches `localStorage` directly for Phase 4 data.
- **Phase 5 Migration**: Replace `_load_json`/`_save_json` in `LearningStore` (backend) and the `localGet`/`localSet` + `fetch` layer in `learningStore.ts` (frontend) with Supabase table reads/writes keyed by `user_id` without changing any UI components or LangGraph nodes.

---

## 6. API Endpoints (`backend/routes/learning.py`)

| Method | Path | Description |
|---|---|---|
| `POST` | `/learning/event` | Submit a `LearningEvent`, execute LangGraph workflow, return mastery, weaknesses, intervention, recommendations, revision plan, and `graph_trace` |
| `POST` | `/learning/analyze` | Alias for `/learning/event` |
| `GET` | `/learning/mastery` | Return full mastery map and summary (`overall_pct`, `algorithms`, `patterns`, `concepts`, `strongest`, `weakest`) |
| `GET` | `/learning/recommendations` | Return ranked recommendations |
| `GET` | `/learning/revision` | Return today's personalized revision plan and `total_minutes` |
| `POST` | `/learning/revision/complete` | Record completion/skip/reschedule for a revision item |
| `GET` | `/learning/history` | Return recent learning activity history |

---

## 7. Progress & Revision UI (`frontend/app/progress/page.tsx`)

Upgraded into a **Learning Profile** with 4 tabs:
- **Overview**: Overall mastery, strongest skills, needs work, Recommended Next (with reasons), and detected weaknesses.
- **Mastery**: Legacy topic mastery + Phase 4 granular Algorithm, Pattern, and Concept mastery bars.
- **Revision**: Today's Smart Revision Plan (~25 min) with Done/Skip actions + Spaced Repetition flashcards.
- **History**: Chronological Learning Activity History.

---

## 8. Files Created & Modified

### Created
- `backend/learning/__init__.py`
- `backend/learning/state.py`
- `backend/learning/store.py`
- `backend/learning/graph.py`
- `backend/learning/nodes/__init__.py`
- `backend/learning/nodes/analyze_activity.py`
- `backend/learning/nodes/detect_weakness.py`
- `backend/learning/nodes/update_mastery.py`
- `backend/learning/nodes/teaching.py`
- `backend/learning/nodes/recommend.py`
- `backend/learning/nodes/revision.py`
- `backend/schemas/learning.py`
- `backend/routes/learning.py`
- `backend/tests/test_phase4_learning.py`
- `frontend/lib/learningStore.ts`
- `CORE_V2_PHASE4.md`

### Modified
- `backend/main.py` (mounted `learning.router`)
- `backend/requirements.txt` (added `langgraph`, `langchain-core`)
- `frontend/app/progress/page.tsx` (upgraded to Learning Profile)
- `frontend/app/practice/page.tsx` (emits `PRACTICE_SUCCESS`/`PRACTICE_FAILURE`)
- `frontend/app/patterns/page.tsx` (emits `PATTERN_CORRECT`/`PATTERN_INCORRECT`, added action buttons & mastery delta)
- `frontend/app/playground/debugger/page.tsx` (emits `DEBUGGING_ERROR`)
- `frontend/app/playground/complexity/page.tsx` (added Complexity Check quiz emitting `QUIZ_CORRECT`/`COMPLEXITY_MISUNDERSTANDING`)
- `frontend/app/playground/page.tsx` (Prediction Mode emits `PREDICTION_CORRECT`/`PREDICTION_INCORRECT`)
