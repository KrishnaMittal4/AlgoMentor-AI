'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, Bug, CheckCircle2, Eye, FastForward, Loader2,
  Play, RotateCcw, Search, StepBack, StepForward, Terminal, Volume2, VolumeX
} from 'lucide-react';
import { api, ApiError } from '../../../lib/api';
import { normalizeTrace } from '../../../lib/trace-events';
import { loadExecutionSession, saveExecutionSession } from '../../../lib/execution-session';
import { learningStore } from '../../../lib/learningStore';
import { speakText, cancelNarration } from '../../../lib/voice';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type Step = {
  step: number;
  line: number;
  type: string;
  array: (number | null)[];
  vars: Record<string, unknown>;
  changed_vars?: Record<string, unknown>;
  pointers?: Record<string, number | string>;
  read?: { target?: string; index?: number; value?: unknown };
  write?: { target?: string; index?: number; value?: unknown };
  condition?: { expression?: string; result?: boolean };
  warning?: string;
  socratic_hint?: string;
  explanation?: { what?: string; why?: string; code?: string; concept?: string };
  message: string;
  stdout_upto?: number;
};

type Trace = {
  algorithm_name: string;
  language: string;
  code_lines: string[];
  steps: Step[];
  provider_used: string;
  explanation_summary: string;
  trace_mode?: string;
  trace_badge?: string;
  trace_badge_description?: string;
  trace_exactness?: string;
  terminated?: boolean;
  trace_notice?: string | null;
  stdout?: string[];
  runtime_ms?: number | null;
  operations_summary?: Record<string, number>;
  warnings?: string[];
  verified?: boolean;
};

type Finding = {
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  step?: number;
  line?: number;
};

const CPP = `#include <vector>
using namespace std;
int buggySearch(vector<int>& arr, int target){
  int left=0, right=arr.size()-1;
  while(left < right){
    int mid=left+(right-left)/2;
    if(arr[mid]==target) return mid;
    if(arr[mid] < target) left = mid; // BUG: can stop progressing
    else right = mid-1;
  }
  return -1;
}`;

const PY = `def buggy_search(arr, target=31):
    left, right = 0, len(arr) - 1
    while left < right:
        mid = (left + right) // 2
        print("checking mid:", mid, "val:", arr[mid])
        if arr[mid] == target:
            return mid
        if arr[mid] < target:
            left = mid
        else:
            right = mid - 1
    return -1`;

const JAVA = `import java.util.*;
class BuggySearch {
    public static int search(int[] arr, int target) {
        int left = 0, right = arr.length - 1;
        while (left < right) {
            int mid = (left + right) / 2;
            if (arr[mid] == target) return mid;
            if (arr[mid] < target) left = mid; // BUG: search space does not shrink
            else right = mid - 1;
        }
        return -1;
    }
}`;

