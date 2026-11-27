# AlgoMentor Core V2 — Phase 1 Repair

This repair pass focuses on depth and correctness rather than adding menu items.

## Practice Lab
- Replaced the built-in-only edge-case demonstration with real Python/C++ code submission.
- Added Bubble Sort, Selection Sort and Binary Search starter challenges.
- Runs the learner's code through `/api/ai/visualize-code` and shows trace evidence/provider.
- Gives a PASS / NEEDS REVIEW verdict from the resulting trace for the supported challenges.

## Visual Debugger
- Replaced canned Binary Search slides with a paste-and-debug workbench.
- Supports Python and the deterministic C++ subset exposed by the existing trace engine.
- Shows the currently executing source line and variables.
- Detects repeated execution state, likely non-progressing binary-search boundaries, common off-by-one conditions and runtime-error messages.
- Findings can jump back to the relevant trace step.

## Pattern Detector
- Removed the misleading hard-coded confident frontend fallback.
- Fixed sample signal vocabulary so selected signals are represented in the UI.
- Local TF-IDF + Logistic Regression now returns its top three class probabilities.
- UI shows ranked candidates, provider, reasoning, matched signals and complexity targets.
- Backend failure is shown explicitly instead of fabricating a prediction.

## Scope note
The C++ tracer remains intentionally deterministic only for recognized common DSA patterns. Unsupported arbitrary C++ may use the existing fallback provider and should not be described as an exact runtime trace.
