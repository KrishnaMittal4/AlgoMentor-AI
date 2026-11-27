# Animation + Multi-language Code Animator Upgrade

## Visual transition upgrades
- Shared-layout L/M/R pointer badges slide between array cells.
- Swap steps lift and cross the two active cells instead of only changing values.
- Eliminated regions fade + desaturate smoothly.
- Active graph edges draw into view and graph nodes animate into current/visited states.
- Active source lines retain synchronized highlighting/glow.
- Changed runtime variables pulse and receive an `updated` indicator when trace metadata is available.

## AI Code Animator upgrades
- Python continues to prefer exact `sys.settrace` runtime tracing.
- C++ now has a deterministic pattern tracer for common placement-style code:
  - Bubble Sort / adjacent compare+swap loops
  - Selection Sort / minIdx loops
  - Binary Search / left-mid-right loops
- Unsupported arbitrary C++ deliberately falls through to the configured AI/local fallback and is labeled AI-assisted rather than exact.
- Custom traces expose condition truth values when the deterministic tracer can infer them.
- Custom-code mode includes a clickable execution timeline for time-travel between states.
- The canvas labels trace provenance: Exact Python Runtime, Deterministic C++ Trace, or AI-Assisted Trace.

## Architecture
Python runtime tracer / C++ deterministic pattern tracer / AI fallback -> normalized execution steps -> VisualCanvas -> voice + animation.

This keeps execution facts separate from teaching narration and avoids presenting inferred C++ execution as exact runtime instrumentation.
