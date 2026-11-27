// ============================================================
// AlgoMentor AI — Deterministic Execution Trace Engine
// Every algorithm step is pre-computed with narration, code
// highlighting, variable state, and visualization data.
// ============================================================

export interface NodeItem {
  id: string | number;
  val: number | string;
  next?: string | number | null;
  highlight?: boolean;
  address?: string;
}

export interface Step {
  step?: number;
  array: (number | null)[];
  active: number[];
  sorted?: number[];
  dimmed?: number[];
  line: number;
  message: string;
  vars: Record<string, number | string | unknown>;
  changed_vars?: Record<string, { from?: unknown; to?: unknown } | unknown>;
  condition?: { expression?: string; result?: boolean };
  type?: 'compare' | 'swap' | 'eliminate' | 'found' | 'visit' | 'insert' | 'delete' | 'merge' | 'partition' | 'done' | 'init' | 'memo' | 'relax' | 'window' | string;
  event?: string;
  read?: { target?: string; index?: number; value?: unknown };
  write?: { target?: string; index?: number; value?: unknown; previous_value?: unknown };
  pointers?: Record<string, number | string>;
  warning?: string;
  socratic_hint?: string;
  explanation?: { what?: string; why?: string; code?: string; concept?: string };
  trace_mode?: 'simulation' | 'verified' | 'failure' | string;
  trace_badge?: string;
  linkedList?: NodeItem[];
  callStack?: { func: string; args: string; ret?: string; active?: boolean }[];
  dpTable?: { label: string; values: (number | string)[] }[];
  graphState?: {
    nodes: { id: string; dist: number | string; visited: boolean; current?: boolean }[];
    activeEdge?: [string, string];
  };
  windowRange?: [number, number];
  treeState?: {
    nodes: { id: number; val: number; left?: number; right?: number; status: 'default' | 'active' | 'found' | 'eliminated'; x: number; y: number }[];
    activeEdge?: [number, number];
  };
  visualizer?: string;
  hashMapState?: {
    entries: { key: number | string; value: number | string; status?: 'active' | 'found' | 'inserted' | 'default' }[];
    lookupKey?: number | string | null;
    foundKey?: number | string | null;
    complement?: number | string | null;
    target?: number | null;
  };
  narration?: {
    english: string;
    hinglish: string;
  };
  prediction?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

// ============================================================
// BUBBLE SORT
// ============================================================
export function bubbleTrace(input: number[]): Step[] {
  const a = [...input], out: Step[] = [], n = a.length;
  if (n === 0) {
    out.push({ array: [], active: [], line: 1, message: 'Empty array — nothing to sort.', vars: { n: 0 }, type: 'done',
      narration: { english: 'The array is empty. There is nothing to sort.', hinglish: 'Array khali hai. Sort karne ke liye kuch nahi hai.' } });
    return out;
  }
  if (n === 1) {
    out.push({ array: [...a], active: [], line: 1, message: 'Single element — already sorted.', vars: { n: 1 }, type: 'done',
      narration: { english: 'A single-element array is already sorted.', hinglish: 'Sirf ek element hai, toh array pehle se sorted hai.' } });
    return out;
  }
  out.push({
    array: [...a], active: [], line: 1, message: 'Start with the full unsorted array.', vars: { n }, type: 'init',
    narration: {
      english: `We begin Bubble Sort on an array of ${n} elements. Adjacent elements are compared and swapped if out of order.`,
      hinglish: `Hum Bubble Sort shuru kar rahe hain ${n} elements pe. Adjacent elements compare honge aur galat order hone par swap honge.`
    }
  });
  for (let i = 0; i < n; i++) {
    let swapped = false;
    for (let j = 0; j < n - i - 1; j++) {
      const sortedIndices = Array.from({ length: i }, (_, k) => n - 1 - k);
      out.push({
        array: [...a], active: [j, j + 1], sorted: sortedIndices, line: 4, type: 'compare',
        message: `Compare ${a[j]} and ${a[j + 1]}.`,
        vars: { i, j, pass: i + 1, comparisons: out.length },
        narration: {
          english: `We compare ${a[j]} at index ${j} and ${a[j + 1]} at index ${j + 1}. ${a[j] > a[j + 1] ? `Since ${a[j]} > ${a[j + 1]}, they need to swap.` : `Since ${a[j]} ≤ ${a[j + 1]}, no swap is needed.`}`,
          hinglish: `Index ${j} (${a[j]}) aur index ${j + 1} (${a[j + 1]}) compare kar rahe hain. ${a[j] > a[j + 1] ? `Kyunki ${a[j]} bada hai, dono swap honge.` : `Kyunki ${a[j]} chhota hai, swap nahi hoga.`}`
        },
        ...(j === Math.floor((n - i - 1) / 2) && i < 2 ? {
          prediction: {
            question: `${a[j]} and ${a[j + 1]} are being compared. What should happen?`,
            options: [
              a[j] > a[j + 1] ? 'Swap them' : 'No swap needed',
              a[j] > a[j + 1] ? 'No swap needed' : 'Swap them',
              'Skip to next pass',
              'Array is sorted'
            ],
            correctIndex: 0,
            explanation: a[j] > a[j + 1]
              ? `${a[j]} > ${a[j + 1]}, so Bubble Sort swaps them to push the larger element toward the end.`
              : `${a[j]} ≤ ${a[j + 1]}, so no swap is needed. They are already in correct relative order.`
          }
        } : {})
      });
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        swapped = true;
        out.push({
          array: [...a], active: [j, j + 1], sorted: sortedIndices, line: 5, type: 'swap',
          message: `Swapped! ${a[j + 1]} ↔ ${a[j]}.`,
          vars: { i, j, pass: i + 1, swaps: 'yes' },
          narration: {
            english: `Swap performed. The larger value ${a[j + 1]} bubbles toward the right.`,
            hinglish: `Swap ho gaya. Bada value ${a[j + 1]} right ki taraf badh raha hai.`
          }
        });
      }
    }
    const passSort = Array.from({ length: i + 1 }, (_, k) => n - 1 - k);
    out.push({
      array: [...a], active: [], sorted: passSort, line: 6, type: 'done',
      message: `Pass ${i + 1} complete. Element ${a[n - 1 - i]} is now in its final position.`,
      vars: { pass: i + 1, element_placed: a[n - 1 - i] },
      narration: {
        english: `Pass ${i + 1} complete. The largest unsorted element is placed at index ${n - 1 - i}.`,
        hinglish: `Pass ${i + 1} pura hua. Sabse bada element index ${n - 1 - i} pe settle ho gaya.`
      }
    });
    if (!swapped) break;
  }
  out.push({
    array: [...a], active: [], sorted: a.map((_, i) => i), line: 7, type: 'done',
    message: 'Array sorted. Every element is in its final position.',
    vars: { status: 'sorted' },
    narration: {
      english: 'Bubble sort is complete! Final array is in ascending order.',
      hinglish: 'Bubble sort pura ho gaya! Array ab poora sorted hai.'
    }
  });
  return out;
}

// ============================================================
// BINARY SEARCH
// ============================================================
export function binaryTrace(input: number[], target: number): Step[] {
  const a = [...input].sort((x, y) => x - y), out: Step[] = [];
  if (a.length === 0) {
    out.push({ array: [], active: [], line: 1, message: 'Empty array — cannot search.', vars: { target }, type: 'done',
      narration: { english: 'The array is empty, target cannot be found.', hinglish: 'Array khali hai, target nahi mil sakta.' } });
    return out;
  }
  let l = 0, r = a.length - 1;
  const allDimmed: number[] = [];
  out.push({
    array: [...a], active: [], line: 1, message: `Begin Binary Search for target ${target}.`, vars: { left: l, right: r, target }, type: 'init',
    narration: {
      english: `We begin Binary Search looking for ${target}. The array is sorted, allowing logarithmic halving of the search space.`,
      hinglish: `Hum Binary Search shuru kar rahe hain target ${target} ke liye. Sorted array ki wajah se har step mein aadha search space discard hota hai.`
    }
  });
  let iteration = 0;
  while (l <= r) {
    iteration++;
    const m = Math.floor((l + r) / 2);
    out.push({
      array: [...a], active: [l, m, r], dimmed: [...allDimmed], line: 4,
      message: `Calculate mid = ⌊(${l}+${r})/2⌋ = ${m}. arr[mid] = ${a[m]}.`,
      vars: { left: l, mid: m, right: r, target, 'arr[mid]': a[m], iteration }, type: 'compare',
      narration: {
        english: `Iteration ${iteration}: Middle index is ${m} with value ${a[m]}. Target is ${target}.`,
        hinglish: `Iteration ${iteration}: Middle index ${m} hai jiski value ${a[m]} hai. Target ${target} hai.`
      },
      ...(iteration === 1 ? {
        prediction: {
          question: `arr[mid] is ${a[m]}, target is ${target}. What is the next step?`,
          options: [
            a[m] === target ? 'Target found at mid' : (a[m] < target ? 'Search right half (left = mid + 1)' : 'Search left half (right = mid - 1)'),
            a[m] === target ? 'Search right half' : 'Target found at mid',
            a[m] < target ? 'Search left half (right = mid - 1)' : 'Search right half (left = mid + 1)',
            'Restart search from 0'
          ],
          correctIndex: 0,
          explanation: a[m] === target
            ? `${a[m]} equals ${target}, so we found our target!`
            : a[m] < target
              ? `${a[m]} < ${target}. Since array is sorted, target lies in right half. Set left = mid + 1.`
              : `${a[m]} > ${target}. Target lies in left half. Set right = mid - 1.`
        }
      } : {})
    });
    if (a[m] === target) {
      out.push({
        array: [...a], active: [m], dimmed: [...allDimmed], line: 5, type: 'found',
        message: `Found target ${target} at index ${m}!`,
        vars: { left: l, mid: m, right: r, target, result: m },
        narration: {
          english: `Target ${target} found at index ${m} in ${iteration} steps!`,
          hinglish: `Target ${target} index ${m} pe mil gaya sirf ${iteration} steps mein!`
        }
      });
      return out;
    }
    if (a[m] < target) {
      for (let d = l; d <= m; d++) if (!allDimmed.includes(d)) allDimmed.push(d);
      out.push({
        array: [...a], active: [m + 1, r], dimmed: [...allDimmed], line: 7, type: 'eliminate',
        message: `${a[m]} < ${target}. Discard left half [${l}..${m}]. left = ${m + 1}.`,
        vars: { left: m + 1, mid: m, right: r, target },
        narration: {
          english: `${a[m]} is less than ${target}. Discard indices ${l} through ${m} and advance left to ${m + 1}.`,
          hinglish: `${a[m]} chhota hai ${target} se. Left half discard karke left = ${m + 1} set karte hain.`
        }
      });
      l = m + 1;
    } else {
      for (let d = m; d <= r; d++) if (!allDimmed.includes(d)) allDimmed.push(d);
      out.push({
        array: [...a], active: [l, m - 1 >= l ? m - 1 : l], dimmed: [...allDimmed], line: 9, type: 'eliminate',
        message: `${a[m]} > ${target}. Discard right half [${m}..${r}]. right = ${m - 1}.`,
        vars: { left: l, mid: m, right: m - 1, target },
        narration: {
          english: `${a[m]} is greater than ${target}. Discard right half and move right to ${m - 1}.`,
          hinglish: `${a[m]} bada hai ${target} se. Right half discard karke right = ${m - 1} set karte hain.`
        }
      });
      r = m - 1;
    }
  }
  out.push({
    array: [...a], active: [], dimmed: a.map((_, i) => i), line: 11, type: 'done',
    message: `Target ${target} not found in array. Returns -1.`,
    vars: { target, result: -1 },
    narration: {
      english: `Target ${target} was not found. Search space exhausted.`,
      hinglish: `Target ${target} nahi mila. Search space khatam.`
    }
  });
  return out;
}

