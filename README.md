# AlgoMentor AI
### Personal AI DSA Mentor & Interactive Engineering Platform

AlgoMentor AI is an adaptive AI-powered DSA mentor that executes student code, detects why it fails, visualizes how it runs, remembers recurring mistakes, and recommends what the student should learn next.

---

## The Complete Adaptive Learning Loop

```
ASSESS
  ↓
LEARN (Roadmap & Concepts)
  ↓
PRACTICE (Code Lab: Python, C++, Java)
  ↓
EXECUTION & TEST SUITE
  ↓
┌──────────────────────────────────────────────┐
│                                              │
PASS                                          FAIL
│                                              │
↓                                              ↓
🟢 VERIFIED TRACE                          🔴 FAILURE TRACE
│                                              │
└───────────────────────┬──────────────────────┘
                        ↓
                    REFLECTION
                        ↓
                  MISTAKE MEMORY (Pattern Fingerprinting)
                        ↓
                 MASTERY TRACKING (Bayesian Knowledge Tracing)
                        ↓
                 WEAKNESS PROFILE & REVISION
                        ↓
                 PRACTICE NEXT RECOMMENDATION
```

---

## Core System Architecture (Phases 1–3 Integrated)

### Phase 1 — Student Code Intelligence
- **Multi-Language Execution**: Isolated Python runtime and verified C++ and Java runners.
- **Automated Test Suite**: Evaluates standard and tricky edge cases without fake percentage estimations.
- **Error Classifier**: Diagnoses boundary slips, off-by-one errors, infinite loops, and timeout causes.
- **Complexity Analyzer**: Determines Big-$O$ Time and Auxiliary Space bounds based on loop hierarchy and operation counts.
- **Pattern Recognition**: Classifies algorithmic patterns (Sliding Window, Two Pointers, Binary Search, DP) with confidence metrics.
- **Deterministic Review**: Multi-criteria scoring (Correctness, Efficiency, Code Quality, Edge Cases, Pattern Usage) mapped out of 100.

### Phase 2 — Personal AI Mentor
- **Mistake Memory**: Fingerprints chronic error keys across valid student attempts.
- **Bayesian Knowledge Tracing (BKT)**: Dynamically updates latent mastery probabilities $P(L_t)$ with penalty discounts for hint assistance.
- **DSA Readiness Score**: Real 0–100% calculation based on topic coverage, core mastery, independence rate, and revision retention. Cold-start profiles honestly report "Not Assessed" rather than arbitrary 0%.
- **Adaptive Roadmap & Recommendations**: Suggests next challenges specifically targeting active weaknesses with plain-English rationales.
- **Spaced Revision**: Schedules reviews on spaced repetition intervals (1d, 3d, 7d) to consolidate conceptual retention.

### Phase 3 — Execution-Aware Visualization & Intelligent Debugging
- **Three Explicit Trace Modes**:
  - `🟢 VERIFIED TRACE`: State captured genuinely from sandbox execution.
  - `✨ AI SIMULATION`: Structural inference designated clearly when code was not run.
  - `🔴 FAILURE TRACE`: Pinpoints non-progress, loop stalls, or invalid invariants.
- **Universal AI Visualization & Hash Map Primitive**:
  - Supports custom student algorithms via deterministic execution traces and structured visual planning.
  - First-class `array_hashmap` primitive displaying synchronized array elements alongside dynamic hash table key-value buckets, complement calculations, and instant match detections for Two Sum ($O(n^2) \rightarrow O(n)$).
- **Multi-Language Visual Debugger Hardening**:
  - **Python**: Sandboxed `sys.settrace` execution, safe circular-reference serialization, deep collection formatting, and non-terminating loop invariant detection (`⚠ SEARCH SPACE DID NOT SHRINK`).
  - **C++**: Wandbox/Piston remote & local execution, deterministic right-to-left array shifting verification, forward-shift value-loss detection (`⚠ VALUE LOST`), and binary search stall detection.
  - **Java**: Dedicated `/api/ai/compile-java` endpoint, class name wrapping/detection, and deterministic pattern tracing matching DSA loop invariants.
- **Progressive Hints (Levels 1–5)**: Socratic inquiry $\rightarrow$ Concept clue $\rightarrow$ Invariant check $\rightarrow$ Pseudocode $\rightarrow$ Solution blueprint, preventing premature spoilers.
- **Visualization Modes**: Standard, Detailed (Read/Write indicators), Memory (conceptual 4-byte addresses), and Debug (invariant analysis).

---

## Core Differentiators & Working Features

