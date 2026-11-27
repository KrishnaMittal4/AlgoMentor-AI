# AlgoMentor Core V2 — Phase 3

Phase 3 upgrades the learning labs around one shared execution-metrics layer.

## Shared metrics engine
`frontend/lib/metrics.ts` derives comparisons, swaps, writes, iterations, pointer moves, visits and trace-step counts from deterministic algorithm traces. It also classifies input shape, estimates observed growth, and includes a raw Binary Search experiment helper for demonstrating precondition failure.

## Algorithm Race
Preserves the existing real simulated comparison/swap counters and now uses the shared input classifier so the benchmark clearly identifies the tested distribution.

## Complexity Lab
Runs deterministic Binary Search or Bubble Sort traces at increasing N, measures comparisons, and compares observed growth against theoretical Big-O.

## What-If Lab
Runs controlled baseline/modified experiments. Bubble Sort compares operation deltas; Binary Search deliberately runs on unsorted data to demonstrate that good asymptotic complexity does not guarantee correctness when a precondition is violated.

## Tests
`backend/tests/test_phase3_metrics.py` protects the Phase 3 integration: shared engine existence, all three labs using it, trace-based complexity, and Binary Search precondition experimentation.