// ============================================================
// LINKED LIST REVERSAL
// ============================================================
export function linkedListTrace(input: number[]): Step[] {
  const vals = input.length ? input.slice(0, 5) : [10, 20, 30, 40];
  const out: Step[] = [];
  const buildNodes = (prevId: string | null, currId: string | null): NodeItem[] => {
    return vals.map((v, i) => ({
      id: `node-${i}`,
      val: v,
      address: `0x${(1000 + i * 16).toString(16).toUpperCase()}`,
      next: i < vals.length - 1 ? `0x${(1000 + (i + 1) * 16).toString(16).toUpperCase()}` : 'nullptr',
      highlight: `node-${i}` === currId || `node-${i}` === prevId
    }));
  };

  out.push({
    array: vals, active: [0], line: 1, message: 'Initialize prev = nullptr, curr = head.',
    vars: { prev: 'nullptr', curr: vals[0] }, type: 'init',
    linkedList: buildNodes(null, 'node-0'),
    narration: {
      english: 'We initialize prev pointer to null and curr pointer to head. We reverse pointers one node at a time.',
      hinglish: 'Prev pointer ko null aur curr pointer ko head pe initialize karte hain. Ek ek karke pointer reverse karenge.'
    }
  });

  for (let i = 0; i < vals.length; i++) {
    out.push({
      array: vals, active: [i], line: 4, message: `Save next = curr.next. Then set curr.next = prev.`,
      vars: { prev: i === 0 ? 'nullptr' : vals[i - 1], curr: vals[i], next: i < vals.length - 1 ? vals[i + 1] : 'nullptr' },
      type: 'swap',
      linkedList: buildNodes(i === 0 ? null : `node-${i - 1}`, `node-${i}`),
      narration: {
        english: `At node ${vals[i]}, we reverse the next pointer to point backwards to ${i === 0 ? 'null' : vals[i - 1]}.`,
        hinglish: `Node ${vals[i]} pe next pointer ko reverse karke peeche ${i === 0 ? 'null' : vals[i - 1]} ki taraf point karte hain.`
      }
    });
  }

  out.push({
    array: [...vals].reverse(), active: [], line: 8, message: 'Reversal complete! Return prev as new head.',
    vars: { new_head: vals[vals.length - 1] }, type: 'done',
    linkedList: buildNodes(null, `node-${vals.length - 1}`),
    narration: {
      english: `Linked List reversal complete in O(n) time and O(1) space!`,
      hinglish: `Linked List reversal pura hua O(n) time aur O(1) space mein!`
    }
  });

  return out;
}

// ============================================================
// RECURSION LAB (FACTORIAL)
// ============================================================
export function recursionTrace(n: number = 4): Step[] {
  const num = Math.min(5, Math.max(1, n));
  const out: Step[] = [];
  const stack: { func: string; args: string; ret?: string; active?: boolean }[] = [];

  out.push({
    array: [num], active: [0], line: 1, message: `Call factorial(${num}).`,
    vars: { n: num }, type: 'init',
    callStack: [{ func: 'factorial', args: `n=${num}`, active: true }],
    narration: {
      english: `Calling factorial of ${num}. We check if n reaches the base case 1.`,
      hinglish: `factorial(${num}) call kiya. Check karte hain ki n base case 1 pe pahuncha ya nahi.`
    }
  });

  for (let i = num; i >= 1; i--) {
    stack.push({ func: 'factorial', args: `n=${i}`, active: true });
    out.push({
      array: [i], active: [0], line: i === 1 ? 2 : 4,
      message: i === 1 ? `Base case reached! factorial(1) returns 1.` : `factorial(${i}) is waiting for factorial(${i - 1}) to return.`,
      vars: { current_n: i, stack_depth: stack.length },
      type: i === 1 ? 'done' : 'visit',
      callStack: stack.map((s, idx) => ({ ...s, active: idx === stack.length - 1 })),
      narration: {
        english: i === 1
          ? 'We reached the base case n=1. The recursive call returns 1 and stack unwinding begins!'
          : `Factorial(${i}) pauses and pushes a new frame for factorial(${i - 1}) onto the call stack.`,
        hinglish: i === 1
          ? 'Base case n=1 aa gaya! Yeh 1 return karega aur call stack ab unwind hona shuru hoga.'
          : `Factorial(${i}) wait kar raha hai factorial(${i - 1}) ke return hone ka.`
      }
    });
  }

  let acc = 1;
  for (let i = 1; i <= num; i++) {
    acc *= i;
    stack.pop();
    out.push({
      array: [acc], active: [0], line: 5,
      message: `Stack unwinding: factorial(${i}) returns ${acc}.`,
      vars: { returned_val: acc, remaining_stack: stack.length },
      type: 'found',
      callStack: stack.map((s, idx) => ({ ...s, active: idx === stack.length - 1 })),
      narration: {
        english: `Stack unwinds: factorial(${i}) computes ${i} * ${acc / i} = ${acc}.`,
        hinglish: `Stack unwind hua: factorial(${i}) ne ${acc} return kiya.`
      }
    });
  }

  return out;
}

// ============================================================
// DYNAMIC PROGRAMMING (FIBONACCI TABULATION)
// ============================================================
export function dpFibTrace(n: number = 6): Step[] {
  const target = Math.min(8, Math.max(2, n));
  const out: Step[] = [];
  const dp: (number | string)[] = Array(target + 1).fill('—');
  dp[0] = 0;
  dp[1] = 1;

  out.push({
    array: [0, 1], active: [0, 1], line: 3, message: `Initialize base cases: dp[0] = 0, dp[1] = 1.`,
    vars: { 'dp[0]': 0, 'dp[1]': 1 }, type: 'init',
    dpTable: [{ label: 'Fibonacci Table', values: [...dp] }],
    narration: {
      english: `Initialize base cases dp[0] = 0 and dp[1] = 1. We will iteratively compute subsequent numbers.`,
      hinglish: `Base case dp[0] = 0 aur dp[1] = 1 set kiya. Aage ke values inhi dono se compute honge.`
    }
  });

  for (let i = 2; i <= target; i++) {
    const prev1 = dp[i - 1] as number;
    const prev2 = dp[i - 2] as number;
    const val = prev1 + prev2;
    dp[i] = val;

    out.push({
      array: dp.slice(0, i + 1).map(Number), active: [i - 2, i - 1, i], line: 6,
      message: `dp[${i}] = dp[${i - 1}] (${prev1}) + dp[${i - 2}] (${prev2}) = ${val}.`,
      vars: { i, 'dp[i]': val, 'dp[i-1]': prev1, 'dp[i-2]': prev2 },
      type: 'memo',
      dpTable: [{ label: 'Fibonacci Table', values: [...dp] }],
      narration: {
        english: `To fill cell ${i}, we look up the two dependency cells ${i - 1} and ${i - 2}. Sum is ${val}. No repeated recursion required!`,
        hinglish: `Cell ${i} bharne ke liye peeche ke do cells ${i - 1} aur ${i - 2} ko add kiya: ${prev1} + ${prev2} = ${val}. Koi redundant work nahi!`
      }
    });
  }

  out.push({
    array: dp.map(Number), active: [target], line: 8,
    message: `Result fib(${target}) = ${dp[target]}. Time O(n), Space O(n).`,
    vars: { result: dp[target] }, type: 'done',
    dpTable: [{ label: 'Fibonacci Table', values: [...dp] }],
    narration: {
      english: `Fibonacci(${target}) = ${dp[target]}. By memoizing intermediate states, exponential O(2ⁿ) drops to linear O(n)!`,
      hinglish: `Fibonacci(${target}) = ${dp[target]}. Memoization se exponential time ghat kar linear O(n) ho gaya!`
    }
  });

  return out;
}