### 1. Visual + Voice-Guided Execution
- Synchronized algorithm animations powered by deterministic execution traces.
- Zero-cost browser-native voice narration (`window.speechSynthesis`) in **English** and **Hinglish**.
- Playback controls: Play, Pause, Step Forward, Step Backward, Restart, Animation Speed, and Narration Rate.
- Supported algorithms:
  - **Searching**: Binary Search (with search space elimination and $L, M, R$ pointer tracking).
  - **Sorting**: Bubble Sort, Selection Sort, Insertion Sort, Merge Sort, Quick Sort.
  - **Data Structures**: Linked List In-Place Reversal (simulated memory addresses and next pointer updates).
  - **Recursion**: Factorial call stack frame creation and unwinding.
  - **Dynamic Programming**: Fibonacci tabulation showing pre-computed dependency lookups.
  - **Graphs**: Dijkstra's Shortest Path showing tentative distance relaxations.
  - **Optimization**: Two Sum ($O(n^2)$ nested loop brute force vs $O(n)$ Hash Map).

### 2. Code $\leftrightarrow$ Animation Synchronization
- Every execution step maps to the exact line in source code and tracks variables in real time.
- Changes in the visual canvas correspond to active line updates and variable pills.

### 3. Prediction Mode
- Pauses execution at key educational moments and poses multiple-choice questions (e.g., whether to advance `left = mid + 1` or `right = mid - 1`).
- Evaluates locally and deterministically, explaining why the invariant holds or fails.

### 4. Build-It-Yourself Mode
- Hands-on manual execution where learners select the next pair of elements to compare or swap (e.g., Bubble Sort manual stepper).

### 5. Visual Debugger
- Demonstrates why buggy implementations fail at runtime (e.g., `left = mid` causing infinite loops when `right = left + 1`).
- Real-time search space stagnation detection: `⚠ SEARCH SPACE IS NOT SHRINKING`.

### 6. Head-to-Head Algorithm Race
- Simultaneously runs Bubble Sort, Merge Sort, and Quick Sort on the exact same dataset.
- Supports Random, Sorted, Reverse-Sorted, Nearly-Sorted, and Duplicates datasets.
- Tracks algorithmic operations (comparisons and swaps/moves) rather than arbitrary browser timing.

### 7. Complexity Lab
- Visualizes conceptual operation growth for $O(1)$, $O(\log n)$, $O(n)$, $O(n \log n)$, $O(n^2)$, and $O(2^n)$.
- Interactive input size slider from $N = 1$ to $50,000$.

### 8. What-If Lab
- Demonstrates what happens when fundamental preconditions are violated:
  - Binary Search on unsorted arrays.
  - Quick Sort with bad pivot choices on sorted input ($O(n^2)$ degradation).
  - Dijkstra on graphs with negative edge weights.
  - Bubble Sort with early-exit flag on already sorted input ($O(n)$ best case).

### 9. NLP DSA Pattern Detector
- Analyzes problem statements for structural clues (e.g., "contiguous" $\rightarrow$ Sliding Window; "sorted" $\rightarrow$ Binary Search; "unweighted shortest" $\rightarrow$ BFS).
- Displays reasoning steps, target time complexity, and target space complexity.

### 10. Context-Aware Socratic AI Tutor
- Sends the exact algorithm, step number, variable state, data state, and code line to the backend.
- Supports **Socratic**, **Hint**, **Why?**, **Simple**, and **Hinglish** explanation modes.
- Multi-tier resilience: Gemini $\rightarrow$ Groq $\rightarrow$ Offline Deterministic Provider (the visualizer never breaks if API keys are missing or offline).

### 11. Deterministic Mastery & Spaced Revision
- Objective mastery scoring (Arrays 92%, Binary Search 84%, Trees 61%, Graphs 48%, DP 32%).
- Spaced repetition "Review Today" system with **Easy (7d)**, **Good (3d)**, and **Hard (1d)** review scheduling.
- Full recruiter sandbox demo mode (no mandatory login required to inspect any feature).