function analyze(trace: Trace, code: string): Finding[] {
  const f: Finding[] = [];
  const seen = new Map<string, Step>();
  for (const s of trace.steps) {
    const key = JSON.stringify({ line: s.line, vars: s.vars, array: s.array });
    if (seen.has(key)) {
      f.push({
        severity: 'error',
        title: 'Repeated execution state',
        detail: 'The same line, variables and array state appeared again. This is a strong non-progress / infinite-loop signal.',
        step: s.step,
        line: s.line,
      });
      break;
    }
    seen.set(key, s);
    if (/error|exception|out.of.bounds|indexerror/i.test(s.message)) {
      f.push({ severity: 'error', title: 'Runtime failure', detail: s.message, step: s.step, line: s.line });
    }
  }
  if (/while\s*\(?.*left\s*<\s*right/i.test(code) && !/left\s*<=\s*right/i.test(code)) {
    f.push({
      severity: 'warning',
      title: 'Possible off-by-one boundary',
      detail: 'The loop uses left < right. In standard binary search this can exit before checking the final remaining index.',
    });
  }
  if (/left\s*=\s*mid\s*;?/i.test(code) && !/left\s*=\s*mid\s*\+\s*1/i.test(code)) {
    f.push({
      severity: 'error',
      title: 'Search range may not shrink',
      detail: 'left = mid can leave left unchanged when mid == left. Use a strictly advancing update such as left = mid + 1 for standard binary search.',
    });
  }
  if (/<=\s*(?:arr\.)?size\s*\(\)|<=\s*len\s*\(/i.test(code)) {
    f.push({
      severity: 'warning',
      title: 'Possible out-of-bounds loop',
      detail: 'A loop bounded by <= size/len can attempt index n, which is outside a zero-based collection.',
    });
  }
  if (!f.length) {
    f.push({
      severity: 'info',
      title: 'No obvious invariant failure detected',
      detail: 'The available trace did not expose a repeated state or common boundary bug. Try adversarial inputs in Practice Lab.',
    });
  }
  return f;
}

export default function Debugger() {
  const router = useRouter();
  const [language, setLanguage] = useState<'cpp' | 'python' | 'java'>('python');
  const [code, setCode] = useState(PY);
  const [input, setInput] = useState('3, 7, 12, 19, 24, 31');
  const [target, setTarget] = useState(31);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // VS Code Debugger features
  const [breakpoints, setBreakpoints] = useState<number[]>([5]);
  const [watchInput, setWatchInput] = useState('');
  const [watches, setWatches] = useState<string[]>(['left', 'right', 'mid']);
  const [cppCompileInfo, setCppCompileInfo] = useState<{ verdict: string; compile_error?: string | null; stdout: string[]; stderr: string; runtime_ms: number } | null>(null);
  const [nlQuery, setNlQuery] = useState('');
  const [nlMatches, setNlMatches] = useState<Array<{ line: number; code: string; reason: string; score: number }>>([]);
  const [nlpErrorInfo, setNlpErrorInfo] = useState<{ error_type: string; confidence: number; beginner_breakdown: { problem: string; possible_location: string; why_this_happens: string; hint: string; original_error?: string | null } } | null>(null);

  const findings = useMemo(() => (trace ? analyze(trace, code) : []), [trace, code]);
  const step = trace?.steps[Math.min(idx, Math.max(0, (trace?.steps.length ?? 1) - 1))];
  const prevStep = idx > 0 && trace ? trace.steps[idx - 1] : undefined;

  useEffect(() => {
    const x = loadExecutionSession();
    if (x) {
      setLanguage(x.language);
      setCode(x.code);
      setInput(x.input || '');
      setTarget(x.target || 0);
      if (x.trace) {
        setTrace(x.trace);
        setIdx(x.selectedStep || 0);
      }
    }
  }, []);

  const toggleBreakpoint = (lineNum: number) => {
    setBreakpoints(prev => (prev.includes(lineNum) ? prev.filter(l => l !== lineNum) : [...prev, lineNum]));
  };

  const continueToBreakpoint = () => {
    if (!trace || !trace.steps.length) return;
    for (let i = idx + 1; i < trace.steps.length; i++) {
      if (breakpoints.includes(trace.steps[i].line)) {
        setIdx(i);
        return;
      }
    }
    setIdx(trace.steps.length - 1);
  };

  const evalWatch = (expr: string): string => {
    if (!step) return '—';
    const trimmed = expr.trim();
    if (trimmed in (step.vars || {})) return JSON.stringify(step.vars[trimmed]);
    const arrMatch = trimmed.match(/^arr\[(\w+)\]$/);
    if (arrMatch) {
      const k = arrMatch[1];
      const i = /^\d+$/.test(k) ? Number(k) : Number(step.vars?.[k]);
      if (Number.isInteger(i) && i >= 0 && i < (step.array?.length ?? 0)) {
        return String(step.array[i]);
      }
    }
    return 'undef';
  };

  const switchLang = (l: 'cpp' | 'python' | 'java') => {
    setLanguage(l);
    setCode(l === 'cpp' ? CPP : l === 'java' ? JAVA : PY);
    setTrace(null);
    setIdx(0);
    setError(null);
  };

  const run = async () => {
    setLoading(true);
    setError(null);
    setTrace(null);
    setCppCompileInfo(null);
    setIdx(0);
    try {
      const [t, cppRes] = await Promise.all([
        api<Trace>('/api/ai/visualize-code', {
          method: 'POST',
          body: JSON.stringify({ code, language, input_data: input, target, algorithm_name: 'Visual Debugger' }),
        }),
        language === 'cpp'
          ? api<{ compiled: boolean; verdict: string; compile_error?: string | null; stdout: string[]; stderr: string; runtime_ms: number }>('/api/ai/compile-cpp', {
              method: 'POST',
              body: JSON.stringify({ code, input_data: input, target }),
            }).catch((err) => ({
              compiled: false,
              verdict: 'Compiler Unavailable',
              compile_error: `C++ remote compiler (Wandbox) timed out or is unreachable (${err instanceof Error ? err.message : '502'}). Switch to Python for local exact_runtime debugging.`,
              stdout: [],
              stderr: '',
              runtime_ms: 0,
            }))
          : language === 'java'
          ? api<{ compiled: boolean; verdict: string; compile_error?: string | null; stdout: string[]; stderr: string; runtime_ms: number }>('/api/ai/compile-java', {
              method: 'POST',
              body: JSON.stringify({ code, input_data: input, target }),
            }).catch((err) => ({
              compiled: false,
              verdict: 'Compiler Unavailable',
              compile_error: `Java compiler timed out or is unreachable (${err instanceof Error ? err.message : '502'}). Switch to Python for local exact_runtime debugging.`,
              stdout: [],
              stderr: '',
              runtime_ms: 0,
            }))
          : Promise.resolve(null),
      ]);
      const execInfo = cppRes || (language === 'python' ? {
        compiled: true,
        verdict: t.trace_mode === 'failure' ? 'Runtime Stalled / Error' : 'Executed',
        compile_error: null,
        stdout: t.stdout || [],
        stderr: t.trace_notice || '',
        runtime_ms: t.runtime_ms || 0,
      } : null);
      if (execInfo) setCppCompileInfo(execInfo);
      setTrace(t);
      saveExecutionSession({
        language,
        code,
        input,
        target,
        trace: { ...t, events: normalizeTrace(t.steps) },
        selectedStep: 0,
        source: 'debugger',
      });

      const detected = analyze(t, code).filter(f => f.severity !== 'info');
      if (detected.length > 0 || cppRes?.compile_error || cppRes?.stderr) {
        api<any>('/api/nlp/error-classification', {
          method: 'POST',
          body: JSON.stringify({
            error_message: cppRes?.compile_error || cppRes?.stderr || t.trace_notice || detected[0]?.detail,
            code,
            verdict: cppRes?.verdict,
            diagnostics: detected.map(d => d.title),
          }),
        })
          .then(res => setNlpErrorInfo(res))
          .catch(() => {});
      } else {
        setNlpErrorInfo(null);
      }
      for (const f of detected) {
        const errCat = /off-by-one/i.test(f.title)
          ? 'off_by_one'
          : /not shrink|repeated/i.test(f.title)
          ? 'wrong_update'
          : /out-of-bounds/i.test(f.title)
          ? 'out_of_bounds'
          : 'edge_case';
        const concept =
          errCat === 'off_by_one'
            ? 'boundary_handling'
            : errCat === 'wrong_update'
            ? 'binary_search_boundaries'
            : errCat === 'out_of_bounds'
            ? 'index_safety'
            : 'edge_case_reasoning';
        learningStore
          .submitEvent({
            event_type: 'DEBUGGING_ERROR',
            algorithm: /search|binary/i.test(code)
              ? 'binary_search'
              : (t.algorithm_name || 'debugger').toLowerCase().replace(/\s+/g, '_'),
            concept,
            error_category: errCat,
            outcome: 'failure',
            source_feature: 'debugger',
          })
          .catch(() => {});
      }
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 422
          ? e.message
          : `Debug trace failed: ${e instanceof Error ? e.message : 'unknown error'}. Start the backend and retry.`
      );
    } finally {
      setLoading(false);
    }
  };

  const runNlCodeSearch = async () => {
    if (!nlQuery.trim() || !code.trim()) return;
    try {
      const res = await api<{ matches: Array<{ line: number; code: string; reason: string; score: number }> }>('/api/nlp/code-search', {
        method: 'POST',
        body: JSON.stringify({ query: nlQuery, code, language }),
      });
      setNlMatches(res.matches || []);
    } catch {
      setNlMatches([]);
    }
  };

  const visibleStdout = useMemo(() => {
    if (!trace?.stdout?.length) return [];
    const count = step?.stdout_upto ?? trace.stdout.length;
    return trace.stdout.slice(0, count);
  }, [trace, step]);

  return (
    <div className="page-container">
      <header style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Bug size={24} color="#f87171" />
            <span className="eyebrow">VS CODE-STYLE BREAKPOINTS • WATCH • CONSOLE • DIAGNOSTICS</span>
          </div>
          <Link href="/practice" className="btn-secondary" style={{ fontSize: 12, padding: '4px 10px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6 }}>
            ← Back to Practice Lab
          </Link>
        </div>
        <h1 className="heading-xl" style={{ margin: '8px 0 6px' }}>Visual Debugger</h1>
        <p className="body-text">
          Run Python, C++, or Java, click line numbers to set breakpoints, step/continue through execution, watch expressions, and inspect stdout & invariant diagnostics.
        </p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 18 }}>
        {/* Left: Editor & Input */}
        <div className="panel" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <span className="eyebrow">SOURCE CODE</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['python', 'cpp', 'java'] as const).map(l => (
                <button
                  key={l}
                  className="btn-secondary"
                  onClick={() => switchLang(l)}
                  style={{ borderColor: language === l ? '#f87171' : '#1e2637' }}
                >
                  {l === 'cpp' ? 'C++' : l === 'java' ? 'Java' : 'Python'}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={code}
            onChange={e => setCode(e.target.value)}
            rows={18}
            spellCheck={false}
            style={{
              width: '100%',
              background: '#080b12',
              border: '1px solid #1e2637',
              borderRadius: 8,
              color: '#d8deee',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 12,
              padding: 14,
            }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 8, marginTop: 8 }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Array input (e.g. 3, 7, 12)"
              style={{ background: '#080b12', border: '1px solid #1e2637', borderRadius: 8, color: '#eef2ff', padding: 10 }}
            />
            <input
              type="number"
              value={target}
              onChange={e => setTarget(Number(e.target.value))}
              placeholder="Target"
              style={{ background: '#080b12', border: '1px solid #1e2637', borderRadius: 8, color: '#eef2ff', padding: 10 }}
            />
          </div>

          <button className="btn-primary" onClick={run} disabled={loading} style={{ marginTop: 10 }}>
            {loading ? <Loader2 size={15} /> : <Play size={15} />} {loading ? 'Tracing...' : 'Start Debugging'}
          </button>
          {error && <div style={{ marginTop: 10, color: '#fca5a5', fontSize: 12 }}>{error}</div>}
        </div>

        {/* Right: VS Code Debugger Panels */}
        <div style={{ display: 'grid', gap: 14 }}>
          {trace && step ? (
            <>
              {/* Step & Breakpoint Controls */}
              <div className="panel" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 4,
                      background: trace.trace_mode === 'verified'
                        ? 'rgba(100, 217, 139, 0.15)'
                        : trace.trace_mode === 'failure'
                        ? 'rgba(239, 68, 68, 0.15)'
                        : 'rgba(124, 134, 248, 0.15)',
                      border: `1px solid ${
                        trace.trace_mode === 'verified'
                          ? '#64d98b'
                          : trace.trace_mode === 'failure'
                          ? '#ef4444'
                          : '#7c86f8'
                      }`,
                      color: trace.trace_mode === 'verified'
                        ? '#86efac'
                        : trace.trace_mode === 'failure'
                        ? '#fca5a5'
                        : '#c7d2fe',
                    }}>
                      {trace.trace_badge || (trace.trace_mode === 'verified' ? '🟢 VERIFIED TRACE' : trace.trace_mode === 'failure' ? '🔴 FAILURE TRACE' : '✨ AI SIMULATION')}
                    </span>
                    <span className="eyebrow">
                      STEP {idx + 1} / {trace.steps.length} · LINE {step.line}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 11, color: '#8e98ae' }}>
                    {trace.runtime_ms != null && <span style={{ color: '#64d98b' }}>{trace.runtime_ms} ms</span>}
                    <span>{trace.provider_used}</span>
                  </div>
                </div>

                {/* Operations Summary if present */}
                {trace.operations_summary && Object.keys(trace.operations_summary).length > 0 && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, fontSize: 10, color: '#94a3b8' }}>
                    {trace.operations_summary.reads !== undefined && <span>Reads: <b style={{ color: '#93c5fd' }}>{trace.operations_summary.reads}</b></span>}
                    {trace.operations_summary.writes !== undefined && <span>Writes: <b style={{ color: '#86efac' }}>{trace.operations_summary.writes}</b></span>}
                    {trace.operations_summary.shifts !== undefined && <span>Shifts: <b style={{ color: '#fde68a' }}>{trace.operations_summary.shifts}</b></span>}
                    {trace.operations_summary.comparisons !== undefined && <span>Comparisons: <b style={{ color: '#c084fc' }}>{trace.operations_summary.comparisons}</b></span>}
                  </div>
                )}

                {/* Warning Banner if current step has warning */}
                {step.warning && (
                  <div style={{
                    marginTop: 8,
                    padding: '6px 10px',
                    borderRadius: 6,
                    background: 'rgba(239, 68, 68, 0.15)',
                    border: '1px solid #ef4444',
                    color: '#fca5a5',
                    fontSize: 11,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2
                  }}>
                    <b>{step.warning}</b>
                    {step.socratic_hint && <span style={{ color: '#fde68a', fontStyle: 'italic', fontSize: 10 }}>💡 Hint: {step.socratic_hint}</span>}
                  </div>
                )}

                {/* Interactive Timeline Stepper */}
                <div style={{ display: 'flex', gap: 3, margin: '10px 0 6px', overflowX: 'auto', paddingBottom: 4 }}>
                  {trace.steps.map((st, sIdx) => (
                    <button
                      key={sIdx}
                      onClick={() => setIdx(sIdx)}
                      title={`Step ${sIdx + 1}: Line ${st.line} (${st.type})`}
                      style={{
                        minWidth: 20,
                        height: 20,
                        borderRadius: 3,
                        fontSize: 9,
                        fontFamily: "'JetBrains Mono', monospace",
                        border: idx === sIdx ? '1px solid #7c86f8' : '1px solid #242b3d',
                        background: idx === sIdx ? '#7c86f8' : st.warning ? '#ef4444' : '#111724',
                        color: idx === sIdx ? '#080b12' : '#eef2ff',
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      {sIdx + 1}
                    </button>
                  ))}
                </div>

                {/* VS Code Toolbar */}
                <div style={{ display: 'flex', gap: 6, margin: '10px 0', flexWrap: 'wrap' }}>
                  <button className="btn-secondary" onClick={() => setIdx(0)} title="Restart (Step 1)" style={{ padding: '6px 10px', fontSize: 11 }}>
                    <RotateCcw size={13} /> Restart
                  </button>
                  <button className="btn-secondary" onClick={() => setIdx(Math.max(0, idx - 1))} title="Step Back" style={{ padding: '6px 10px', fontSize: 11 }}>
                    <StepBack size={13} /> Back
                  </button>
                  <button className="btn-primary" onClick={() => setIdx(Math.min(trace.steps.length - 1, idx + 1))} title="Step Over" style={{ padding: '6px 10px', fontSize: 11 }}>
                    <StepForward size={13} /> Step
                  </button>
                  <button className="btn-secondary" onClick={continueToBreakpoint} title="Continue to next Breakpoint" style={{ padding: '6px 10px', fontSize: 11, borderColor: '#f87171', color: '#fca5a5' }}>
                    <FastForward size={13} /> Continue ({breakpoints.length} BP)
                  </button>
                </div>

                {/* Natural-Language Code Search */}
                <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                  <input
                    value={nlQuery}
                    onChange={e => setNlQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && runNlCodeSearch()}
                    placeholder="Ask about code: e.g. 'Where is recursion?' or 'Which loop never terminates?'"
                    style={{ flex: 1, background: '#080b12', border: '1px solid #1e2637', borderRadius: 6, color: '#eef2ff', padding: '6px 10px', fontSize: 11 }}
                  />
                  <button className="btn-secondary" onClick={runNlCodeSearch} style={{ padding: '6px 10px', fontSize: 11 }}>
                    <Search size={12} /> Find
                  </button>
                </div>
                {nlMatches.length > 0 && (
                  <div style={{ marginBottom: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {nlMatches.map((m, i) => (
                      <span key={i} style={{ fontSize: 10, padding: '3px 8px', borderRadius: 4, background: 'rgba(251,191,36,0.12)', color: '#fde68a', border: '1px solid #fbbf24' }}>
                        Line {m.line}: {m.reason}
                      </span>
                    ))}
                  </div>
                )}

                {/* Line-by-line Code View with Clickable Breakpoint Gutter */}
                <div style={{ background: '#080b12', borderRadius: 8, overflow: 'hidden', border: '1px solid #1e2637' }}>
                  <div style={{ padding: '4px 10px', fontSize: 10, color: '#5a6378', borderBottom: '1px solid #1e2637' }}>
                    Click any line number to toggle a breakpoint (●)
                  </div>
                  {trace.code_lines.map((line, i) => {
                    const lineNum = i + 1;
                    const isCurrent = lineNum === step.line;
                    const hasBp = breakpoints.includes(lineNum);
                    const isNlMatch = nlMatches.some(m => m.line === lineNum);
                    return (
                      <div
                        key={i}
                        onClick={() => toggleBreakpoint(lineNum)}
                        style={{
                          padding: '4px 10px',
                          fontFamily: 'JetBrains Mono, monospace',
                          fontSize: 11,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          background: isCurrent ? 'rgba(124,134,248,.18)' : isNlMatch ? 'rgba(251,191,36,0.12)' : 'transparent',
                          borderLeft: isCurrent ? '3px solid #7c86f8' : isNlMatch ? '3px solid #fbbf24' : '3px solid transparent',
                          color: isCurrent ? '#eef2ff' : '#7b849b',
                        }}
                      >
                        <span style={{ display: 'inline-block', width: 16, color: '#f87171', fontWeight: 700 }}>
                          {hasBp ? '●' : ''}
                        </span>
                        <span style={{ display: 'inline-block', width: 24, color: '#3a4258' }}>{lineNum}</span>
                        <span style={{ whiteSpace: 'pre' }}>{line}</span>
                      </div>
                    );
                  })}
                </div>

                <p style={{ fontSize: 12, color: '#c3c9d7', margin: '10px 0 8px' }}>{step.message}</p>

                {/* Live Variables & Operations with Diff Highlighting */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  {/* Current Read/Write Operation */}
                  {(step.read || step.write) && (
                    <div style={{ display: 'flex', gap: 10, fontSize: 11, background: 'rgba(15,23,42,0.6)', padding: '4px 8px', borderRadius: 5, border: '1px solid #1e293b' }}>
                      {step.read && (
                        <span style={{ color: '#93c5fd' }}>
                          READ: <b>{step.read.target || 'arr'}[{step.read.index}]</b> &rarr; {String(step.read.value)}
                        </span>
                      )}
                      {step.write && (
                        <span style={{ color: '#86efac' }}>
                          WRITE: <b>{step.write.target || 'arr'}[{step.write.index}]</b> &larr; {String(step.write.value)}
                        </span>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {Object.entries(step.vars || {}).map(([k, v]) => {
                      const changed = prevStep && JSON.stringify(prevStep.vars?.[k]) !== JSON.stringify(v);
                      return (
                        <span
                          key={k}
                          style={{
                            background: changed ? 'rgba(100,217,139,0.12)' : '#111724',
                            border: `1px solid ${changed ? '#275747' : '#1e2637'}`,
                            padding: '5px 8px',
                            borderRadius: 6,
                            fontSize: 11,
                            color: changed ? '#86efac' : '#9da7ff',
                          }}
                        >
                          {k} = {String(v)}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Watch Expressions + Console (stdout) */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="panel" style={{ padding: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <Eye size={13} color="#9da7ff" />
                    <span className="eyebrow">WATCH EXPRESSIONS</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                    <input
                      value={watchInput}
                      onChange={e => setWatchInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && watchInput.trim()) {
                          setWatches(w => [...new Set([...w, watchInput.trim()])]);
                          setWatchInput('');
                        }
                      }}
                      placeholder="e.g. arr[mid]"
                      style={{ flex: 1, background: '#080b12', border: '1px solid #1e2637', borderRadius: 6, color: '#eef2ff', padding: '5px 8px', fontSize: 11 }}
                    />
                  </div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    {watches.map(w => (
                      <div key={w} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, padding: '4px 8px', background: '#080b12', borderRadius: 5 }}>
                        <code style={{ color: '#9da7ff' }}>{w}</code>
                        <code style={{ color: '#64d98b' }}>{evalWatch(w)}</code>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel" style={{ padding: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Terminal size={13} color="#64d98b" />
                      <span className="eyebrow">CONSOLE (STDOUT)</span>
                    </div>
                    {cppCompileInfo && (
                      <span style={{ fontSize: 10, color: cppCompileInfo.compile_error ? '#f87171' : '#64d98b' }}>
                        {language === 'cpp' ? 'g++' : language === 'java' ? 'javac' : 'Python 3'}: {cppCompileInfo.verdict} ({cppCompileInfo.runtime_ms} ms)
                      </span>
                    )}
                  </div>
                  <div style={{ background: '#080b12', borderRadius: 6, padding: 8, minHeight: 74, maxHeight: 110, overflowY: 'auto', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: cppCompileInfo?.compile_error ? '#fca5a5' : '#86efac' }}>
                    {cppCompileInfo?.compile_error ? (
                      <div style={{ whiteSpace: 'pre-wrap' }}>{cppCompileInfo.compile_error}</div>
                    ) : cppCompileInfo ? (
                      cppCompileInfo.stdout.length === 0 ? (
                        <span style={{ color: '#5a6378' }}>Executed cleanly (no output).</span>
                      ) : (
                        cppCompileInfo.stdout.map((line, i) => <div key={i}>&gt; {line}</div>)
                      )
                    ) : visibleStdout.length === 0 ? (
                      <span style={{ color: '#5a6378' }}>No print() output up to this step.</span>
                    ) : (
                      visibleStdout.map((line, i) => <div key={i}>&gt; {line}</div>)
                    )}
                  </div>
                </div>
              </div>

              {/* Invariant Diagnostics */}
              <div className="panel" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="eyebrow">INVARIANT &amp; NLP DIAGNOSTICS</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {nlpErrorInfo && (
                      <>
                        <button className="btn-secondary" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => speakText(`${nlpErrorInfo.error_type}. ${nlpErrorInfo.beginner_breakdown.problem} Hint: ${nlpErrorInfo.beginner_breakdown.hint}`)}>
                          <Volume2 size={12} /> Speak
                        </button>
                        <button className="btn-secondary" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => cancelNarration()}>
                          <VolumeX size={12} /> Stop
                        </button>
                      </>
                    )}
                    <button
                      className="btn-secondary"
                      onClick={() => {
                      if (trace) {
                        saveExecutionSession({
                          language,
                          code,
                          input,
                          target,
                          trace: { ...trace, events: normalizeTrace(trace.steps) },
                          selectedStep: idx,
                          source: 'debugger',
                        });
                      }
                      router.push('/playground?resume=1');
                    }}
                  >
                    Visualize this state
                  </button>
                  </div>
                </div>
                {nlpErrorInfo && (
                  <div style={{ marginTop: 10, padding: 12, borderRadius: 8, background: 'rgba(124,134,248,0.08)', border: '1px solid #7c86f8', fontSize: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <b style={{ color: '#9da7ff' }}>{nlpErrorInfo.error_type}</b>
                      <span style={{ fontSize: 10, color: '#8e98ae' }}>Confidence: {Math.round(nlpErrorInfo.confidence * 100)}%</span>
                    </div>
                    <div style={{ color: '#eef2ff' }}><b>Problem:</b> {nlpErrorInfo.beginner_breakdown.problem}</div>
                    <div style={{ color: '#c3c9d7', marginTop: 3 }}><b>Why:</b> {nlpErrorInfo.beginner_breakdown.why_this_happens}</div>
                    <div style={{ color: '#fde68a', marginTop: 3 }}><b>Hint:</b> {nlpErrorInfo.beginner_breakdown.hint}</div>
                  </div>
                )}

                {trace.trace_notice && (
                  <div style={{ marginTop: 10, padding: 10, border: `1px solid ${trace.trace_exactness === 'exact_runtime' ? '#fbbf24' : '#f59e0b'}`, borderRadius: 8, color: '#fde68a', fontSize: 12 }}>
                    {trace.trace_exactness !== 'exact_runtime' && <b>Not a real execution. </b>}
                    {trace.trace_notice}
                  </div>
                )}

                <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                  {findings.map((f, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        if (f.step) {
                          const n = Math.max(0, f.step - 1);
                          setIdx(n);
                          if (trace) {
                            saveExecutionSession({
                              language,
                              code,
                              input,
                              target,
                              trace: { ...trace, events: normalizeTrace(trace.steps) },
                              selectedStep: n,
                              source: 'debugger',
                            });
                          }
                        }
                      }}
                      className="card"
                      style={{
                        textAlign: 'left',
                        cursor: f.step ? 'pointer' : 'default',
                        borderColor: f.severity === 'error' ? '#f87171' : f.severity === 'warning' ? '#fbbf24' : '#1e2637',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                        {f.severity === 'info' ? (
                          <CheckCircle2 size={15} color="#64d98b" />
                        ) : (
                          <AlertCircle size={15} color={f.severity === 'error' ? '#f87171' : '#fbbf24'} />
                        )}
                        <b style={{ fontSize: 12, color: '#eef2ff' }}>{f.title}</b>
                      </div>
                      <p style={{ fontSize: 11, color: '#aeb7ca', margin: '6px 0 0' }}>{f.detail}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="panel" style={{ padding: '80px 25px', textAlign: 'center', color: '#8e98ae' }}>
              <Bug size={32} style={{ margin: '0 auto 12px' }} />
              <p>Click Start Debugging to inspect breakpoints, watch variables, stdout, and diagnostics.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