// ============================================================
// GRAPH TRAVERSAL / DIJKSTRA
// ============================================================
export function dijkstraTrace(): Step[] {
  const out: Step[] = [];

  out.push({
    array: [0, 99, 99, 99], active: [0], line: 1,
    message: 'Start Dijkstra from source node A. Distances: A=0, B=∞, C=∞, D=∞.',
    vars: { source: 'A', dist_A: 0 }, type: 'init',
    graphState: {
      nodes: [
        { id: 'A', dist: 0, visited: false, current: true },
        { id: 'B', dist: '∞', visited: false },
        { id: 'C', dist: '∞', visited: false },
        { id: 'D', dist: '∞', visited: false },
      ]
    },
    narration: {
      english: 'We initialize the priority queue with source node A at distance 0 and all other nodes at infinity.',
      hinglish: 'Dijkstra shuru kiya source node A se (dist=0). Baaki sabhi nodes ka distance infinity hai.'
    }
  });

  out.push({
    array: [0, 4, 2, 99], active: [0, 1, 2], line: 4,
    message: 'Relax outgoing edges from A: Edge(A→B, wt=4) => B=4, Edge(A→C, wt=2) => C=2.',
    vars: { curr: 'A', 'relaxed_B': 4, 'relaxed_C': 2 }, type: 'relax',
    graphState: {
      nodes: [
        { id: 'A', dist: 0, visited: true },
        { id: 'B', dist: 4, visited: false },
        { id: 'C', dist: 2, visited: false, current: true },
        { id: 'D', dist: '∞', visited: false },
      ],
      activeEdge: ['A', 'C']
    },
    narration: {
      english: 'From node A, we relax edges to B and C. Distances update: B becomes 4, C becomes 2.',
      hinglish: 'Node A se edges relax kiye: B ka distance 4 hua aur C ka distance 2 hua.'
    }
  });

  out.push({
    array: [0, 4, 2, 7], active: [2, 3], line: 7,
    message: 'Visit smallest unvisited node C (dist=2). Relax Edge(C→D, wt=5) => D = 2 + 5 = 7.',
    vars: { curr: 'C', 'relaxed_D': 7 }, type: 'relax',
    graphState: {
      nodes: [
        { id: 'A', dist: 0, visited: true },
        { id: 'B', dist: 4, visited: false, current: true },
        { id: 'C', dist: 2, visited: true },
        { id: 'D', dist: 7, visited: false },
      ],
      activeEdge: ['C', 'D']
    },
    narration: {
      english: 'Greedily select C with minimum distance 2. Relax edge to D: distance becomes 2 + 5 = 7.',
      hinglish: 'Minimum distance node C (dist=2) pick kiya. C se D ka distance update hokar 7 ho gaya.'
    }
  });

  out.push({
    array: [0, 4, 2, 6], active: [1, 3], line: 9,
    message: 'Visit node B (dist=4). Relax Edge(B→D, wt=2) => D = 4 + 2 = 6 (cheaper than 7!).',
    vars: { curr: 'B', 'relaxed_D': 6 }, type: 'relax',
    graphState: {
      nodes: [
        { id: 'A', dist: 0, visited: true },
        { id: 'B', dist: 4, visited: true },
        { id: 'C', dist: 2, visited: true },
        { id: 'D', dist: 6, visited: true, current: true },
      ],
      activeEdge: ['B', 'D']
    },
    narration: {
      english: 'Node B relaxes edge to D: 4 + 2 = 6, which is strictly shorter than 7! Distance to D improves.',
      hinglish: 'Node B se D ka rasta check kiya: 4 + 2 = 6, jo 7 se behtar hai! Distance update ho gaya.'
    }
  });

  return out;
}

// ============================================================
// TWO SUM: BRUTE FORCE VS OPTIMIZED HASH MAP
// ============================================================
export function twoSumTrace(input: number[] = [2, 7, 11, 15], target: number = 9): Step[] {
  const a = input.length >= 4 ? input.slice(0, 5) : [2, 7, 11, 15];
  const out: Step[] = [];

  out.push({
    array: a, active: [], line: 1, message: `Two Sum: Find two numbers that sum to target ${target}.`,
    vars: { target, n: a.length }, type: 'init',
    narration: {
      english: `We demonstrate the space-time trade-off. Brute force tests all O(n²) pairs, while a Hash Map solves it in O(n) single pass.`,
      hinglish: `Two Sum mein do numbers dhundne hain jinka sum ${target} ho. Brute force O(n²) leta hai jabki Hash Map O(n) single pass mein solve karta hai.`
    }
  });

  const map: Record<number, number> = {};
  for (let i = 0; i < a.length; i++) {
    const num = a[i];
    const complement = target - num;
    if (map[complement] !== undefined) {
      out.push({
        array: a, active: [map[complement], i], line: 5, type: 'found',
        message: `Found complement! ${complement} (at index ${map[complement]}) + ${num} (at index ${i}) = ${target}.`,
        vars: { i, num, complement, complement_index: map[complement] },
        narration: {
          english: `Match found in O(1) hash lookup! Element ${complement} at index ${map[complement]} pairs with ${num}.`,
          hinglish: `O(1) hash map lookup se complement mil gaya! Index ${map[complement]} (${complement}) aur index ${i} (${num}) ka sum ${target} hai.`
        }
      });
      return out;
    }
    map[num] = i;
    out.push({
      array: a, active: [i], line: 7, type: 'insert',
      message: `Index ${i}: num=${num}, required complement=${complement}. Store map[${num}] = ${i}.`,
      vars: { i, num, complement, 'hash_map_size': Object.keys(map).length },
      narration: {
        english: `Element ${num} needs complement ${complement}. Since it's not yet seen, we cache ${num} in the hash map.`,
        hinglish: `${num} ko complement ${complement} chahiye jo abhi tak nahi dekha. Isliye ${num} ko hash map mein save kar lete hain.`
      }
    });
  }

  return out;
}

// ============================================================
// SLIDING WINDOW (Max Sum Subarray of size K)
// ============================================================
export function slidingWindowTrace(input: number[], k = 3): Step[] {
  const a = input.length >= 3 ? [...input] : [2, 1, 5, 1, 3, 2];
  const windowK = Math.min(Math.max(2, k), a.length);
  const out: Step[] = [];

  // Step 1: Initial window sum
  let windowSum = 0;
  for (let i = 0; i < windowK; i++) windowSum += a[i];
  let maxSum = windowSum;

  out.push({
    array: a,
    active: Array.from({ length: windowK }, (_, i) => i),
    windowRange: [0, windowK - 1],
    line: 3,
    type: 'window',
    message: `Initialize window [0..${windowK - 1}]. Initial window sum = ${windowSum}.`,
    vars: { k: windowK, windowSum, maxSum, left: 0, right: windowK - 1 },
    narration: {
      english: `We establish the first sliding window of size ${windowK}. The initial sum across indices 0 to ${windowK - 1} is ${windowSum}.`,
      hinglish: `Pehle ${windowK} size ka sliding window banate hain. Index 0 se ${windowK - 1} tak ka initial sum ${windowSum} hai.`
    },
    prediction: {
      question: `When the window slides right to include index ${windowK}, which index leaves the window?`,
      options: ['Index 0', 'Index 1', `Index ${windowK}`, 'No index leaves'],
      correctIndex: 0,
      explanation: 'In a fixed-size sliding window, as the right boundary advances, the oldest element at the left boundary (index 0) is evicted.'
    }
  });

  // Step 2..N: Slide window
  for (let right = windowK; right < a.length; right++) {
    const left = right - windowK + 1;
    const evicted = a[right - windowK];
    const incoming = a[right];
    windowSum += incoming - evicted;
    const isNewMax = windowSum > maxSum;
    if (isNewMax) maxSum = windowSum;

    out.push({
      array: a,
      active: [right - windowK, right],
      windowRange: [left, right],
      line: 6,
      type: 'window',
      message: `Slide window to [${left}..${right}]: -${evicted} (evict index ${right - windowK}), +${incoming} (add index ${right}). Window sum = ${windowSum}.${isNewMax ? ' New Max!' : ''}`,
      vars: { k: windowK, windowSum, maxSum, left, right, evicted, incoming },
      narration: {
        english: `Window slides: subtract evicted ${evicted} and add incoming ${incoming}. New sum is ${windowSum}. ${isNewMax ? `New maximum found: ${maxSum}!` : `Max remains ${maxSum}.`}`,
        hinglish: `Window aage badha: purana element ${evicted} hata aur naya element ${incoming} juda. Naya sum ${windowSum} hai. ${isNewMax ? `Naya maximum mil gaya: ${maxSum}!` : `Max abhi bhi ${maxSum} hai.`}`
      }
    });
  }

  out.push({
    array: a,
    active: [],
    windowRange: [a.length - windowK, a.length - 1],
    line: 8,
    type: 'done',
    message: `Sliding Window complete in O(N) time! Maximum subarray sum is ${maxSum}.`,
    vars: { maxSum, 'time_complexity': 'O(n)', 'space_complexity': 'O(1)' },
    narration: {
      english: `Sliding Window finished in linear O(N) time without re-summing subarrays. Maximum sum is ${maxSum}.`,
      hinglish: `Sliding window O(N) linear time mein complete hua bina nested loops ke. Maximum sum ${maxSum} hai.`
    }
  });

  return out;
}

