# Teaching Beats Upgrade

Teacher Mode now supports 8 algorithms:
- Binary Search
- Bubble Sort
- Selection Sort
- Insertion Sort
- Sliding Window
- Two Pointers (Pair Sum)
- BFS
- DFS

## Experience
Each deterministic execution step is expanded into compact teaching beats:
1. Focus — directs attention to the relevant indices/state and variables.
2. Why? — explains the reasoning using the existing English/Hinglish narration.
3. Action/Result — explains the state transition before advancing.

The narration remains the playback clock. The player waits for each beat to finish before moving forward. Voice-off mode uses reading-time pacing.

## Controls
- Teacher: full teaching beats.
- Quick: original one-narration-per-step playback.
- Existing voice language, voice rate, animation speed, pause, previous/next and prediction controls remain available.

## Architecture
`frontend/lib/teachingBeats.ts` derives pedagogical beats from the existing deterministic `Step` traces. The execution trace remains the source of truth; teaching beats explain it rather than changing algorithm execution.