### 12. Student Code Intelligence Engine (Phase 1)
- **Secure Multi-Language Execution**: Executes student submissions across **Python**, **C++**, and **Java** in isolated sandboxes with strict AST validation, memory limits, and timeout controls (never inside the main backend process).
- **Test-Case Runner**: Runs visible and hidden test suites against submissions, normalizing whitespace formatting without masking semantic discrepancies.
- **Deterministic Error Classification**: Categorizes failures into 13 distinct compiler, runtime, and algorithmic types (e.g. `Incorrect Boundary Update`, `Index Out of Bounds`, `Infinite Loop`) with confidence levels and source attribution.
- **Hybrid Complexity Analyzer**: Inspects AST loop nesting, binary-search halving steps, recursion branching, and collection allocations to estimate $O(1)$, $O(\log n)$, $O(n)$, $O(n \log n)$, and $O(n^2)$ complexity deterministically.
- **DSA Pattern Detection**: Ranks pattern candidates (Binary Search, Sliding Window, Two Pointers, Dynamic Programming, etc.) using TF-IDF and Logistic Regression embeddings.
- **Deterministic Code Review**: Calculates transparent objective scores (/100) combining Correctness (30%), Efficiency (25%), Code Quality (15%), Edge Cases (15%), and Pattern Usage (15%).
- **AI Edge-Case Generator**: Generates categorized test cases (Normal, Boundary, Edge, Adversarial) to expose latent bugs.
- **Visual Failure Debugging**: Automatically bridges failing test cases into the Visual Debugger, highlighting the exact source line and explaining why the invariant broke (e.g., `SEARCH SPACE DID NOT SHRINK`).

```mermaid
flowchart TD
    SC["Student Code (Python / C++ / Java)"] --> EE["Execution Engine (Subprocess / Sandbox)"]
    EE --> TR["Test Case Runner"]
    TR --> EA["Error Analyzer (13 Categories)"]
    TR --> CP["Complexity Analyzer + Pattern Detector"]
    EA --> CR["AI Code Review (Deterministic Scoring)"]
    CP --> CR
    EA --> VD["Visual Debugger (Line Highlight + Invariants)"]
```

### 13. Personal AI Mentor, Mistake Memory & Adaptive Learning (Phase 2)
- **Persistent Mistake Memory**: Tracks recurring coding habits across submissions (e.g. `boundary_handling`, `wrong_update`, `off_by_one`, `infinite_loop`, `wrong_base_case`), scoring severity (`low`, `medium`, `high`) and tracking trajectory (`new`, `recurring`, `chronic`, `improving`).
- **BKT Knowledge Tracing with Assistance Weighting**: Updates posterior skill mastery probabilities deterministically ($P(L_0)=0.20, P(T)=0.15, P(G)=0.20, P(S)=0.10$). Heavily factors in assistance: independent solves receive full transition gain, while hint-assisted solves receive discounted updates.
- **Statistical Confidence Levels**: Distinguishes sample size (`not_assessed`, `low`, `medium`, `high`), preventing false 0% metrics during cold-start.
- **Overall DSA Readiness Engine**: Computes a deterministic 0–100% readiness gauge: Topic Coverage (25%), Core Mastery (30%), Pattern Recognition (20%), Independent Solve Rate (15%), and Revision Retention (10%).
- **Adaptive Daily Roadmap**: Dynamically generates targeted practice and revision schedules with time budgets (~30–45 min), providing machine-readable pedagogical rationales.
- **Spaced Repetition (Leitner Intervals)**: Automatically schedules concept reviews (1d, 3d, 7d, 14d, 30d) prioritizing chronic mistake remedies.

```mermaid
flowchart TD
    SA["Student Attempt (Practice / Debugger)"] --> P1["Phase 1 Code Intelligence"]
    P1 --> MD["Mistake Detection & Normalization"]
    MD --> MM["Mistake Memory (Severity + Trend Engine)"]
    MM --> BKT["BKT Mastery Engine (Topic / Pattern / Concept)"]
    BKT --> WP["Weakness Profile & Readiness Score"]
    WP --> RE["Adaptive Recommendation Engine (Multi-Factor Ranking)"]
    RE --> RM["Personalized Daily Roadmap (Time Budget + Reasons)"]
    RM --> SR["Spaced Revision Planner (Leitner Intervals)"]
    SR -.-> SA
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, Web Speech API |
| **Backend** | Python 3.11, FastAPI, Uvicorn, HTTPX, Pydantic v2, LangGraph, Pytest |
| **NLP & ML** | SentenceTransformers (`all-MiniLM-L6-v2`) + TF-IDF Cosine Fallback, Scikit-Learn Logistic Regression, AST/Structural Code Search |
| **Database & Auth** | Supabase (PostgreSQL + `pgvector` schema with Row Level Security) + Local in-memory/JSON demo fallback |
| **AI Providers** | Google Gemini 1.5 Flash (Primary), Groq Llama 3.1 (Fallback), Deterministic Rule Engine (Offline) |
| **Deployment** | Vercel (Frontend), Render (Backend via Docker or Python native) |

---

## NLP & Generative AI Architecture

AlgoMentor AI combines deterministic code execution with an **NLP + RAG + LangGraph** mentorship pipeline:

```mermaid
flowchart LR
    A[Student Query + Code] --> B[NLP Intent Classifier]
    B --> C[Execution / Compiler / Static Analysis]
    C --> D[13-Category Error Classifier]
    A --> E[MiniLM-L6-v2 Embeddings]
    E --> F[RAG Knowledge Retrieval]
    D --> G[Personalized Feedback & Progressive Hints]
    F --> G
    G --> H[Gemini / Groq Reasoning]
    H --> I[Visual Debugger + Voice + Learning Profile]