// ============================================================
// BINARY SEARCH TREE (BST Search)
// ============================================================
export function bstTrace(target = 18): Step[] {
  // Balanced BST with 7 nodes:
  //         15 (id: 1)
  //       /    \
  //    10 (2)   22 (3)
  //   /  \     /  \
  // 5(4) 12(5) 18(6) 27(7)
  const baseNodes = [
    { id: 1, val: 15, left: 2, right: 3, x: 140, y: 30 },
    { id: 2, val: 10, left: 4, right: 5, x: 70, y: 80 },
    { id: 3, val: 22, left: 6, right: 7, x: 210, y: 80 },
    { id: 4, val: 5, x: 35, y: 130 },
    { id: 5, val: 12, x: 105, y: 130 },
    { id: 6, val: 18, x: 175, y: 130 },
    { id: 7, val: 27, x: 245, y: 130 },
  ];

  const out: Step[] = [];

  // Step 1: Root inspect (15)
  out.push({
    array: [15, 10, 22, 5, 12, 18, 27],
    active: [0],
    line: 3,
    type: 'compare',
    message: `Start at root node (15). Target is ${target}.`,
    vars: { current_node: 15, target, comparison: target > 15 ? 'target > curr (go right)' : 'target < curr (go left)' },
    treeState: {
      nodes: baseNodes.map(n => ({
        ...n,
        status: n.val === 15 ? ('active' as const) : ('default' as const)
      })),
    },
    narration: {
      english: `We begin at the root node with value 15. Since target ${target} is greater than 15, the BST invariant guarantees our answer must be in the right subtree.`,
      hinglish: `Root node 15 se shuru karte hain. Kyunki target ${target} 15 se bada hai, BST property ke mutabiq hume right subtree mein jana hoga.`
    },
    prediction: {
      question: `Since target ${target} > 15, what happens to the left subtree (nodes 10, 5, 12)?`,
      options: ['Completely pruned / eliminated', 'Must be scanned linearly', 'Swapped with right subtree', 'Pushed onto recursion stack'],
      correctIndex: 0,
      explanation: 'In a BST, all nodes in the left subtree are smaller than the root. If target > root, the entire left subtree is safely pruned!'
    }
  });

  // Step 2: Move to right child (22)
  out.push({
    array: [15, 10, 22, 5, 12, 18, 27],
    active: [2],
    line: 6,
    type: 'eliminate',
    message: `Left subtree (10, 5, 12) pruned! Advance to right child (22). ${target} < 22 => go left.`,
    vars: { current_node: 22, target, comparison: `${target} < 22 (branch left)` },
    treeState: {
      nodes: baseNodes.map(n => ({
        ...n,
        status: n.val === 22
          ? ('active' as const)
          : [10, 5, 12].includes(n.val)
          ? ('eliminated' as const)
          : ('default' as const)
      })),
      activeEdge: [1, 3]
    },
    narration: {
      english: `We inspect node 22. Target ${target} is less than 22. We prune node 27 and advance to the left child.`,
      hinglish: `Node 22 par pahunche. Target ${target} 22 se chhota hai. Right child 27 ko eliminate karke left child ki taraf badhte hain.`
    }
  });

  // Step 3: Move to node 18 (Target found)
  out.push({
    array: [15, 10, 22, 5, 12, 18, 27],
    active: [5],
    line: 4,
    type: 'found',
    message: `Inspect node 18. curr.val (18) === target (18) => TARGET FOUND!`,
    vars: { current_node: 18, target, found: 'true', comparisons: 3, time: 'O(log n)' },
    treeState: {
      nodes: baseNodes.map(n => ({
        ...n,
        status: n.val === 18
          ? ('found' as const)
          : [10, 5, 12, 27].includes(n.val)
          ? ('eliminated' as const)
          : ('default' as const)
      })),
      activeEdge: [3, 6]
    },
    narration: {
      english: `Current node value matches target 18 exactly! Target found in 3 comparisons using O(log N) tree height.`,
      hinglish: `Current node 18 target se match ho gaya! Sirf 3 comparisons mein O(log N) height par target mil gaya.`
    }
  });

  return out;
}

// ============================================================
// CODE DEFINITIONS (TypeScript, Python, C++)
// ============================================================
export const bubbleCode = [
  'function bubbleSort(arr) {',
  '  const n = arr.length;',
  '  for (let i = 0; i < n; i++) {',
  '    for (let j = 0; j < n - i - 1; j++) {',
  '      if (arr[j] > arr[j+1])',
  '        swap(arr, j, j+1);',
  '    } // end of pass i',
  '  }',
  '}'
];

export const bubbleCodeByLang = {
  typescript: bubbleCode,
  python: [
    'def bubble_sort(arr):',
    '    n = len(arr)',
    '    for i in range(n):',
    '        for j in range(n - i - 1):',
    '            if arr[j] > arr[j + 1]:',
    '                arr[j], arr[j + 1] = arr[j + 1], arr[j]',
    '        # pass i completed'
  ],
  cpp: [
    'void bubbleSort(vector<int>& arr) {',
    '    int n = arr.size();',
    '    for (int i = 0; i < n; ++i) {',
    '        for (int j = 0; j < n - i - 1; ++j) {',
    '            if (arr[j] > arr[j + 1])',
    '                std::swap(arr[j], arr[j + 1]);',
    '        }',
    '    }',
    '}'
  ]
};

export const binaryCode = [
  'function binarySearch(arr, target) {',
  '  let left = 0, right = arr.length - 1;',
  '  while (left <= right) {',
  '    const mid = Math.floor((left+right)/2);',
  '    if (arr[mid] === target) return mid;',
  '    if (arr[mid] < target)',
  '      left = mid + 1;',
  '    else',
  '      right = mid - 1;',
  '  }',
  '  return -1;',
  '}'
];

export const binaryCodeByLang = {
  typescript: binaryCode,
  python: [
    'def binary_search(arr, target):',
    '    left, right = 0, len(arr) - 1',
    '    while left <= right:',
    '        mid = (left + right) // 2',
    '        if arr[mid] == target: return mid',
    '        if arr[mid] < target:',
    '            left = mid + 1',
    '        else:',
    '            right = mid - 1',
    '    return -1'
  ],
  cpp: [
    'int binarySearch(const vector<int>& arr, int target) {',
    '    int left = 0, right = arr.size() - 1;',
    '    while (left <= right) {',
    '        int mid = left + (right - left) / 2;',
    '        if (arr[mid] == target) return mid;',
    '        if (arr[mid] < target) left = mid + 1;',
    '        else right = mid - 1;',
    '    }',
    '    return -1;',
    '}'
  ]
};

export const slidingWindowCode = [
  'function maxSumSubarray(nums, k) {',
  '  let maxSum = 0, windowSum = 0;',
  '  for (let i = 0; i < k; i++) windowSum += nums[i];',
  '  maxSum = windowSum;',
  '  for (let i = k; i < nums.length; i++) {',
  '    windowSum += nums[i] - nums[i - k]; // slide window',
  '    maxSum = Math.max(maxSum, windowSum);',
  '  }',
  '  return maxSum;',
  '}'
];

export const slidingWindowCodeByLang = {
  typescript: slidingWindowCode,
  python: [
    'def max_sum_subarray(nums, k):',
    '    window_sum = sum(nums[:k])',
    '    max_sum = window_sum',
    '    for i in range(k, len(nums)):',
    '        window_sum += nums[i] - nums[i - k]  # slide',
    '        max_sum = max(max_sum, window_sum)',
    '    return max_sum'
  ],
  cpp: [
    'int maxSumSubarray(const vector<int>& nums, int k) {',
    '    int windowSum = 0;',
    '    for (int i = 0; i < k; ++i) windowSum += nums[i];',
    '    int maxSum = windowSum;',
    '    for (int i = k; i < nums.size(); ++i) {',
    '        windowSum += nums[i] - nums[i - k];',
    '        maxSum = max(maxSum, windowSum);',
    '    }',
    '    return maxSum;',
    '}'
  ]
};

export const bstCode = [
  'function searchBST(root, target) {',
  '  let curr = root;',
  '  while (curr !== null) {',
  '    if (curr.val === target) return curr; // found',
  '    if (target < curr.val) curr = curr.left;',
  '    else curr = curr.right;',
  '  }',
  '  return null;',
  '}'
];

export const bstCodeByLang = {
  typescript: bstCode,
  python: [
    'def search_bst(root, target):',
    '    curr = root',
    '    while curr:',
    '        if curr.val == target: return curr',
    '        elif target < curr.val: curr = curr.left',
    '        else: curr = curr.right',
    '    return None'
  ],
  cpp: [
    'TreeNode* searchBST(TreeNode* root, int target) {',
    '    TreeNode* curr = root;',
    '    while (curr != nullptr) {',
    '        if (curr->val == target) return curr;',
    '        if (target < curr->val) curr = curr->left;',
    '        else curr = curr->right;',
    '    }',
    '    return nullptr;',
    '}'
  ]
};

export const linkedListCode = [
  'function reverseList(head) {',
  '  let prev = null, curr = head;',
  '  while (curr !== null) {',
  '    const nextNode = curr.next;',
  '    curr.next = prev; // reverse pointer',
  '    prev = curr;',
  '    curr = nextNode;',
  '  }',
  '  return prev;',
  '}'
];

export const recursionCode = [
  'function factorial(n) {',
  '  if (n <= 1) return 1; // base case',
  '  // recursive step pushes call frame',
  '  const subResult = factorial(n - 1);',
  '  return n * subResult; // unwinding',
  '}'
];

export const dpCode = [
  'function fib(n) {',
  '  const dp = new Array(n + 1);',
  '  dp[0] = 0; dp[1] = 1;',
  '  for (let i = 2; i <= n; i++) {',
  '    // Tabulation lookup avoids duplicate tree branches',
  '    dp[i] = dp[i - 1] + dp[i - 2];',
  '  }',
  '  return dp[n];',
  '}'
];

export const dijkstraCode = [
  'function dijkstra(graph, source) {',
  '  dist[source] = 0; pq.push({node: source, dist: 0});',
  '  while (!pq.isEmpty()) {',
  '    const {node, d} = pq.pop();',
  '    for (const [neighbor, weight] of graph[node]) {',
  '      if (d + weight < dist[neighbor]) {',
  '        dist[neighbor] = d + weight; // edge relaxation',
  '        pq.push({node: neighbor, dist: dist[neighbor]});',
  '      }',
  '    }',
  '  }',
  '}'
];

