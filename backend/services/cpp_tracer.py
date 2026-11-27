import re
from typing import Any, Dict, List, Optional


def _strip_comments_and_strings(code: str) -> str:
    """Remove // and /* */ comments and string literals so keywords inside them
    (e.g. a commented-out `swap(`) cannot make unrelated code look like an idiom."""
    code = re.sub(r'/\*.*?\*/', ' ', code, flags=re.S)
    code = re.sub(r'//[^\n]*', ' ', code)
    code = re.sub(r'"(?:\\.|[^"\\])*"', '""', code)
    return code


def _compact(code: str) -> str:
    return re.sub(r'\s+', '', code).lower()


# Strict structural checks. The simulator below models ONE canonical, ascending
# version of each algorithm. If the learner's code differs (flipped comparison,
# missing swap, `left < right`, ...) we must NOT replay the canonical algorithm as
# if it were their code, so we return None and let the caller label the result.
def _is_ascending_bubble(c: str) -> bool:
    m = re.search(r'if\(\w+\[j\]>\w+\[j\+1\]\)|if\(\w+\[j\+1\]<\w+\[j\]\)', c)
    return bool(m) and 'swap(' in c[m.end():m.end() + 40]


def _is_min_selection(c: str) -> bool:
    return bool(re.search(r'if\(\w+\[j\]<\w+\[(?:minidx|min_idx)\]\)', c)
                and re.search(r'(?:minidx|min_idx)=j', c) and 'swap(' in c)


def _is_standard_binary(c: str) -> bool:
    return bool(re.search(r'while\((?:left|low|l)<=(?:right|high|r)\)', c)
                and re.search(r'==target|target==', c)
                and ('mid+1' in c) and ('mid-1' in c))


def _parse_array(code: str, input_data: Optional[str]) -> List[int]:
    nums: List[int] = []
    if input_data:
        nums = [int(x) for x in re.findall(r'-?\d+', input_data)]
    if not nums:
        m = re.search(r'(?:vector\s*<\s*int\s*>|int\s+\w+\s*\[.*?\])[^=]*=\s*\{([^}]+)\}', code, re.S)
        if m:
            nums = [int(x) for x in re.findall(r'-?\d+', m.group(1))]
    return (nums or [8, 3, 7, 2, 5, 1])[:16]


def _line(lines: List[str], patterns: List[str], default: int) -> int:
    for i, text in enumerate(lines, 1):
        low = text.lower()
        if any(p.lower() in low for p in patterns):
            return i
    return max(1, min(len(lines), default))


