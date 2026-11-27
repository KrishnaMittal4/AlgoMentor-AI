import type { Step } from './traces';

export interface TraceMetrics {
  comparisons: number;
  swaps: number;
  writes: number;
  iterations: number;
  pointerMoves: number;
  visits: number;
  traceSteps: number;
}

export function summarizeTrace(steps: Step[]): TraceMetrics {
  const m: TraceMetrics = { comparisons: 0, swaps: 0, writes: 0, iterations: 0, pointerMoves: 0, visits: 0, traceSteps: steps.length };
  let previousVars: Record<string, number | string> = {};
  for (const step of steps) {
    if (step.type === 'compare') m.comparisons++;
    if (step.type === 'swap') { m.swaps++; m.writes += 2; }
    if (step.type === 'visit') m.visits++;
    if (['compare','swap','eliminate','visit','window','partition','merge'].includes(step.type || '')) m.iterations++;
    for (const key of ['left','right','mid','i','j','slow','fast']) {
      if (key in step.vars && key in previousVars && step.vars[key] !== previousVars[key]) m.pointerMoves++;
    }
    previousVars = { ...previousVars, ...step.vars };
  }
  return m;
}

export function classifyInput(input: number[]): 'sorted' | 'reverse-sorted' | 'nearly-sorted' | 'random' {
  if (input.length < 2 || input.every((v, i) => i === 0 || input[i - 1] <= v)) return 'sorted';
  if (input.every((v, i) => i === 0 || input[i - 1] >= v)) return 'reverse-sorted';
  let inversions = 0;
  for (let i = 1; i < input.length; i++) if (input[i - 1] > input[i]) inversions++;
  return inversions <= Math.max(1, Math.floor(input.length * 0.15)) ? 'nearly-sorted' : 'random';
}

export function detectGrowth(samples: { n: number; operations: number }[]): string {
  if (samples.length < 2) return 'insufficient data';
  const first = samples[0], last = samples[samples.length - 1];
  const observed = last.operations / Math.max(1, first.operations);
  const linear = last.n / first.n;
  const logarithmic = Math.log2(last.n + 1) / Math.log2(first.n + 1);
  const quadratic = linear * linear;
  const scores = [
    ['O(log n)', Math.abs(Math.log(observed / logarithmic))],
    ['O(n)', Math.abs(Math.log(observed / linear))],
    ['O(n²)', Math.abs(Math.log(observed / quadratic))],
  ] as const;
  return [...scores].sort((a,b) => a[1] - b[1])[0][0];
}

export function binarySearchRaw(input: number[], target: number) {
  let left = 0, right = input.length - 1, comparisons = 0, iterations = 0;
  while (left <= right && iterations <= input.length + 2) {
    iterations++;
    const mid = Math.floor((left + right) / 2);
    comparisons++;
    if (input[mid] === target) return { found: mid, comparisons, iterations };
    if (input[mid] < target) left = mid + 1; else right = mid - 1;
  }
  return { found: -1, comparisons, iterations };
}