export const twoSumCode = [
  'function twoSum(nums, target) {',
  '  const map = new Map();',
  '  for (let i = 0; i < nums.length; i++) {',
  '    const complement = target - nums[i];',
  '    if (map.has(complement))',
  '      return [map.get(complement), i];',
  '    map.set(nums[i], i);',
  '  }',
  '  return [];',
  '}'
];


// ============================================================
// SELECTION SORT
// ============================================================
export const selectionSortCode = [
  'function selectionSort(arr) {',
  '  const n = arr.length;',
  '  for (let i = 0; i < n - 1; i++) {',
  '    let minIdx = i;',
  '    for (let j = i + 1; j < n; j++) {',
  '      if (arr[j] < arr[minIdx]) minIdx = j;',
  '    }',
  '    if (minIdx !== i) swap(arr, i, minIdx);',
  '  }',
  '}'
];

export const selectionSortCodeByLang = {
  typescript: selectionSortCode,
  python: [
    'def selection_sort(arr):',
    '    n = len(arr)',
    '    for i in range(n - 1):',
    '        min_idx = i',
    '        for j in range(i + 1, n):',
    '            if arr[j] < arr[min_idx]:',
    '                min_idx = j',
    '        if min_idx != i:',
    '            arr[i], arr[min_idx] = arr[min_idx], arr[i]'
  ],
  cpp: [
    'void selectionSort(vector<int>& arr) {',
    '    int n = arr.size();',
    '    for (int i = 0; i < n - 1; ++i) {',
    '        int minIdx = i;',
    '        for (int j = i + 1; j < n; ++j) {',
    '            if (arr[j] < arr[minIdx]) minIdx = j;',
    '        }',
    '        if (minIdx != i) swap(arr[i], arr[minIdx]);',
    '    }',
    '}'
  ]
};

export function selectionSortTrace(input: number[]): Step[] {
  const a = input.length ? [...input] : [29, 10, 14, 37, 13];
  const out: Step[] = [], n = a.length;
  out.push({
    array: [...a], active: [], line: 1, type: 'init',
    message: `Begin Selection Sort on ${n} items. In each pass, we select the minimum unsorted item.`,
    vars: { n, status: 'Scanning for minimums' },
    narration: {
      english: `Selection Sort scans for the minimum element in each pass and places it at the front.`,
      hinglish: `Selection Sort har pass mein minimum element dhund kar aage place karta hai.`
    }
  });
  for (let i = 0; i < n - 1; i++) {
    let minIdx = i;
    for (let j = i + 1; j < n; j++) {
      out.push({
        array: [...a], active: [minIdx, j], sorted: Array.from({ length: i }, (_, k) => k), line: 5, type: 'compare',
        message: `Pass ${i + 1}: Compare current min arr[${minIdx}] (${a[minIdx]}) with arr[${j}] (${a[j]}).`,
        vars: { i, j, minIdx, currentMin: a[minIdx] },
        narration: {
          english: `Compare current minimum ${a[minIdx]} with ${a[j]}. ${a[j] < a[minIdx] ? `New minimum is ${a[j]}!` : `Minimum unchanged.`}`,
          hinglish: `Current minimum ${a[minIdx]} ko ${a[j]} se compare kar rahe hain. ${a[j] < a[minIdx] ? `Naya minimum mila ${a[j]}!` : `Minimum wahi raha.`}`
        }
      });
      if (a[j] < a[minIdx]) minIdx = j;
    }
    if (minIdx !== i) {
      [a[i], a[minIdx]] = [a[minIdx], a[i]];
      out.push({
        array: [...a], active: [i, minIdx], sorted: Array.from({ length: i + 1 }, (_, k) => k), line: 7, type: 'swap',
        message: `Swapped minimum ${a[i]} to index ${i}. Position ${i} is now permanently sorted.`,
        vars: { i, minIdx, placed: a[i] },
        narration: {
          english: `Swapped minimum element ${a[i]} to index ${i}.`,
          hinglish: `Minimum element ${a[i]} index ${i} par swap ho gaya.`
        }
      });
    }
  }
  out.push({
    array: [...a], active: [], sorted: Array.from({ length: n }, (_, k) => k), line: 9, type: 'done',
    message: `Selection Sort complete. Array is fully sorted.`,
    vars: { status: 'Complete', comparisons: `${(n * (n - 1)) / 2}` },
    narration: {
      english: `Selection Sort finished in O(n²) time.`,
      hinglish: `Selection Sort O(n²) time mein complete ho gaya.`
    }
  });
  return out;
}

// ============================================================
// INSERTION SORT
// ============================================================
export const insertionSortCode = [
  'function insertionSort(arr) {',
  '  for (let i = 1; i < arr.length; i++) {',
  '    const key = arr[i];',
  '    let j = i - 1;',
  '    while (j >= 0 && arr[j] > key) {',
  '      arr[j + 1] = arr[j]; // shift right',
  '      j--;',
  '    }',
  '    arr[j + 1] = key; // insert key',
  '  }',
  '}'
];

export const insertionSortCodeByLang = {
  typescript: insertionSortCode,
  python: [
    'def insertion_sort(arr):',
    '    for i in range(1, len(arr)):',
    '        key = arr[i]',
    '        j = i - 1',
    '        while j >= 0 and arr[j] > key:',
    '            arr[j + 1] = arr[j]',
    '            j -= 1',
    '        arr[j + 1] = key'
  ],
  cpp: [
    'void insertionSort(vector<int>& arr) {',
    '    for (int i = 1; i < arr.size(); ++i) {',
    '        int key = arr[i];',
    '        int j = i - 1;',
    '        while (j >= 0 && arr[j] > key) {',
    '            arr[j + 1] = arr[j];',
    '            j--;',
    '        }',
    '        arr[j + 1] = key;',
    '    }',
    '}'
  ]
};

export function insertionSortTrace(input: number[]): Step[] {
  const a = input.length ? [...input] : [12, 11, 13, 5, 6];
  const out: Step[] = [], n = a.length;
  out.push({
    array: [...a], active: [], line: 1, type: 'init',
    message: `Begin Insertion Sort. Leftmost element at index 0 is trivially sorted.`,
    vars: { n },
    narration: {
      english: `Insertion Sort grows a sorted sub-array on the left by inserting elements one-by-one.`,
      hinglish: `Insertion Sort left side se sorted array banata hai aur items ko insert karta jata hai.`
    }
  });
  for (let i = 1; i < n; i++) {
    const key = a[i];
    let j = i - 1;
    out.push({
      array: [...a], active: [i], line: 3, type: 'compare',
      message: `Extract key = ${key} at index ${i} to insert into sorted prefix.`,
      vars: { i, key },
      narration: {
        english: `Selected key ${key} at index ${i}. We shift larger elements right to make room.`,
        hinglish: `Key ${key} select kiya. Badi values ko right shift karenge.`
      }
    });
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      out.push({
        array: [...a], active: [j, j + 1], line: 6, type: 'swap',
        message: `${a[j]} > ${key}: Shift ${a[j]} right to index ${j + 1}.`,
        vars: { i, j, shifted: a[j], key },
        narration: {
          english: `Since ${a[j]} is larger than ${key}, shift it right.`,
          hinglish: `${a[j]} bada hai, isliye isse right shift karte hain.`
        }
      });
      j--;
    }
    a[j + 1] = key;
    out.push({
      array: [...a], active: [j + 1], line: 9, type: 'insert',
      message: `Inserted key ${key} into index ${j + 1}.`,
      vars: { i, insertedAt: j + 1, key },
      narration: {
        english: `Inserted key ${key} into position ${j + 1}. Sorted prefix extended.`,
        hinglish: `Key ${key} position ${j + 1} par insert ho gayi.`
      }
    });
  }
  out.push({
    array: [...a], active: [], sorted: Array.from({ length: n }, (_, k) => k), line: 10, type: 'done',
    message: `Insertion Sort complete.`,
    vars: { status: 'Sorted' },
    narration: {
      english: `Insertion Sort finished successfully.`,
      hinglish: `Insertion Sort complete ho gaya.`
    }
  });
  return out;
}

// ============================================================
// LINEAR SEARCH
// ============================================================
export const linearSearchCode = [
  'function linearSearch(arr, target) {',
  '  for (let i = 0; i < arr.length; i++) {',
  '    if (arr[i] === target) return i; // match found',
  '  }',
  '  return -1; // not found',
  '}'
];

export const linearSearchCodeByLang = {
  typescript: linearSearchCode,
  python: [
    'def linear_search(arr, target):',
    '    for i in range(len(arr)):',
    '        if arr[i] == target:',
    '            return i',
    '    return -1'
  ],
  cpp: [
    'int linearSearch(const vector<int>& arr, int target) {',
    '    for (int i = 0; i < arr.size(); ++i) {',
    '        if (arr[i] == target) return i;',
    '    }',
    '    return -1;',
    '}'
  ]
};

export function linearSearchTrace(input: number[], target = 16): Step[] {
  const a = input.length ? [...input] : [4, 9, 12, 16, 21, 28];
  const out: Step[] = [];
  out.push({
    array: a, active: [], line: 1, type: 'init',
    message: `Begin Linear Search for target = ${target}.`,
    vars: { target, n: a.length },
    narration: {
      english: `Linear Search checks elements sequentially from index 0 until a match is found.`,
      hinglish: `Linear Search sequential order mein index 0 se match dhundta hai.`
    }
  });
  for (let i = 0; i < a.length; i++) {
    if (a[i] === target) {
      out.push({
        array: a, active: [i], line: 3, type: 'found',
        message: `Match found! Element arr[${i}] = ${a[i]} equals target ${target}.`,
        vars: { i, foundVal: a[i], comparisons: i + 1 },
        narration: {
          english: `Target ${target} located at index ${i} after ${i + 1} comparisons!`,
          hinglish: `Target ${target} index ${i} par ${i + 1} steps mein mil gaya!`
        }
      });
      return out;
    }
    out.push({
      array: a, active: [i], line: 2, type: 'compare',
      message: `Index ${i}: arr[${i}] (${a[i]}) !== target (${target}). Continue scan.`,
      vars: { i, checkedVal: a[i], target },
      narration: {
        english: `Index ${i} value ${a[i]} does not match target ${target}.`,
        hinglish: `Index ${i} par value ${a[i]} hai jo match nahi karti.`
      }
    });
  }
  out.push({
    array: a, active: [], line: 5, type: 'done',
    message: `Target ${target} not found in array. Returns -1.`,
    vars: { result: -1 },
    narration: {
      english: `Linear Search completed. Target was not present.`,
      hinglish: `Linear Search complete. Target nahi mila.`
    }
  });
  return out;
}