```

- **Intent Classification (`nlp_service.py`)**: Classifies queries into 14 mentorship intents (`debug_code`, `explain_error`, `complexity_analysis`, `give_hint`, `pattern_identification`, etc.) using semantic similarity + keyword boosts.
- **Semantic Embeddings (`embedding_service.py`)**: Uses `sentence-transformers/all-MiniLM-L6-v2` with in-memory caching and automatic TF-IDF cosine fallback if offline.
- **RAG Knowledge System (`rag_service.py`)**: Retrieves chunked, metadata-tagged DSA knowledge across 23+ topics (with optional Supabase `pgvector` support in `backend/database/schema.sql`).
- **Error Classification (`error_classifier.py`)**: Maps raw compiler/runtime errors into 13 educational categories with beginner-friendly `Problem / Location / Why / Hint` breakdowns while preserving the original error.
- **Progressive Hinting & Feedback (`feedback_service.py`)**: 5-level progressive hints (Conceptual → Pattern → Pseudocode → Detailed → Full Solution only on explicit request) + code-grounded complexity explanations.

### Running NLP Dependencies Locally
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

---

## Project Structure

```text
AlgoMentor AI/
├── backend/
│   ├── core/
│   │   └── config.py               # Config & environment settings (Gemini, Groq, Supabase)
│   ├── database/
│   │   ├── schema.sql              # Supabase PostgreSQL schema with RLS policies
│   │   └── supabase_client.py     # Supabase client with local demo mode fallback
│   ├── routes/
│   │   ├── ai.py                   # /api/ai endpoints (explain, hint, socratic, pattern, optimize)
│   │   ├── health.py               # /health healthcheck endpoint
│   │   ├── progress.py             # /api/progress endpoints (mastery, XP, streaks)
│   │   └── revision.py             # /api/revision spaced repetition endpoints
│   ├── schemas/                    # Pydantic v2 request/response models
│   ├── services/
│   │   ├── ai_service.py           # Multi-provider AI service (Gemini -> Groq -> Local)
│   │   └── progress_service.py     # Deterministic mastery calculation & revision service
│   ├── tests/
│   │   ├── test_backend.py         # Full pytest suite with FastAPI TestClient
│   │   └── test_direct.py          # Direct async validation test runner
│   ├── Dockerfile                  # Production container definition
│   ├── requirements.txt            # Python dependencies
│   └── main.py                     # FastAPI application entrypoint
├── frontend/
│   ├── app/
│   │   ├── layout.tsx              # Root layout with sidebar navigation
│   │   ├── page.tsx                # Premium landing page with live Binary Search animation
│   │   ├── learn/                  # Structured curriculum & DSA knowledge graph
│   │   ├── playground/             # Main synchronized learning workspace
│   │   │   ├── complexity/         # Complexity Lab ($O(1)$ to $O(2^n)$ growth)
│   │   │   ├── debugger/           # Visual Debugger for boundary & loop errors
│   │   │   ├── race/               # Algorithm Race head-to-head benchmark
│   │   │   └── whatif/             # What-If Lab for precondition violation analysis
│   │   ├── patterns/               # NLP DSA Pattern Detector
│   │   ├── practice/               # Build-It-Yourself mode & Edge Case Lab
│   │   ├── progress/               # Deterministic Mastery & Spaced Revision Dashboard
│   │   └── globals.css             # Dark graphite & purple/blue design system
│   ├── components/
│   │   └── SidebarNav.tsx          # Clean sidebar navigation
│   ├── lib/
│   │   ├── api.ts                  # Safe API wrapper
│   │   ├── traces.ts               # Deterministic algorithm trace generators & narration
│   │   ├── voice.ts                # Browser SpeechSynthesis voice narration engine
│   │   └── supabase.ts             # Supabase & demo session manager
│   ├── package.json
│   ├── tailwind.config.ts
│   └── tsconfig.json
├── docker-compose.yml
└── README.md
```

---

## Local Development Setup

### 1. Prerequisites
- **Node.js**: v18.17+ (or v20+)
- **Python**: v3.10+ (or v3.11)
- **Git**

### 2. Backend Setup
```bash
cd backend