def trace_cpp_code(code: str, input_data: Optional[str] = None, target: Optional[int] = None,
                   algorithm_name: Optional[str] = None, max_steps: int = 36) -> Optional[Dict[str, Any]]:
    """Deterministic educational tracer for common placement-style C++ array/vector DSA.

    This intentionally does not claim to execute arbitrary C++. It recognizes common
    sorting/searching idioms and emits a deterministic trace from the supplied input.
    Unsupported code returns None so the normal AI/local fallback can handle it.
    """
    raw = (code or '').strip()
    if not raw:
        return None
    lines = [x.rstrip() for x in raw.splitlines()]
    stripped = _strip_comments_and_strings(raw)
    low = stripped.lower()
    c = _compact(stripped)
    arr = _parse_array(raw, input_data)
    steps: List[Dict[str, Any]] = []

    def add(line: int, typ: str, a: List[int], active: List[int], vars_: Dict[str, Any], msg: str,
            changed: Optional[Dict[str, Any]] = None, condition: Optional[Dict[str, Any]] = None,
            dimmed: Optional[List[int]] = None):
        if len(steps) >= max_steps:
            return
        steps.append({
            'step': len(steps) + 1, 'line': line, 'type': typ, 'array': list(a), 'active': active,
            'dimmed': dimmed, 'vars': vars_, 'changed_vars': changed or {}, 'condition': condition,
            'message': msg,
            'narration': {'english': msg, 'hinglish': f'C++ step: {msg}'}
        })

    # Selection-sort family.
    if ('minidx' in low or 'min_idx' in low) and ('swap(' in low or 'std::swap' in low):
        if not _is_min_selection(c):
            return None
        a = list(arr); n = len(a)
        cmp_line = _line(lines, ['if', 'minidx', 'min_idx'], 5); swap_line = _line(lines, ['swap('], cmp_line + 1)
        add(1, 'init', a, [], {'n': n}, f'Initialize the C++ array/vector with {n} values.')
        for i in range(max(0, n - 1)):
            m = i
            for j in range(i + 1, n):
                cond = a[j] < a[m]
                add(cmp_line, 'compare', a, [m, j], {'i': i, 'j': j, 'minIdx': m},
                    f'Compare candidate {a[j]} with current minimum {a[m]}: {str(cond).lower()}.',
                    condition={'expression': 'arr[j] < arr[minIdx]', 'result': cond})
                if cond: m = j
                if len(steps) >= max_steps - 2: break
            if m != i and len(steps) < max_steps - 1:
                old_i, old_m = a[i], a[m]; a[i], a[m] = a[m], a[i]
                add(swap_line, 'swap', a, [i, m], {'i': i, 'minIdx': m}, f'Place minimum {old_m} at index {i}; swap with {old_i}.')
            if len(steps) >= max_steps - 1: break
        add(_line(lines, ['return'], len(lines)), 'done', a, [], {'n': n}, 'C++ selection-sort trace complete.')
        title = algorithm_name if algorithm_name and algorithm_name != 'AI Custom Code' else 'C++ Selection Sort Trace'
    # Bubble-sort family: deterministic simulation when adjacent compare + swap idiom is present.
    elif ('swap(' in low or 'std::swap' in low) and re.search(r'\[\s*j\s*\+\s*1\s*\]', stripped):
        if not _is_ascending_bubble(c):
            return None
        a = list(arr); n = len(a)
        cmp_line = _line(lines, ['if', 'arr[j]', 'a[j]', 'nums[j]'], 4)
        swap_line = _line(lines, ['swap('], cmp_line + 1)
        add(1, 'init', a, [], {'n': n}, f'Initialize the C++ array/vector with {n} values.')
        for i in range(n):
            swapped = False
            for j in range(n - i - 1):
                cond = a[j] > a[j + 1]
                add(cmp_line, 'compare', a, [j, j + 1], {'i': i, 'j': j},
                    f'Compare {a[j]} and {a[j + 1]}: condition is {str(cond).lower()}.',
                    condition={'expression': 'arr[j] > arr[j + 1]', 'result': cond})
                if cond:
                    before = [a[j], a[j + 1]]
                    a[j], a[j + 1] = a[j + 1], a[j]
                    add(swap_line, 'swap', a, [j, j + 1], {'i': i, 'j': j},
                        f'Swap indices {j} and {j + 1}: {before[0]} ↔ {before[1]}.')
                    swapped = True
                if len(steps) >= max_steps - 1: break
            if not swapped or len(steps) >= max_steps - 1: break
        add(_line(lines, ['return'], len(lines)), 'done', a, [], {'n': n}, 'C++ sorting trace complete.')
        title = algorithm_name if algorithm_name and algorithm_name != 'AI Custom Code' else 'C++ Bubble Sort Trace'
    # Binary search family.
    elif ('mid' in low and ('left' in low or 'low' in low) and ('right' in low or 'high' in low)):
        if not _is_standard_binary(c):
            return None
        a = sorted(arr); t = target if target is not None else a[len(a)//2]
        l, r = 0, len(a)-1
        mid_line = _line(lines, ['mid'], 3); cmp_line = _line(lines, ['==', 'target'], mid_line + 1)
        move_l = _line(lines, ['mid + 1', 'mid+1'], cmp_line + 1); move_r = _line(lines, ['mid - 1', 'mid-1'], cmp_line + 1)
        add(1, 'init', a, [], {'left': l, 'right': r, 'target': t}, f'Start C++ binary search for target {t}.')
        while l <= r and len(steps) < max_steps - 1:
            m = l + (r-l)//2
            add(mid_line, 'compare', a, [m], {'left': l, 'mid': m, 'right': r, 'target': t},
                f'Inspect middle index {m}: value {a[m]} versus target {t}.',
                condition={'expression': 'arr[mid] == target', 'result': a[m] == t},
                dimmed=[x for x in range(len(a)) if x < l or x > r])
            if a[m] == t:
                add(cmp_line, 'found', a, [m], {'left': l, 'mid': m, 'right': r, 'target': t}, f'Target {t} found at index {m}.'); break
            if a[m] < t:
                old=l; l=m+1
                add(move_l, 'eliminate', a, [m], {'left': l, 'mid': m, 'right': r, 'target': t},
                    f'Move left from {old} to {l}; eliminate the left half.', changed={'left': {'from': old, 'to': l}}, dimmed=list(range(0,l)))
            else:
                old=r; r=m-1
                add(move_r, 'eliminate', a, [m], {'left': l, 'mid': m, 'right': r, 'target': t},
                    f'Move right from {old} to {r}; eliminate the right half.', changed={'right': {'from': old, 'to': r}}, dimmed=list(range(r+1,len(a))))
        if not steps or steps[-1]['type'] != 'found': add(len(lines), 'done', a, [], {'left': l, 'right': r, 'target': t}, 'Binary search finished.')
        title = algorithm_name if algorithm_name and algorithm_name != 'AI Custom Code' else 'C++ Binary Search Trace'
    else:
        return None

    return {
        'algorithm_name': title, 'language': 'cpp', 'code_lines': lines,
        'complexity': {'time': 'Deterministically traced', 'space': 'Input-dependent'},
        'explanation_summary': 'Simulation of the recognised C++ algorithm pattern (your code matched its structure). Your C++ was NOT executed, so this does not prove it is correct.',
        'trace_notice': 'Simulated from a recognised pattern - your C++ was not executed.',
        'steps': steps,
    }