// ============================================================
// TWO POINTERS (Sorted Array Pair Sum)
// ============================================================
export const twoPointersCode = [
  'function twoSumSorted(arr, target) {',
  '  let left = 0, right = arr.length - 1;',
  '  while (left < right) {',
  '    const sum = arr[left] + arr[right];',
  '    if (sum === target) return [left, right];',
  '    if (sum < target) left++; // sum too small',
  '    else right--; // sum too large',
  '  }',
  '  return [];',
  '}'
];

export const twoPointersCodeByLang = {
  typescript: twoPointersCode,
  python: [
    'def two_sum_sorted(arr, target):',
    '    left, right = 0, len(arr) - 1',
    '    while left < right:',
    '        s = arr[left] + arr[right]',
    '        if s == target: return [left, right]',
    '        elif s < target: left += 1',
    '        else: right -= 1',
    '    return []'
  ],
  cpp: [
    'vector<int> twoSumSorted(const vector<int>& arr, int target) {',
    '    int left = 0, right = arr.size() - 1;',
    '    while (left < right) {',
    '        int sum = arr[left] + arr[right];',
    '        if (sum == target) return {left, right};',
    '        if (sum < target) left++;',
    '        else right--;',
    '    }',
    '    return {};',
    '}'
  ]
};

export function twoPointersTrace(input: number[], target = 18): Step[] {
  const a = input.length ? [...input].sort((x, y) => x - y) : [2, 5, 8, 11, 13, 17];
  const out: Step[] = [];
  let left = 0, right = a.length - 1;
  out.push({
    array: a, active: [left, right], line: 2, type: 'init',
    message: `Initialize Two Pointers: Left = 0 (${a[left]}), Right = ${right} (${a[right]}). Target = ${target}.`,
    vars: { left, right, sum: a[left] + a[right], target },
    narration: {
      english: `Two Pointers start at opposite ends of the sorted array and contract inwards based on sum.`,
      hinglish: `Two Pointers dono ends se shuru hote hain aur sum ke hisab se pass aate hain.`
    }
  });
  while (left < right) {
    const sum = a[left] + a[right];
    if (sum === target) {
      out.push({
        array: a, active: [left, right], line: 5, type: 'found',
        message: `Match found! arr[${left}] (${a[left]}) + arr[${right}] (${a[right]}) = ${target}.`,
        vars: { left, right, sum, target },
        narration: {
          english: `Target pair found at indices ${left} and ${right}!`,
          hinglish: `Target sum pair mil gaya index ${left} aur ${right} par!`
        }
      });
      return out;
    }
    if (sum < target) {
      out.push({
        array: a, active: [left, right], line: 6, type: 'compare',
        message: `Sum (${a[left]} + ${a[right]} = ${sum}) < ${target}. Advance left pointer to increase sum.`,
        vars: { left, right, sum, action: 'left++' },
        narration: {
          english: `Sum ${sum} is too small. Move left pointer inwards to increase sum.`,
          hinglish: `Sum chhota hai. Left pointer aage badhayenge sum increase karne ke liye.`
        }
      });
      left++;
    } else {
      out.push({
        array: a, active: [left, right], line: 7, type: 'compare',
        message: `Sum (${a[left]} + ${a[right]} = ${sum}) > ${target}. Decrement right pointer to reduce sum.`,
        vars: { left, right, sum, action: 'right--' },
        narration: {
          english: `Sum ${sum} is too large. Move right pointer inwards to decrease sum.`,
          hinglish: `Sum bada hai. Right pointer piche layenge sum kam karne ke liye.`
        }
      });
      right--;
    }
  }
  return out;
}

// ============================================================
// PREFIX SUM
// ============================================================
export const prefixSumCode = [
  'function buildPrefixSum(arr) {',
  '  const prefix = new Array(arr.length + 1).fill(0);',
  '  for (let i = 0; i < arr.length; i++) {',
  '    prefix[i + 1] = prefix[i] + arr[i]; // cumulative sum',
  '  }',
  '  // Query range sum in O(1): prefix[right+1] - prefix[left]',
  '  return prefix;',
  '}'
];

export const prefixSumCodeByLang = {
  typescript: prefixSumCode,
  python: [
    'def build_prefix_sum(arr):',
    '    prefix = [0] * (len(arr) + 1)',
    '    for i in range(len(arr)):',
    '        prefix[i + 1] = prefix[i] + arr[i]',
    '    return prefix'
  ],
  cpp: [
    'vector<int> buildPrefixSum(const vector<int>& arr) {',
    '    vector<int> prefix(arr.size() + 1, 0);',
    '    for (int i = 0; i < arr.size(); ++i) {',
    '        prefix[i + 1] = prefix[i] + arr[i];',
    '    }',
    '    return prefix;',
    '}'
  ]
};

export function prefixSumTrace(input: number[]): Step[] {
  const a = input.length ? [...input] : [3, 1, 4, 2, 5];
  const prefix: number[] = [0];
  const out: Step[] = [];
  out.push({
    array: a, active: [], line: 2, type: 'init',
    message: `Initialize Prefix Sum array with P[0] = 0.`,
    vars: { 'P[0]': 0, n: a.length },
    narration: {
      english: `We initialize the prefix sum with 0 to enable clean 1-indexed range subtractions.`,
      hinglish: `Prefix sum shuru karte hain 0 se taaki range subtraction simple ho.`
    }
  });
  for (let i = 0; i < a.length; i++) {
    const nextVal = prefix[i] + a[i];
    prefix.push(nextVal);
    out.push({
      array: [...prefix.slice(1)], active: [i], line: 4, type: 'window',
      message: `P[${i + 1}] = P[${i}] + arr[${i}] (${prefix[i]} + ${a[i]} = ${nextVal}).`,
      vars: { index: i, added: a[i], cumulative: nextVal },
      narration: {
        english: `Adding ${a[i]} yields prefix sum ${nextVal} at position ${i + 1}.`,
        hinglish: `${a[i]} add karke naya cumulative sum ${nextVal} ho gaya.`
      }
    });
  }
  const qLeft = 1, qRight = 3;
  const rangeSum = prefix[qRight + 1] - prefix[qLeft];
  out.push({
    array: [...prefix.slice(1)], active: [qLeft, qRight], line: 6, type: 'done',
    message: `O(1) Range Query: sumRange(${qLeft}, ${qRight}) = P[${qRight + 1}] - P[${qLeft}] = ${prefix[qRight + 1]} - ${prefix[qLeft]} = ${rangeSum}.`,
    vars: { range: `[${qLeft}..${qRight}]`, sum: rangeSum, time: 'O(1)' },
    narration: {
      english: `Any range sum query now resolves in instantaneous O(1) time by subtracting two prefix values!`,
      hinglish: `Kisi bhi range ka sum do prefix values subtract karke O(1) time mein mil jata hai!`
    }
  });
  return out;
}

// ============================================================
// STACK OPERATIONS (LIFO)
// ============================================================
export const stackCode = [
  'class Stack {',
  '  push(val) { this.items.push(val); }',
  '  pop() { return this.items.pop(); }',
  '  peek() { return this.items[this.items.length - 1]; }',
  '}'
];

export const stackCodeByLang = {
  typescript: stackCode,
  python: [
    'class Stack:',
    '    def push(self, val): self.items.append(val)',
    '    def pop(self): return self.items.pop()',
    '    def peek(self): return self.items[-1]'
  ],
  cpp: [
    'stack<int> s;',
    's.push(val);',
    's.pop();',
    'int top = s.top();'
  ]
};

export function stackTrace(input: number[]): Step[] {
  const nums = input.length ? input.slice(0, 5) : [10, 25, 40, 55];
  const stack: number[] = [];
  const out: Step[] = [];
  out.push({
    array: [], active: [], line: 1, type: 'init',
    message: `Initialize empty Stack (LIFO: Last-In, First-Out).`,
    vars: { size: 0, top: 'null' },
    narration: {
      english: `A Stack follows Last-In, First-Out: the last item pushed is the first one popped.`,
      hinglish: `Stack Last-In, First-Out rule follow karta hai.`
    }
  });
  for (let i = 0; i < nums.length; i++) {
    stack.push(nums[i]);
    out.push({
      array: [...stack], active: [stack.length - 1], line: 2, type: 'insert',
      message: `PUSH(${nums[i]}): Inserted on top of stack. Current size = ${stack.length}.`,
      vars: { pushed: nums[i], top: nums[i], size: stack.length },
      narration: {
        english: `Pushed ${nums[i]} onto the stack. Top pointer points to ${nums[i]}.`,
        hinglish: `${nums[i]} ko stack par push kiya. Ab top par ${nums[i]} hai.`
      }
    });
  }
  const popped = stack.pop();
  out.push({
    array: [...stack], active: [stack.length - 1], line: 3, type: 'delete',
    message: `POP(): Removed top element (${popped}). New top = ${stack[stack.length - 1] ?? 'empty'}.`,
    vars: { popped: popped ?? 'null', newTop: stack[stack.length - 1] ?? 'empty', size: stack.length },
    narration: {
      english: `Popped ${popped} from the top of the stack.`,
      hinglish: `Top se ${popped} pop ho gaya.`
    }
  });
  return out;
}