# Create virtual environment
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env from template
copy .env.example .env

# Run backend development server
uvicorn main:app --reload --port 8000
```
Verify backend at `http://localhost:8000/health`.

### 3. Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Create .env.local from template
copy .env.example .env.local

# Run frontend development server
npm run dev
```
Open `http://localhost:3000` in your browser.

---

## Environment Variables

### Backend (`backend/.env`)
```env
GEMINI_API_KEY=your_gemini_api_key_here
GROQ_API_KEY=your_groq_api_key_here

GEMINI_MODEL=gemini-1.5-flash
GROQ_MODEL=llama-3.1-8b-instant

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

FRONTEND_URL=http://localhost:3000
AI_PRIMARY_PROVIDER=gemini
AI_FALLBACK_PROVIDER=groq

ENVIRONMENT=development
PORT=8000
```

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```
> **Security Note**: Never place `GEMINI_API_KEY`, `GROQ_API_KEY`, or `SUPABASE_SERVICE_ROLE_KEY` in the frontend environment.

### 13. Personal AI Mentor, Mistake Memory & Adaptive Learning (Phase 2)
- **Mistake Memory**: Pattern-level signature fingerprinting (`mistake_key`) tracks chronic DSA errors across submissions.
- **Bayesian Knowledge Tracing (BKT)**: Mastery estimation ($P(L_t)$) with hint discounting that penalizes hint-assisted passes.
- **Adaptive Roadmap**: Dynamic path recommendations based on current weakness and readiness tiers (0-100%).

### 14. Execution-Aware AI Visualization & Intelligent Debugging (Phase 3)
- **Universal Trace Model**: Complete state-change capture with event types (`array_read`, `array_write`, `pointer_move`, `comparison`, `warning`, `array_insert`).
- **3 Explicit Trace Modes**:
  - `🟢 VERIFIED TRACE`: Captured directly from execution runtime state (e.g. Python sandbox or C++ deterministic tracer).
  - `✨ AI SIMULATION`: Pattern-based structural inference clearly designated when code was not compiled/executed.
  - `🔴 FAILURE TRACE`: Pinpoints exact line and invariant violations causing bugs or non-progress.
- **Deterministic C++ Array Insertion**: Accurately demonstrates right-to-left element shifting (`50 -> idx 5`, `40 -> idx 4`, `30 -> idx 3`) to preserve data, inserting into vacated slot `idx 2`, updating logical size `n = 6`, and detecting forward-shifting as `⚠ VALUE LOST`.
- **Failure Pinpointing & Socratic Hints**: Detects loop stagnation (e.g. Binary Search `left = mid`) as `⚠ SEARCH SPACE DID NOT SHRINK` with contextual hints for convergence (`left = mid + 1`).
- **Interactive Visual Primitives**: `ArrayCell` (with empty slot `_` rendering), `ReadIndicator`, `WriteIndicator`, `PointerMarker` (with 1-based position vs 0-based index distinction), `WarningOverlay`, and `MemoryView` (conceptual contiguous 4-byte memory addresses).

---

## Testing & Quality Assurance

### Run Backend Tests (Pytest)
```bash
cd backend
python -m pytest tests/test_backend.py -v
```
Checks:
- Health check and root endpoints
- Socratic and Hinglish AI explanation generation
- Deterministic pattern recognition logic
- Space-time trade-off comparisons
- Deterministic mastery score updates
- Spaced repetition rating transitions
- Algorithm correctness: Binary Search, Bubble Sort, edge cases

### Run Frontend Typecheck & Build
```bash
cd frontend
npx tsc --noEmit
npm run build
```
Generates 15 optimized production routes with 0 TypeScript or Webpack errors.

---

## Deployment

### Frontend $\rightarrow$ Vercel
1. Push repository to GitHub.
2. Import project into Vercel and select `frontend` as root directory.
3. Configure Environment Variables:
   - `NEXT_PUBLIC_API_URL`: URL of your deployed Render backend (e.g. `https://algomentor-backend.onrender.com`).
   - `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase URL (optional for demo).
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase Anon Key (optional for demo).
4. Deploy.

### Backend $\rightarrow$ Render
1. Create a New Web Service on Render pointing to your GitHub repository.
2. Set Root Directory to `backend`.
3. Choose **Docker** or **Python** environment.
   - For Python: Build command `pip install -r requirements.txt`, start command `python main.py` (which reads dynamic `$PORT`).
4. Set Environment Variables from `backend/.env.example`.
5. Verify `GET /health` returns `{"status": "ok"}`.

---

## License
MIT License. Built for rigorous software engineering, AI, and DSA education.