// ============================================================
// QUEUE OPERATIONS (FIFO)
// ============================================================
export const queueCode = [
  'class Queue {',
  '  enqueue(val) { this.items.push(val); }',
  '  dequeue() { return this.items.shift(); }',
  '  front() { return this.items[0]; }',
  '}'
];

export const queueCodeByLang = {
  typescript: queueCode,
  python: [
    'from collections import deque',
    'q = deque()',
    'q.append(val)  # enqueue',
    'q.popleft()    # dequeue'
  ],
  cpp: [
    'queue<int> q;',
    'q.push(val); // enqueue',
    'q.pop();     // dequeue',
    'int front = q.front();'
  ]
};

export function queueTrace(input: number[]): Step[] {
  const nums = input.length ? input.slice(0, 5) : [10, 20, 30, 40];
  const q: number[] = [];
  const out: Step[] = [];
  out.push({
    array: [], active: [], line: 1, type: 'init',
    message: `Initialize empty Queue (FIFO: First-In, First-Out).`,
    vars: { size: 0, front: 'null' },
    narration: {
      english: `A Queue enforces First-In, First-Out order: elements join at rear and leave at front.`,
      hinglish: `Queue First-In, First-Out follow karta hai: naye items rear se judte hain aur front se nikalte hain.`
    }
  });
  for (let i = 0; i < nums.length; i++) {
    q.push(nums[i]);
    out.push({
      array: [...q], active: [q.length - 1], line: 2, type: 'insert',
      message: `ENQUEUE(${nums[i]}): Appended to rear of queue. Front is ${q[0]}.`,
      vars: { enqueued: nums[i], front: q[0], rear: nums[i], size: q.length },
      narration: {
        english: `Enqueued ${nums[i]} at the rear. Front item remains ${q[0]}.`,
        hinglish: `${nums[i]} rear par enqueue hua. Front par abhi bhi ${q[0]} hai.`
      }
    });
  }
  const dequeued = q.shift();
  out.push({
    array: [...q], active: [0], line: 3, type: 'delete',
    message: `DEQUEUE(): Removed front element (${dequeued}). New front = ${q[0] ?? 'empty'}.`,
    vars: { dequeued: dequeued ?? 'null', newFront: q[0] ?? 'empty', size: q.length },
    narration: {
      english: `Dequeued ${dequeued} from front of queue.`,
      hinglish: `Front se ${dequeued} dequeue ho gaya.`
    }
  });
  return out;
}

// ============================================================
// BREADTH-FIRST SEARCH (BFS Graph Traversal)
// ============================================================
export const bfsCode = [
  'function bfs(graph, start) {',
  '  const visited = new Set([start]);',
  '  const queue = [start];',
  '  while (queue.length > 0) {',
  '    const node = queue.shift(); // level pop',
  '    for (const neighbor of graph[node]) {',
  '      if (!visited.has(neighbor)) {',
  '        visited.add(neighbor); queue.push(neighbor);',
  '      }',
  '    }',
  '  }',
  '}'
];

export const bfsCodeByLang = {
  typescript: bfsCode,
  python: [
    'def bfs(graph, start):',
    '    visited = {start}',
    '    queue = deque([start])',
    '    while queue:',
    '        node = queue.popleft()',
    '        for neighbor in graph[node]:',
    '            if neighbor not in visited:',
    '                visited.add(neighbor)',
    '                queue.append(neighbor)'
  ],
  cpp: [
    'void bfs(const vector<vector<int>>& graph, int start) {',
    '    vector<bool> visited(graph.size(), false);',
    '    queue<int> q;',
    '    visited[start] = true; q.push(start);',
    '    while (!q.empty()) {',
    '        int u = q.front(); q.pop();',
    '        for (int v : graph[u]) {',
    '            if (!visited[v]) { visited[v] = true; q.push(v); }',
    '        }',
    '    }',
    '}'
  ]
};

export function bfsTrace(): Step[] {
  return [
    {
      array: [1, 2, 3, 4], active: [0], line: 2, type: 'init',
      message: 'BFS initialized. Enqueue start node A into queue [A]. Visited: {A}.',
      vars: { current: 'A', queue: '["A"]', visited: '["A"]' },
      graphState: {
        nodes: [
          { id: 'A', dist: '0', visited: true, current: true },
          { id: 'B', dist: '—', visited: false },
          { id: 'C', dist: '—', visited: false },
          { id: 'D', dist: '—', visited: false },
        ]
      },
      narration: {
        english: 'BFS starts at node A. We add A to the queue and mark it visited.',
        hinglish: 'BFS node A se shuru hua. A ko queue mein daal kar visited mark kiya.'
      }
    },
    {
      array: [1, 2, 3, 4], active: [1, 2], line: 7, type: 'visit',
      message: 'Pop A. Explore adjacent neighbors B and C. Enqueue B and C. Queue: [B, C].',
      vars: { popped: 'A', queue: '["B", "C"]', visited: '["A", "B", "C"]' },
      graphState: {
        nodes: [
          { id: 'A', dist: '0', visited: true },
          { id: 'B', dist: '1', visited: true, current: true },
          { id: 'C', dist: '1', visited: true },
          { id: 'D', dist: '—', visited: false },
        ],
        activeEdge: ['A', 'B']
      },
      narration: {
        english: 'A explores its neighbors B and C, advancing one level in the graph.',
        hinglish: 'A ke neighbors B aur C ek level par explore ho gaye.'
      }
    },
    {
      array: [1, 2, 3, 4], active: [3], line: 8, type: 'visit',
      message: 'Pop B, explore neighbor D. Enqueue D. Queue: [C, D].',
      vars: { popped: 'B', queue: '["C", "D"]', visited: '["A", "B", "C", "D"]' },
      graphState: {
        nodes: [
          { id: 'A', dist: '0', visited: true },
          { id: 'B', dist: '1', visited: true },
          { id: 'C', dist: '1', visited: true },
          { id: 'D', dist: '2', visited: true, current: true },
        ],
        activeEdge: ['B', 'D']
      },
      narration: {
        english: 'B visits neighbor D at distance 2. D is marked visited.',
        hinglish: 'B ne D ko visit kiya. D ab visited set mein shamil hai.'
      }
    },
    {
      array: [1, 2, 3, 4], active: [], line: 11, type: 'done',
      message: 'Queue empty. BFS complete! Traversal order: A → B → C → D.',
      vars: { status: 'All nodes visited', time: 'O(V + E)' },
      graphState: {
        nodes: [
          { id: 'A', dist: '0', visited: true },
          { id: 'B', dist: '1', visited: true },
          { id: 'C', dist: '1', visited: true },
          { id: 'D', dist: '2', visited: true },
        ]
      },
      narration: {
        english: 'BFS traversal complete. Every node was visited in level-order.',
        hinglish: 'BFS traversal complete hua level-by-level order mein.'
      }
    }
  ];
}

// ============================================================
// DEPTH-FIRST SEARCH (DFS Graph Traversal)
// ============================================================
export const dfsCode = [
  'function dfs(node, visited, graph) {',
  '  visited.add(node);',
  '  for (const neighbor of graph[node]) {',
  '    if (!visited.has(neighbor)) {',
  '      dfs(neighbor, visited, graph); // recurse deep',
  '    }',
  '  }',
  '}'
];

export const dfsCodeByLang = {
  typescript: dfsCode,
  python: [
    'def dfs(node, visited, graph):',
    '    visited.add(node)',
    '    for neighbor in graph[node]:',
    '        if neighbor not in visited:',
    '            dfs(neighbor, visited, graph)'
  ],
  cpp: [
    'void dfs(int u, vector<bool>& visited, const vector<vector<int>>& graph) {',
    '    visited[u] = true;',
    '    for (int v : graph[u]) {',
    '        if (!visited[v]) dfs(v, visited, graph);',
    '    }',
    '}'
  ]
};

export function dfsTrace(): Step[] {
  return [
    {
      array: [1, 2, 3, 4], active: [0], line: 2, type: 'init',
      message: 'DFS start at root node A. Push dfs(A) onto call stack.',
      vars: { current: 'A', stack: '["A"]' },
      graphState: {
        nodes: [
          { id: 'A', dist: 'visited', visited: true, current: true },
          { id: 'B', dist: 'unvisited', visited: false },
          { id: 'C', dist: 'unvisited', visited: false },
          { id: 'D', dist: 'unvisited', visited: false },
        ]
      },
      narration: {
        english: 'DFS begins at node A. We dive deep along the first branch.',
        hinglish: 'DFS node A se shuru hota hai aur pehle branch ki gehrai mein jata hai.'
      }
    },
    {
      array: [1, 2, 3, 4], active: [1], line: 5, type: 'visit',
      message: 'Recurse deep from A to B: call dfs(B). Stack: [A, B].',
      vars: { current: 'B', stack: '["A", "B"]' },
      graphState: {
        nodes: [
          { id: 'A', dist: 'visited', visited: true },
          { id: 'B', dist: 'visited', visited: true, current: true },
          { id: 'C', dist: 'unvisited', visited: false },
          { id: 'D', dist: 'unvisited', visited: false },
        ],
        activeEdge: ['A', 'B']
      },
      narration: {
        english: 'Recursing from A to B. B is pushed onto the recursion call stack.',
        hinglish: 'A se B par deep call hui. B stack par add hua.'
      }
    },
    {
      array: [1, 2, 3, 4], active: [3], line: 5, type: 'visit',
      message: 'Recurse deep from B to D: call dfs(D). Stack: [A, B, D]. D has no unvisited neighbors.',
      vars: { current: 'D', stack: '["A", "B", "D"]' },
      graphState: {
        nodes: [
          { id: 'A', dist: 'visited', visited: true },
          { id: 'B', dist: 'visited', visited: true },
          { id: 'C', dist: 'unvisited', visited: false },
          { id: 'D', dist: 'visited', visited: true, current: true },
        ],
        activeEdge: ['B', 'D']
      },
      narration: {
        english: 'From B we plunge into D. Node D is a leaf with no unvisited edges: time to backtrack.',
        hinglish: 'B se D par gaye. D ke baad koi naya rasta nahi hai, ab backtrack karenge.'
      }
    },
    {
      array: [1, 2, 3, 4], active: [2], line: 5, type: 'done',
      message: 'Backtrack to A, then branch to C: call dfs(C). DFS complete! Order: A → B → D → C.',
      vars: { current: 'C', stack: '["A", "C"]' },
      graphState: {
        nodes: [
          { id: 'A', dist: 'done', visited: true },
          { id: 'B', dist: 'done', visited: true },
          { id: 'C', dist: 'done', visited: true, current: true },
          { id: 'D', dist: 'done', visited: true },
        ],
        activeEdge: ['A', 'C']
      },
      narration: {
        english: 'Backtracked to A and explored branch C. DFS successfully finished!',
        hinglish: 'Backtrack karke C ko visit kiya. DFS complete ho gaya!'
      }
    }
  ];
}

// ============================================================
// ALGORITHM REGISTRY
// ============================================================
export type AlgorithmId =
  | 'binary'
  | 'linear_search'
  | 'bubble'
  | 'selection_sort'
  | 'insertion_sort'
  | 'sliding_window'
  | 'two_pointers'
  | 'prefix_sum'
  | 'bst'
  | 'linked_list'
  | 'stack'
  | 'queue'
  | 'recursion'
  | 'dp'
  | 'bfs'
  | 'dfs'
  | 'dijkstra'
  | 'two_sum';

export interface AlgorithmDef {
  id: AlgorithmId;
  name: string;
  category: string;
  code: string[];
  codeByLang?: {
    typescript: string[];
    python: string[];
    cpp: string[];
  };
  trace: (input: number[], target?: number) => Step[];
  needsTarget?: boolean;
  complexity: { time: string; space: string; best?: string; worst?: string };
  description: string;
}

export const algorithms: Record<AlgorithmId, AlgorithmDef> = {
  binary: {
    id: 'binary', name: 'Binary Search', category: 'Searching', code: binaryCode,
    codeByLang: binaryCodeByLang,
    trace: (input, target = 23) => binaryTrace(input, target), needsTarget: true,
    complexity: { time: 'O(log n)', space: 'O(1)', best: 'O(1)', worst: 'O(log n)' },
    description: 'Halves the sorted search space at each probe. Discards half without scanning.'
  },
  linear_search: {
    id: 'linear_search', name: 'Linear Search', category: 'Searching', code: linearSearchCode,
    codeByLang: linearSearchCodeByLang,
    trace: (input, target = 16) => linearSearchTrace(input, target), needsTarget: true,
    complexity: { time: 'O(n)', space: 'O(1)', best: 'O(1)', worst: 'O(n)' },
    description: 'Scans each element sequentially from left to right until target is found.'
  },
  bubble: {
    id: 'bubble', name: 'Bubble Sort', category: 'Sorting', code: bubbleCode,
    codeByLang: bubbleCodeByLang,
    trace: (input) => bubbleTrace(input),
    complexity: { time: 'O(n²)', space: 'O(1)', best: 'O(n)', worst: 'O(n²)' },
    description: 'Repeatedly compares adjacent items and bubbles larger items toward the end.'
  },
  selection_sort: {
    id: 'selection_sort', name: 'Selection Sort', category: 'Sorting', code: selectionSortCode,
    codeByLang: selectionSortCodeByLang,
    trace: (input) => selectionSortTrace(input),
    complexity: { time: 'O(n²)', space: 'O(1)', best: 'O(n²)', worst: 'O(n²)' },
    description: 'Finds the minimum item from the unsorted subarray and places it at the front.'
  },
  insertion_sort: {
    id: 'insertion_sort', name: 'Insertion Sort', category: 'Sorting', code: insertionSortCode,
    codeByLang: insertionSortCodeByLang,
    trace: (input) => insertionSortTrace(input),
    complexity: { time: 'O(n²)', space: 'O(1)', best: 'O(n)', worst: 'O(n²)' },
    description: 'Inserts each element into its proper position within a sorted sub-array.'
  },
  sliding_window: {
    id: 'sliding_window', name: 'Sliding Window', category: 'Patterns', code: slidingWindowCode,
    codeByLang: slidingWindowCodeByLang,
    trace: (input, target = 3) => slidingWindowTrace(input, target), needsTarget: true,
    complexity: { time: 'O(n)', space: 'O(1)', best: 'O(n)', worst: 'O(n)' },
    description: 'Maintains a running subarray window of size K to avoid redundant recomputations.'
  },
  two_pointers: {
    id: 'two_pointers', name: 'Two Pointers (Pair Sum)', category: 'Patterns', code: twoPointersCode,
    codeByLang: twoPointersCodeByLang,
    trace: (input, target = 18) => twoPointersTrace(input, target), needsTarget: true,
    complexity: { time: 'O(n)', space: 'O(1)', best: 'O(1)', worst: 'O(n)' },
    description: 'Opposite-end pointers inward scan on sorted data to find target sum in linear time.'
  },
  prefix_sum: {
    id: 'prefix_sum', name: 'Prefix Sum Array', category: 'Patterns', code: prefixSumCode,
    codeByLang: prefixSumCodeByLang,
    trace: (input) => prefixSumTrace(input),
    complexity: { time: 'O(1) query', space: 'O(n)', best: 'O(1)', worst: 'O(1)' },
    description: 'Precomputes cumulative running sums to answer any subarray sum query in O(1).'
  },
  bst: {
    id: 'bst', name: 'Binary Search Tree (BST)', category: 'Trees', code: bstCode,
    codeByLang: bstCodeByLang,
    trace: (input, target = 18) => bstTrace(target), needsTarget: true,
    complexity: { time: 'O(log n)', space: 'O(1)', best: 'O(1)', worst: 'O(n)' },
    description: 'Leverages left < root < right tree invariant to discard entire branches.'
  },
  linked_list: {
    id: 'linked_list', name: 'Linked List Reversal', category: 'Data Structures', code: linkedListCode,
    trace: (input) => linkedListTrace(input),
    complexity: { time: 'O(n)', space: 'O(1)', best: 'O(n)', worst: 'O(n)' },
    description: 'Reverses node pointers iteratively using prev, curr, and next references.'
  },
  stack: {
    id: 'stack', name: 'Stack Operations (LIFO)', category: 'Data Structures', code: stackCode,
    codeByLang: stackCodeByLang,
    trace: (input) => stackTrace(input),
    complexity: { time: 'O(1)', space: 'O(n)', best: 'O(1)', worst: 'O(1)' },
    description: 'Last-In First-Out data structure supporting instant push and pop operations.'
  },
  queue: {
    id: 'queue', name: 'Queue Operations (FIFO)', category: 'Data Structures', code: queueCode,
    codeByLang: queueCodeByLang,
    trace: (input) => queueTrace(input),
    complexity: { time: 'O(1)', space: 'O(n)', best: 'O(1)', worst: 'O(1)' },
    description: 'First-In First-Out structure where items enqueue at rear and dequeue at front.'
  },
  recursion: {
    id: 'recursion', name: 'Recursion & Call Stack', category: 'Problem Solving', code: recursionCode,
    trace: (input) => recursionTrace(input[0] || 4),
    complexity: { time: 'O(n)', space: 'O(n)', best: 'O(n)', worst: 'O(n)' },
    description: 'Traces stack frame creation, base cases, and return value unwinding.'
  },
  dp: {
    id: 'dp', name: 'Dynamic Programming (Tabulation)', category: 'Problem Solving', code: dpCode,
    trace: (input) => dpFibTrace(input[0] && input[0] >= 3 ? input[0] : 6),
    complexity: { time: 'O(n)', space: 'O(n)', best: 'O(n)', worst: 'O(n)' },
    description: 'Fills dependency cells to eliminate exponential duplicate recursion.'
  },
  bfs: {
    id: 'bfs', name: 'Breadth-First Search (BFS)', category: 'Graphs', code: bfsCode,
    codeByLang: bfsCodeByLang,
    trace: () => bfsTrace(),
    complexity: { time: 'O(V + E)', space: 'O(V)', best: 'O(V)', worst: 'O(V + E)' },
    description: 'Level-order graph exploration using a queue to find unweighted shortest paths.'
  },
  dfs: {
    id: 'dfs', name: 'Depth-First Search (DFS)', category: 'Graphs', code: dfsCode,
    codeByLang: dfsCodeByLang,
    trace: () => dfsTrace(),
    complexity: { time: 'O(V + E)', space: 'O(V)', best: 'O(V)', worst: 'O(V + E)' },
    description: 'Explores as deep as possible along each branch before backtracking.'
  },
  dijkstra: {
    id: 'dijkstra', name: "Dijkstra's Shortest Path", category: 'Graphs', code: dijkstraCode,
    trace: () => dijkstraTrace(),
    complexity: { time: 'O((V + E) log V)', space: 'O(V)', best: 'O(E log V)', worst: 'O((V + E) log V)' },
    description: 'Greedily extracts minimum tentative distance node and relaxes adjacent edges.'
  },
  two_sum: {
    id: 'two_sum', name: 'Two Sum (Hash Map Optimization)', category: 'Optimization', code: twoSumCode,
    trace: (input, target = 9) => twoSumTrace(input, target), needsTarget: true,
    complexity: { time: 'O(n)', space: 'O(n)', best: 'O(1)', worst: 'O(n)' },
    description: 'Trades O(n) memory to avoid O(n²) nested loop searches.'
  }
};

export const algorithmList = Object.values(algorithms);
export const algorithmsByCategory = algorithmList.reduce<Record<string, AlgorithmDef[]>>((acc, alg) => {
  (acc[alg.category] = acc[alg.category] || []).push(alg);
  return acc;
}, {});
