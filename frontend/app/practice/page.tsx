'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Brain, CheckCircle2, Code2, Lightbulb, Loader2, Play, Sparkles, Target, Volume2, VolumeX, XCircle } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { normalizeTrace } from '../../lib/trace-events';
import { saveExecutionSession } from '../../lib/execution-session';
import { learningStore } from '../../lib/learningStore';
import { speakText, cancelNarration } from '../../lib/voice';
import { ALL_PATTERNS, QUESTION_BANK, QuestionItem, TestCase } from '../../lib/questionBank';

type Step = {
  step: number;
  line: number;
  type: string;
  array: number[];
  vars: Record<string, unknown>;
  message: string;
  condition?: { expression?: string; result?: boolean };
};

type Trace = {
  algorithm_name: string;
  language: string;
  steps: Step[];
  provider_used: string;
  explanation_summary: string;
  trace_exactness?: string;
  terminated?: boolean;
  trace_notice?: string | null;
  stdout?: string[];
  runtime_ms?: number | null;
};

type TestResult = {
  label: string;
  input: string;
  expected: number[];
  isEdge?: boolean;
  passed: boolean | null;
  verdict: 'Accepted' | 'Wrong Answer' | 'Time Limit Exceeded' | 'Runtime Error' | 'Compile Error';
  runtimeMs?: number | null;
  actual?: number[];
  error?: string;
};

type CppCompileResult = {
  compiled: boolean;
  verdict: string;
  compile_error?: string | null;
  stdout: string[];
  stderr: string;
  final_array: number[];
  return_value?: number | null;
  runtime_ms: number;
  provider_used: string;
};

function checkTestCase(trace: Trace, tc: TestCase, challengeId: string): boolean {
  if (trace.trace_exactness !== 'exact_runtime' || trace.terminated === false) return false;
  const finalStep = trace.steps[trace.steps.length - 1];
  if (!finalStep) return false;
  if (challengeId === 'bs-standard') {
    const found = trace.steps.some(s => s.type === 'found');
    return tc.expectFound === false ? !found : found;
  }
  return JSON.stringify(finalStep.array) === JSON.stringify(tc.expected);
}

function PracticeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patternParam = searchParams.get('pattern');

  const [selectedPattern, setSelectedPattern] = useState<string>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [searchText, setSearchText] = useState('');
  const [blankMode, setBlankMode] = useState(false);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [masteryDelta, setMasteryDelta] = useState<{ label: string; before: number; after: number } | null>(null);
  const [codeReview, setCodeReview] = useState<{
    overall_score: number;
    scores: Record<string, number>;
    detected_pattern: string;
    estimated_time_complexity: string;
    estimated_space_complexity: string;
    strengths: string[];
    problems: string[];
    optimization_suggestions: string[];
    personalized_explanation: string;
  } | null>(null);
  const [customInput, setCustomInput] = useState('');
  const [customTarget, setCustomTarget] = useState('');
  const [challenge, setChallenge] = useState<QuestionItem>(QUESTION_BANK[0]);
  const [language, setLanguage] = useState<'cpp' | 'python' | 'java'>('python');
  const [code, setCode] = useState(QUESTION_BANK[0].python);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [activeAnalysisTab, setActiveAnalysisTab] = useState<'tests' | 'review' | 'complexity' | 'pattern' | 'learning'>('tests');
  const [showMentorDrawer, setShowMentorDrawer] = useState(false);
  const [mentorInput, setMentorInput] = useState('');
  const [mentorChat, setMentorChat] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    { role: 'assistant', text: "Hello! I am your Socratic AI Mentor. I won't give away the solution, but I can provide progressive clues, explain error diagnostics, or guide your pattern reasoning. How can I help?" }
  ]);
  const [mentorLoading, setMentorLoading] = useState(false);

  const askMentorQuestion = async (queryText?: string) => {
    const q = queryText || mentorInput;
    if (!q.trim()) return;
    setMentorChat(c => [...c, { role: 'user', text: q }]);
    if (!queryText) setMentorInput('');
    setMentorLoading(true);
    try {
      const res = await api<{ content: string; key_takeaway?: string }>('/api/mentor/hint', {
        method: 'POST',
        body: JSON.stringify({
          algorithm: challenge.algorithm,
          pattern: challenge.pattern,
          hint_level: Math.max(1, hintsUsed),
          code,
          user_question: q,
        }),
      });
      setMentorChat(c => [...c, { role: 'assistant', text: res.content || 'Consider how the loop invariant guarantees convergence on every step.' }]);
    } catch {
      setMentorChat(c => [...c, { role: 'assistant', text: `For ${challenge.name}, test your boundary updates on empty or single-element inputs.` }]);
    } finally {
      setMentorLoading(false);
    }
  };
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionData, setSubmissionData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintLevelLabel, setHintLevelLabel] = useState<string | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [counterexample, setCounterexample] = useState<{ found: boolean; input?: string; reason: string } | null>(null);
  const [nlpFeedback, setNlpFeedback] = useState<{
    strengths: string[];
    mistakes: string[];
    explanation: string;
    next_step: string;
    voice_summary: string;
    complexity_explanation?: { time_complexity: string; space_complexity: string; explanation: string } | null;
  } | null>(null);

  const visibleChallenges = useMemo(
    () =>
      QUESTION_BANK.filter(q => {
        if (selectedPattern !== 'All' && q.pattern !== selectedPattern) return false;
        if (selectedDifficulty !== 'all' && q.difficulty !== selectedDifficulty) return false;
        if (searchText.trim() && !q.name.toLowerCase().includes(searchText.toLowerCase()) && !q.prompt.toLowerCase().includes(searchText.toLowerCase())) return false;
        return true;
      }),
    [selectedPattern, selectedDifficulty, searchText]
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem('algomentor_solved_ids');
      if (saved) setSolvedIds(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!patternParam) return;
    const matchedPat = ALL_PATTERNS.find(
      p => p.toLowerCase().includes(patternParam.toLowerCase()) || patternParam.toLowerCase().includes(p.toLowerCase())
    );
    if (matchedPat) {
      setSelectedPattern(matchedPat);
      const first = QUESTION_BANK.find(q => q.pattern === matchedPat);
      if (first) {
        setChallenge(first);
        setCode(language === 'cpp' ? first.cpp : first.python);
        setTrace(null);
        setTestResults([]);
        setHintText(null);
        setHintsUsed(0);
      }
    }
  }, [patternParam, language]);

  const finalStep = trace?.steps[trace.steps.length - 1];

  const status = useMemo<'pass' | 'edge_fail' | 'review' | 'unverified' | null>(() => {
    if (testResults.length > 0) {
      const stdPassed = testResults.filter(r => !r.isEdge).every(r => r.passed);
      const allPassed = testResults.every(r => r.passed);
      if (allPassed) return 'pass';
      if (stdPassed) return 'edge_fail';
      return 'review';
    }
    if (!trace || !finalStep) return null;
    if (trace.trace_exactness !== 'exact_runtime') return 'unverified';
    if (trace.terminated === false) return 'review';
    const ok =
      challenge.id === 'bs-standard'
        ? trace.steps.some(s => s.type === 'found')
        : JSON.stringify(finalStep.array) === JSON.stringify(challenge.expected);
    return ok ? 'pass' : 'review';
  }, [trace, finalStep, challenge, testResults]);

  const getStarter = (c: QuestionItem, lang: 'cpp' | 'python' | 'java', isBlank: boolean) => {
    if (lang === 'java') {
      return `import java.util.*;\n\nclass Solution {\n    public static void main(String[] args) {\n        // Input array: [${c.input}]\n        int[] arr = {${c.input}};\n        // Write your ${c.pattern} solution here\n        System.out.println(Arrays.toString(arr));\n    }\n}`;
    }
    if (!isBlank) return lang === 'cpp' ? c.cpp : c.python;
    return lang === 'python'
      ? `def solve(arr${c.target !== undefined ? `, target=${c.target}` : ''}):\n    # Write your ${c.pattern} solution here\n    return arr`
      : `#include <vector>\nusing namespace std;\nvoid solve(vector<int>& arr){\n    // Write your ${c.pattern} solution here\n}`;
  };

  const choose = (c: QuestionItem) => {
    setChallenge(c);
    setCode(getStarter(c, language, blankMode));
    setTrace(null);
    setTestResults([]);
    setSubmissionData(null);
    setError(null);
    setHintText(null);
    setHintsUsed(0);
    setMasteryDelta(null);
  };

  const switchLang = (l: 'cpp' | 'python' | 'java') => {
    setLanguage(l);
    setCode(getStarter(challenge, l, blankMode));
    setTrace(null);
    setTestResults([]);
    setSubmissionData(null);
    setError(null);
  };

  const requestHint = async () => {
    setHintLoading(true);
    const nextHints = Math.min(5, hintsUsed + 1);
    setHintsUsed(nextHints);
    try {
      const res = await api<{ hint_level: number; level_label: string; hint: string }>('/api/mentor/hint', {
        method: 'POST',
        body: JSON.stringify({
          algorithm: challenge.algorithm,
          pattern: challenge.pattern,
          hint_level: nextHints,
          code,
          reveal_solution: nextHints === 5,
        }),
      });
      setHintLevelLabel(res.level_label);
      setHintText(res.hint);
    } catch {
      setHintLevelLabel(`Level ${nextHints}`);
      setHintText(challenge.hints?.[nextHints - 1] || `Think about the ${challenge.pattern} invariant for ${challenge.name} and test edge cases like 1-element inputs.`);
    } finally {
      setHintLoading(false);
      learningStore
        .submitEvent({
          event_type: 'HINT_USED',
          algorithm: challenge.algorithm.toLowerCase().replace(/\s+/g, '_'),
          pattern: challenge.pattern,
          difficulty: challenge.difficulty,
          hints_used: nextHints,
          outcome: 'partial',
          source_feature: 'practice',
        })
        .catch(() => {});
    }
  };

  const run = async () => {
    setLoading(true);
    setError(null);
    setTrace(null);
    setTestResults([]);

    try {
      const primary = await api<Trace>('/api/ai/visualize-code', {
        method: 'POST',
        body: JSON.stringify({
          code,
          language,
          input_data: challenge.input,
          target: challenge.target,
          algorithm_name: challenge.algorithm,
        }),
      });
      setTrace(primary);
      saveExecutionSession({
        language,
        code,
        input: challenge.input,
        target: challenge.target,
        trace: { ...primary, events: normalizeTrace(primary.steps) },
        selectedStep: 0,
        source: 'practice',
      });

      if (language === 'cpp') {
        const cppResults: TestResult[] = [];
        for (const tc of challenge.testCases) {
          try {
            const cRes = await api<CppCompileResult>('/api/ai/compile-cpp', {
              method: 'POST',
              body: JSON.stringify({ code, input_data: tc.input, target: tc.target }),
            });
            if (!cRes.compiled) {
              cppResults.push({
                label: tc.label,
                input: tc.input,
                expected: tc.expected,
                isEdge: tc.isEdge,
                passed: false,
                verdict: 'Compile Error',
                runtimeMs: cRes.runtime_ms,
                error: cRes.compile_error || 'Compilation failed',
              });
              break;
            }
            const ok =
              cRes.verdict === 'Executed' &&
              (challenge.id === 'bs-standard'
                ? tc.expectFound === false
                  ? cRes.return_value === -1
                  : typeof cRes.return_value === 'number' && cRes.return_value >= 0
                : JSON.stringify(cRes.final_array) === JSON.stringify(tc.expected));
            const verdict: TestResult['verdict'] =
              cRes.verdict === 'Time Limit Exceeded'
                ? 'Time Limit Exceeded'
                : cRes.verdict === 'Runtime Error'
                ? 'Runtime Error'
                : ok
                ? 'Accepted'
                : 'Wrong Answer';
            cppResults.push({
              label: tc.label,
              input: tc.input,
              expected: tc.expected,
              isEdge: tc.isEdge,
              passed: ok,
              verdict,
              runtimeMs: cRes.runtime_ms,
              actual: cRes.final_array,
              error: cRes.stderr || undefined,
            });
          } catch (err) {
            cppResults.push({
              label: tc.label,
              input: tc.input,
              expected: tc.expected,
              isEdge: tc.isEdge,
              passed: false,
              verdict: 'Runtime Error',
              error: err instanceof Error ? err.message : 'Compiler unavailable',
            });
          }
        }
        setTestResults(cppResults);
        const stdPassed = cppResults.filter(r => !r.isEdge).every(r => r.passed);
        const allPassed = cppResults.length > 0 && cppResults.every(r => r.passed);
        const eventType = allPassed ? 'PRACTICE_SUCCESS' : stdPassed ? 'EDGE_CASE_FAILURE' : 'PRACTICE_FAILURE';
        learningStore
          .submitEvent({
            event_type: eventType,
            algorithm: challenge.algorithm.toLowerCase().replace(/\s+/g, '_'),
            pattern: challenge.pattern,
            concept: eventType === 'EDGE_CASE_FAILURE' ? 'edge_case_reasoning' : undefined,
            difficulty: challenge.difficulty,
            hints_used: hintsUsed,
            outcome: allPassed ? 'success' : 'failure',
            score: cppResults.filter(r => r.passed).length / Math.max(1, cppResults.length),
            source_feature: 'practice_cpp',
          })
          .catch(() => {});
        return;
      }

      if (primary.trace_exactness !== 'exact_runtime') {
        return;
      }

      const results: TestResult[] = [];
      for (let i = 0; i < challenge.testCases.length; i++) {
        const tc = challenge.testCases[i];
        if (i === 0 && tc.input === challenge.input && tc.target === challenge.target) {
          const ok = checkTestCase(primary, tc, challenge.id);
          const v: TestResult['verdict'] = ok
            ? 'Accepted'
            : primary.terminated === false && /did not finish|timeout/i.test(primary.trace_notice || '')
            ? 'Time Limit Exceeded'
            : primary.terminated === false
            ? 'Runtime Error'
            : 'Wrong Answer';
          results.push({
            label: tc.label,
            input: tc.input,
            expected: tc.expected,
            isEdge: tc.isEdge,
            passed: ok,
            verdict: v,
            runtimeMs: primary.runtime_ms,
            actual: primary.steps[primary.steps.length - 1]?.array,
          });
          continue;
        }
        try {
          const tcTrace = await api<Trace>('/api/ai/visualize-code', {
            method: 'POST',
            body: JSON.stringify({
              code,
              language,
              input_data: tc.input,
              target: tc.target,
              algorithm_name: challenge.algorithm,
            }),
          });
          const ok = checkTestCase(tcTrace, tc, challenge.id);
          const v: TestResult['verdict'] = ok
            ? 'Accepted'
            : tcTrace.terminated === false && /did not finish|timeout/i.test(tcTrace.trace_notice || '')
            ? 'Time Limit Exceeded'
            : tcTrace.terminated === false
            ? 'Runtime Error'
            : 'Wrong Answer';
          results.push({
            label: tc.label,
            input: tc.input,
            expected: tc.expected,
            isEdge: tc.isEdge,
            passed: ok,
            verdict: v,
            runtimeMs: tcTrace.runtime_ms,
            actual: tcTrace.steps[tcTrace.steps.length - 1]?.array,
          });
        } catch (err) {
          results.push({
            label: tc.label,
            input: tc.input,
            expected: tc.expected,
            isEdge: tc.isEdge,
            passed: false,
            verdict: 'Runtime Error',
            error: err instanceof Error ? err.message : 'Execution error',
          });
        }
      }
      setTestResults(results);

      const stdPassed = results.filter(r => !r.isEdge).every(r => r.passed);
      const allPassed = results.every(r => r.passed);
      const eventType = allPassed
        ? 'PRACTICE_SUCCESS'
        : stdPassed
        ? 'EDGE_CASE_FAILURE'
        : 'PRACTICE_FAILURE';

      const patKey = `pattern:${challenge.pattern}`;
      const beforeMastery = Math.round(learningStore.getMasteryForKey(patKey));
      if (allPassed && !solvedIds.includes(challenge.id)) {
        const nextSolved = [...solvedIds, challenge.id];
        setSolvedIds(nextSolved);
        try { localStorage.setItem('algomentor_solved_ids', JSON.stringify(nextSolved)); } catch { /* ignore */ }
      }

      learningStore
        .submitEvent({
          event_type: eventType,
          algorithm: challenge.algorithm.toLowerCase().replace(/\s+/g, '_'),
          pattern: challenge.pattern,
          concept: eventType === 'EDGE_CASE_FAILURE' ? 'edge_case_reasoning' : undefined,
          difficulty: challenge.difficulty,
          hints_used: hintsUsed,
          outcome: allPassed ? 'success' : 'failure',
          score: results.filter(r => r.passed).length / Math.max(1, results.length),
          source_feature: 'practice',
        })
        .then(res => {
          const after = res?.updated_mastery?.[patKey];
          if (typeof after === 'number') {
            setMasteryDelta({ label: challenge.pattern, before: beforeMastery, after: Math.round(after) });
          }
        })
        .catch(() => {});

      api<any>('/api/mentor/feedback', {
        method: 'POST',
        body: JSON.stringify({
          question: challenge.prompt,
          code,
          language,
          algorithm: challenge.algorithm,
          verdict: allPassed ? 'Accepted' : stdPassed ? 'Edge Case Failure' : 'Wrong Answer',
          error_message: results.find(r => !r.passed)?.error,
          hint_level: Math.max(1, hintsUsed),
          difficulty: challenge.difficulty,
        }),
      })
        .then(fb => setNlpFeedback(fb))
        .catch(() => {});
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 422
          ? e.message
          : `Could not run your solution: ${e instanceof Error ? e.message : 'unknown error'}. Make sure the backend is running.`
      );
    } finally {
      setLoading(false);
    }
  };

  const submitSolution = async () => {
    setSubmitting(true);
    setError(null);
    setTrace(null);
    setSubmissionData(null);
    try {
      const payload = {
        code,
        language,
        problem_statement: challenge.prompt,
        test_cases: challenge.testCases.map(tc => ({
          label: tc.label,
          input: tc.input,
          expected_output: challenge.id === 'bs-standard' ? (tc.target !== undefined ? String(tc.target) : tc.input) : JSON.stringify(tc.expected),
          is_edge: tc.isEdge,
        })),
        target: challenge.target,
      };
      const res = await api<any>('/api/code/submit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSubmissionData(res);
      if (res.review) {
        setCodeReview(res.review);
      }
      if (res.tests?.results) {
        setTestResults(
          res.tests.results.map((r: any) => ({
            label: r.label,
            input: r.input,
            expected: challenge.expected,
            isEdge: r.is_edge,
            passed: r.status === 'passed',
            verdict: r.status === 'passed' ? 'Accepted' : (r.status === 'timeout' ? 'Time Limit Exceeded' : (r.status === 'compilation_error' ? 'Compile Error' : (r.status === 'runtime_error' ? 'Runtime Error' : 'Wrong Answer'))),
            runtimeMs: r.execution_time_ms,
            actual: r.actual_output ? [r.actual_output] : undefined,
            error: r.error,
          }))
        );
      }
      if (res.visual_debug_session) {
        saveExecutionSession({
          language,
          code,
          input: res.visual_debug_session.input_data,
          target: res.visual_debug_session.target,
          trace: { algorithm_name: challenge.algorithm, language, steps: [], provider_used: 'submission-error', explanation_summary: res.visual_debug_session.failure_reason, events: [] },
          selectedStep: 0,
          source: 'practice',
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Submission failed. Please verify that the backend is running.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <header style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Target size={24} style={{ color: '#7c86f8' }} />
          <span className="eyebrow">ALL {ALL_PATTERNS.length} PATTERNS • {QUESTION_BANK.length} CHALLENGES • LIVE ANIMATION</span>
        </div>
        <h1 className="heading-xl" style={{ margin: '8px 0 6px' }}>Practice Lab</h1>
        <p className="body-text">
          Filter any DSA pattern (5 challenges each), run multi-test verification, and animate your exact execution trace in the Playground.
        </p>
      </header>

      {/* All Pattern Filter Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
        <button
          className={selectedPattern === 'All' ? 'btn-primary' : 'btn-secondary'}
          style={{ fontSize: 11, padding: '6px 11px' }}
          onClick={() => setSelectedPattern('All')}
        >
          All ({QUESTION_BANK.length})
        </button>
        {ALL_PATTERNS.map(pat => {
          const count = QUESTION_BANK.filter(q => q.pattern === pat).length;
          return (
            <button
              key={pat}
              className={selectedPattern === pat ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: 11, padding: '6px 11px' }}
              onClick={() => {
                setSelectedPattern(pat);
                const first = QUESTION_BANK.find(q => q.pattern === pat);
                if (first) choose(first);
              }}
            >
              {pat} ({count})
            </button>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 18 }}>
        <aside className="panel" style={{ padding: 16, maxHeight: '78vh', overflowY: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="eyebrow">CHALLENGES ({visibleChallenges.length})</span>
            <span style={{ fontSize: 11, color: '#64d98b' }}>{solvedIds.length}/{QUESTION_BANK.length} solved</span>
          </div>
          <input
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            placeholder="Search challenges..."
            style={{ width: '100%', marginBottom: 8, padding: '7px 10px', borderRadius: 6, background: '#080b12', border: '1px solid #1e2637', color: '#eef2ff', fontSize: 12 }}
          />
          <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
            {(['all', 'easy', 'medium', 'hard'] as const).map(d => (
              <button key={d} className={selectedDifficulty === d ? 'btn-primary' : 'btn-secondary'} style={{ fontSize: 10, padding: '4px 8px', textTransform: 'capitalize' }} onClick={() => setSelectedDifficulty(d)}>
                {d}
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            <AnimatePresence mode="popLayout">
              {visibleChallenges.map(c => (
                <motion.button
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="card"
                  onClick={() => choose(c)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    cursor: 'pointer',
                    borderColor: challenge.id === c.id ? '#7c86f8' : '#1e2637',
                    background: challenge.id === c.id ? 'rgba(124,134,248,0.08)' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <b style={{ color: '#eef2ff', fontSize: 13 }}>
                      {solvedIds.includes(c.id) && <span style={{ color: '#64d98b', marginRight: 5 }}>✓</span>}
                      {c.name}
                    </b>
                    <span style={{ fontSize: 10, color: '#9da7ff', background: 'rgba(124,134,248,0.12)', padding: '2px 6px', borderRadius: 4, flexShrink: 0 }}>
                      {c.difficulty}
                    </span>
                  </div>
                  <div style={{ fontSize: 10, color: '#64d98b', marginTop: 3 }}>{c.pattern}</div>
                  <p style={{ fontSize: 11, color: '#8e98ae', margin: '4px 0 0' }}>{c.prompt}</p>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        </aside>

        <main style={{ display: 'grid', gap: 16 }}>
          <motion.div
            key={challenge.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="panel"
            style={{ padding: 18 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <div>
                <span className="eyebrow">
                  {challenge.name} · {challenge.pattern} · {challenge.difficulty.toUpperCase()}
                </span>
                <p className="body-text" style={{ fontSize: 13 }}>
                  {challenge.prompt} Input: [{challenge.input}] {challenge.target !== undefined ? `• target ${challenge.target}` : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  className="btn-secondary"
                  style={{ fontSize: 11, borderColor: blankMode ? '#fbbf24' : '#1e2637', color: blankMode ? '#fde68a' : undefined }}
                  onClick={() => {
                    const next = !blankMode;
                    setBlankMode(next);
                    setCode(getStarter(challenge, language, next));
                  }}
                >
                  {blankMode ? 'Show Reference' : 'Start Blank'}
                </button>
                {(['python', 'cpp', 'java'] as const).map(l => (
                  <button
                    key={l}
                    className="btn-secondary"
                    onClick={() => switchLang(l)}
                    style={{ borderColor: language === l ? '#7c86f8' : '#1e2637', color: language === l ? '#eef2ff' : undefined }}
                  >
                    {l === 'cpp' ? 'C++' : l === 'java' ? 'Java' : 'Python'}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={code}
              onChange={e => setCode(e.target.value)}
              rows={14}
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
                resize: 'vertical',
              }}
            />

            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <button className="btn-primary" onClick={submitSolution} disabled={submitting || loading} style={{ background: '#6366f1' }}>
                {submitting ? <Loader2 size={15} /> : <CheckCircle2 size={15} />}{' '}
                {submitting ? 'Evaluating Submission...' : 'Submit (All Tests)'}
              </button>
              <button className="btn-secondary" onClick={run} disabled={loading || submitting}>
                {loading ? <Loader2 size={15} /> : <Play size={15} />}{' '}
                {loading ? 'Running Trace...' : `Run & Trace`}
              </button>
              <button className="btn-secondary" onClick={requestHint} disabled={hintLoading}>
                <Lightbulb size={15} style={{ color: '#fbbf24' }} />{' '}
                {hintLoading ? 'Thinking...' : `Get Socratic Hint${hintsUsed > 0 ? ` (${hintsUsed})` : ''}`}
              </button>
              {language === 'python' && (
                <button
                  className="btn-secondary"
                  onClick={async () => {
                    try {
                      const ce = await api<{ found: boolean; input?: string; reason: string }>('/api/judge/counterexample', {
                        method: 'POST',
                        body: JSON.stringify({ code, problem_id: challenge.id }),
                      });
                      setCounterexample(ce);
                      if (ce.found && ce.input) {
                        saveExecutionSession({
                          language: 'python',
                          code,
                          input: ce.input,
                          target: challenge.target,
                          trace: { algorithm_name: challenge.algorithm, language: 'python', steps: [], provider_used: 'counterexample', explanation_summary: ce.reason, events: [] },
                          selectedStep: 0,
                          source: 'practice',
                        });
                      }
                    } catch { /* ignore */ }
                  }}
                >
                  Find Counterexample
                </button>
              )}
              <button className="btn-secondary" onClick={() => setShowMentorDrawer(true)}>
                <Sparkles size={15} style={{ color: '#c084fc' }} /> Ask Socratic Mentor
              </button>
            </div>
            {/* Contextual Socratic Mentor Drawer */}
            <AnimatePresence>
              {showMentorDrawer && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  style={{
                    marginTop: 12,
                    padding: 16,
                    borderRadius: 10,
                    background: '#090d16',
                    border: '1px solid #7c86f8',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Brain size={16} style={{ color: '#a78bfa' }} />
                      <b style={{ color: '#eef2ff', fontSize: 13 }}>Socratic AI Mentor (Context-Aware)</b>
                    </div>
                    <button className="btn-secondary" style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => setShowMentorDrawer(false)}>
                      ✕ Close
                    </button>
                  </div>

                  {/* Quick Inquiry Prompts */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {[
                      'Why did this test fail?',
                      'Give me a progressive hint',
                      'Explain the time complexity',
                      'What invariant is violated?'
                    ].map((prompt, pIdx) => (
                      <button
                        key={pIdx}
                        onClick={() => askMentorQuestion(prompt)}
                        style={{
                          fontSize: 10,
                          background: 'rgba(124, 134, 248, 0.1)',
                          border: '1px solid #3b4263',
                          color: '#bdc4ff',
                          padding: '3px 8px',
                          borderRadius: 4,
                          cursor: 'pointer'
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>

                  {/* Chat Message Scroll */}
                  <div style={{ maxHeight: 200, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, padding: 4 }}>
                    {mentorChat.map((msg, mIdx) => (
                      <div
                        key={mIdx}
                        style={{
                          alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                          maxWidth: '85%',
                          padding: '8px 12px',
                          borderRadius: 8,
                          fontSize: 12,
                          background: msg.role === 'user' ? '#1e263d' : '#111726',
                          border: msg.role === 'user' ? '1px solid #384260' : '1px solid #232c42',
                          color: msg.role === 'user' ? '#eef2ff' : '#cbd5e1'
                        }}
                      >
                        {msg.text}
                      </div>
                    ))}
                    {mentorLoading && (
                      <div style={{ fontSize: 11, color: '#9da7ff', fontStyle: 'italic' }}>
                        Mentor is analyzing code invariants...
                      </div>
                    )}
                  </div>

                  {/* Input Form */}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      value={mentorInput}
                      onChange={e => setMentorInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && askMentorQuestion()}
                      placeholder="Ask the mentor a question..."
                      style={{
                        flex: 1,
                        background: '#040711',
                        border: '1px solid #1e2637',
                        borderRadius: 6,
                        color: '#eef2ff',
                        padding: '6px 10px',
                        fontSize: 11
                      }}
                    />
                    <button
                      className="btn-primary"
                      onClick={() => askMentorQuestion()}
                      disabled={mentorLoading}
                      style={{ padding: '6px 12px', fontSize: 11 }}
                    >
                      Ask
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {codeReview && (
              <div style={{ marginTop: 12, padding: 14, borderRadius: 8, border: '1px solid #7c86f8', background: 'rgba(124,134,248,0.07)', fontSize: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                  <b style={{ color: '#eef2ff', fontSize: 14 }}>AI CODE REVIEW: {codeReview.overall_score}/100</b>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span style={{ background: '#111724', border: '1px solid #275747', padding: '2px 8px', borderRadius: 4, color: '#64d98b', fontSize: 11 }}>
                      TIME: {codeReview.estimated_time_complexity || 'O(n)'}
                    </span>
                    <span style={{ background: '#111724', border: '1px solid #1e2637', padding: '2px 8px', borderRadius: 4, color: '#9da7ff', fontSize: 11 }}>
                      SPACE: {codeReview.estimated_space_complexity || 'O(1)'}
                    </span>
                    <span style={{ background: '#111724', border: '1px solid #7c86f8', padding: '2px 8px', borderRadius: 4, color: '#c3c9d7', fontSize: 11 }}>
                      PATTERN: {codeReview.detected_pattern}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 6, marginBottom: 10 }}>
                  {Object.entries(codeReview.scores || {}).map(([k, v]) => (
                    <div key={k} style={{ padding: '6px 8px', borderRadius: 6, background: '#0b0f19', border: '1px solid #1e2637' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#8e98ae' }}>
                        <span>{k.replace(/_/g, ' ')}</span>
                        <b style={{ color: (v as number) >= 8 ? '#64d98b' : (v as number) >= 6 ? '#fbbf24' : '#f87171' }}>{v}/10</b>
                      </div>
                      <div style={{ height: 4, background: '#1e2637', borderRadius: 2, marginTop: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, ((v as number) / 10) * 100)}%`, height: '100%', background: (v as number) >= 8 ? '#64d98b' : (v as number) >= 6 ? '#fbbf24' : '#f87171' }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ color: '#d8deee', marginBottom: 6 }}>{codeReview.personalized_explanation}</div>
                {codeReview.strengths?.length > 0 && (
                  <div style={{ color: '#86efac', fontSize: 11, marginTop: 4 }}>
                    <b>Strengths:</b> {codeReview.strengths.join(' • ')}
                  </div>
                )}
                {codeReview.problems?.length > 0 && (
                  <div style={{ color: '#fca5a5', fontSize: 11, marginTop: 3 }}>
                    <b>Issues:</b> {codeReview.problems.join(' • ')}
                  </div>
                )}
                {codeReview.optimization_suggestions?.length > 0 && (
                  <div style={{ color: '#93c5fd', fontSize: 11, marginTop: 3 }}>
                    <b>Optimization:</b> {codeReview.optimization_suggestions.join(' • ')}
                  </div>
                )}
              </div>
            )}
            {submissionData?.learning_feedback && (
              <div style={{ marginTop: 10, padding: 12, borderRadius: 8, border: '1px solid #275747', background: 'rgba(39,87,71,0.18)', fontSize: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Brain size={14} style={{ color: '#64d98b' }} />
                    <b style={{ color: '#eef2ff' }}>Personal AI Mentor Feedback</b>
                  </div>
                  {submissionData.learning_feedback.updated_mastery !== undefined && (
                    <span style={{ color: '#64d98b', fontSize: 11, background: '#0b0f19', padding: '2px 8px', borderRadius: 4, border: '1px solid #275747' }}>
                      Topic Mastery: {submissionData.learning_feedback.updated_mastery.toFixed(0)}%
                    </span>
                  )}
                </div>
                {submissionData.learning_feedback.active_mistake && (
                  <div style={{ marginTop: 6, padding: '8px 10px', borderRadius: 6, background: '#0b0f19', border: '1px solid #374151' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ color: '#f87171', fontWeight: 600 }}>
                        ⚠️ Mistake Memory: {submissionData.learning_feedback.active_mistake.title}
                      </span>
                      <span style={{ fontSize: 10, textTransform: 'uppercase', color: '#ffb66f' }}>
                        {submissionData.learning_feedback.active_mistake.severity} severity · {submissionData.learning_feedback.active_mistake.trend}
                      </span>
                    </div>
                    <p style={{ color: '#94a3b8', fontSize: 11, margin: 0 }}>
                      <b>Mentor Remedy:</b> {submissionData.learning_feedback.active_mistake.remedy}
                    </p>
                  </div>
                )}
                <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                  <Link href="/progress" style={{ color: '#9da7ff', fontSize: 11, textDecoration: 'underline' }}>
                    View full learning profile &amp; roadmap →
                  </Link>
                </div>
              </div>
            )}
            {/* Custom Test Input */}
            <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
              <input
                value={customInput}
                onChange={e => setCustomInput(e.target.value)}
                placeholder={`Custom input (e.g. ${challenge.input})`}
                style={{ flex: 1, minWidth: 180, background: '#080b12', border: '1px solid #1e2637', borderRadius: 6, color: '#eef2ff', padding: '6px 10px', fontSize: 11 }}
              />
              {challenge.target !== undefined && (
                <input
                  value={customTarget}
                  onChange={e => setCustomTarget(e.target.value)}
                  placeholder={`Target (${challenge.target})`}
                  style={{ width: 95, background: '#080b12', border: '1px solid #1e2637', borderRadius: 6, color: '#eef2ff', padding: '6px 10px', fontSize: 11 }}
                />
              )}
              <button
                className="btn-secondary"
                style={{ fontSize: 11 }}
                onClick={async () => {
                  if (!customInput.trim()) return;
                  try {
                    const t = await api<Trace>('/api/ai/visualize-code', {
                      method: 'POST',
                      body: JSON.stringify({ code, language, input_data: customInput, target: customTarget ? Number(customTarget) : challenge.target, algorithm_name: challenge.algorithm }),
                    });
                    setTrace(t);
                  } catch { /* ignore */ }
                }}
              >
                Run Custom Input
              </button>
            </div>
            {masteryDelta && (
              <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: 'rgba(100,217,139,0.08)', border: '1px solid #275747', fontSize: 12, color: '#86efac' }}>
                <b>LangGraph Mastery Update:</b> {masteryDelta.label} {masteryDelta.before}% → {masteryDelta.after}%
              </div>
            )}
            {counterexample && (
              <div style={{ marginTop: 10, padding: 10, borderRadius: 8, border: `1px solid ${counterexample.found ? '#f87171' : '#275747'}`, background: counterexample.found ? 'rgba(248,113,113,0.06)' : 'rgba(100,217,139,0.06)', fontSize: 12, color: counterexample.found ? '#fecaca' : '#86efac', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span>{counterexample.reason}</span>
                {counterexample.found && (
                  <button className="btn-secondary" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => router.push('/playground/debugger')}>
                    Debug Failing Input →
                  </button>
                )}
              </div>
            )}

            {hintText && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                style={{ marginTop: 12, padding: 12, border: '1px solid #fbbf24', background: 'rgba(251,191,36,0.06)', borderRadius: 8, color: '#fde68a', fontSize: 12 }}
              >
                <b>{hintLevelLabel || `Hint #${hintsUsed}`} (Level {hintsUsed}/5):</b> {hintText}
              </motion.div>
            )}

            {nlpFeedback && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                style={{ marginTop: 12, padding: 12, border: '1px solid #7c86f8', background: 'rgba(124,134,248,0.07)', borderRadius: 8, fontSize: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <b style={{ color: '#9da7ff' }}>AI Mentor Feedback</b>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn-secondary" style={{ fontSize: 10, padding: '3px 8px' }} onClick={() => speakText(nlpFeedback.voice_summary)}>
                      <Volume2 size={11} /> Speak
                    </button>
                    <button className="btn-secondary" style={{ fontSize: 10, padding: '3px 8px' }} onClick={() => cancelNarration()}>
                      <VolumeX size={11} /> Stop
                    </button>
                  </div>
                </div>
                {nlpFeedback.complexity_explanation && (
                  <div style={{ color: '#86efac', marginBottom: 4 }}>
                    <b>Complexity:</b> {nlpFeedback.complexity_explanation.explanation}
                  </div>
                )}
                <div style={{ color: '#c3c9d7' }}><b>Next Step:</b> {nlpFeedback.next_step}</div>
              </motion.div>
            )}

            {error && (
              <div style={{ marginTop: 12, padding: 12, border: '1px solid #f87171', borderRadius: 8, color: '#fca5a5' }}>
                {error}
              </div>
            )}
          </motion.div>

          {/* Tabbed Analysis Dashboard for Submission / Test Suite */}
          {(testResults.length > 0 || submissionData || codeReview) && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="panel"
              style={{ padding: 18 }}
            >
              {/* Tab Headers */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, borderBottom: '1px solid #1e2637', paddingBottom: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                {[
                  { id: 'tests', label: `TESTS (${testResults.filter(r => r.passed).length}/${testResults.length})` },
                  { id: 'review', label: 'CODE REVIEW' },
                  { id: 'complexity', label: 'COMPLEXITY' },
                  { id: 'pattern', label: 'PATTERN' },
                  { id: 'learning', label: 'LEARNING & MENTOR' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveAnalysisTab(tab.id as any)}
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '5px 12px',
                      borderRadius: 6,
                      background: activeAnalysisTab === tab.id ? '#1e263d' : 'transparent',
                      color: activeAnalysisTab === tab.id ? '#eef2ff' : '#8e98ae',
                      border: activeAnalysisTab === tab.id ? '1px solid #7c86f8' : '1px solid transparent',
                      cursor: 'pointer'
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: TESTS */}
              {activeAnalysisTab === 'tests' && (
                <div>
                  <span className="eyebrow">TEST SUITE RESULTS ({testResults.filter(r => r.passed).length}/{testResults.length} PASSED)</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginTop: 10 }}>
                    {testResults.map((r, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.05 }}
                        className="card"
                        style={{
                          padding: 10,
                          borderColor: r.passed ? '#275747' : '#f87171',
                          background: r.passed ? 'rgba(100,217,139,0.06)' : 'rgba(248,113,113,0.06)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                          <b style={{ color: '#eef2ff' }}>{r.label}</b>
                          <span style={{ color: r.passed ? '#64d98b' : '#f87171', fontWeight: 700 }}>
                            {r.verdict}
                          </span>
                        </div>
                        <div style={{ fontSize: 10, color: '#8e98ae', marginTop: 3 }}>
                          {r.isEdge ? 'Edge Case' : 'Standard'}{r.runtimeMs != null ? ` · ${r.runtimeMs} ms` : ''}
                        </div>
                        {!r.passed && (
                          <div style={{ fontSize: 10, color: '#fecaca', marginTop: 6, fontFamily: 'JetBrains Mono, monospace' }}>
                            <div>In: [{r.input}]</div>
                            {r.actual && <div>Out: [{r.actual.join(', ')}]</div>}
                            <div>Exp: [{r.expected.join(', ')}]</div>
                            {r.error && <div>Err: {r.error}</div>}
                            <button
                              className="btn-secondary"
                              style={{
                                fontSize: 10,
                                padding: '4px 8px',
                                marginTop: 6,
                                borderColor: '#f87171',
                                color: '#fecaca',
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                              }}
                              onClick={() => {
                                saveExecutionSession({
                                  language,
                                  code,
                                  input: r.input,
                                  target: challenge.target,
                                  trace: {
                                    algorithm_name: challenge.algorithm,
                                    language,
                                    steps: [],
                                    provider_used: 'failed-test',
                                    explanation_summary: r.error || `Failed test: ${r.label}. Inspect pointer updates or invariant checks.`,
                                    events: [],
                                  },
                                  selectedStep: 0,
                                  source: 'practice',
                                });
                                router.push('/playground/debugger');
                              }}
                            >
                              🐞 Visualize Failure in Debugger →
                            </button>
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 2: CODE REVIEW */}
              {activeAnalysisTab === 'review' && (
                <div>
                  {codeReview ? (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <span className="eyebrow">DETERMINISTIC EVALUATION SCORE</span>
                          <h3 style={{ fontSize: 20, fontWeight: 900, color: '#eef2ff', margin: '4px 0' }}>
                            Overall Score: <span style={{ color: codeReview.overall_score >= 80 ? '#64d98b' : '#ffb66f' }}>{codeReview.overall_score}/100</span>
                          </h3>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <span style={{ background: '#111724', border: '1px solid #275747', padding: '2px 8px', borderRadius: 4, color: '#64d98b', fontSize: 11 }}>
                            TIME: {codeReview.estimated_time_complexity || 'O(n)'}
                          </span>
                          <span style={{ background: '#111724', border: '1px solid #1e2637', padding: '2px 8px', borderRadius: 4, color: '#9da7ff', fontSize: 11 }}>
                            SPACE: {codeReview.estimated_space_complexity || 'O(1)'}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, marginBottom: 14 }}>
                        {Object.entries(codeReview.scores || {}).map(([k, v]) => (
                          <div key={k} style={{ padding: '8px 10px', borderRadius: 6, background: '#0b0f19', border: '1px solid #1e2637' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#8e98ae' }}>
                              <span>{k.replace(/_/g, ' ')}</span>
                              <b style={{ color: (v as number) >= 8 ? '#64d98b' : (v as number) >= 6 ? '#fbbf24' : '#f87171' }}>{v}/10</b>
                            </div>
                            <div style={{ height: 4, background: '#1e2637', borderRadius: 2, marginTop: 6, overflow: 'hidden' }}>
                              <div style={{ width: `${Math.min(100, ((v as number) / 10) * 100)}%`, height: '100%', background: (v as number) >= 8 ? '#64d98b' : (v as number) >= 6 ? '#fbbf24' : '#f87171' }} />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div style={{ color: '#d8deee', fontSize: 13, lineHeight: 1.5, marginBottom: 12 }}>
                        {codeReview.personalized_explanation}
                      </div>

                      {codeReview.strengths?.length > 0 && (
                        <div style={{ color: '#86efac', fontSize: 12, marginBottom: 6 }}>
                          <b>Strengths:</b> {codeReview.strengths.join(' • ')}
                        </div>
                      )}
                      {codeReview.problems?.length > 0 && (
                        <div style={{ color: '#fca5a5', fontSize: 12, marginBottom: 6 }}>
                          <b>Issues:</b> {codeReview.problems.join(' • ')}
                        </div>
                      )}
                      {codeReview.optimization_suggestions?.length > 0 && (
                        <div style={{ color: '#93c5fd', fontSize: 12 }}>
                          <b>Optimization:</b> {codeReview.optimization_suggestions.join(' • ')}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ color: '#8e98ae', fontSize: 13, padding: 12 }}>
                      Submit your solution or click &quot;Run&quot; to generate deterministic code review scores.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: COMPLEXITY */}
              {activeAnalysisTab === 'complexity' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                  <div className="card" style={{ padding: 14, background: '#0b0f19' }}>
                    <span className="eyebrow" style={{ color: '#64d98b' }}>TIME COMPLEXITY</span>
                    <h4 style={{ fontSize: 24, fontWeight: 900, color: '#eef2ff', margin: '6px 0' }}>
                      {submissionData?.complexity?.time_complexity || codeReview?.estimated_time_complexity || 'O(n)'}
                    </h4>
                    <p style={{ color: '#cbd5e1', fontSize: 12, margin: 0 }}>
                      {submissionData?.complexity?.explanation || 'Estimated based on loop hierarchy and operation count per iteration.'}
                    </p>
                  </div>

                  <div className="card" style={{ padding: 14, background: '#0b0f19' }}>
                    <span className="eyebrow" style={{ color: '#9da7ff' }}>AUXILIARY SPACE</span>
                    <h4 style={{ fontSize: 24, fontWeight: 900, color: '#eef2ff', margin: '6px 0' }}>
                      {submissionData?.complexity?.space_complexity || codeReview?.estimated_space_complexity || 'O(1)'}
                    </h4>
                    <p style={{ color: '#cbd5e1', fontSize: 12, margin: 0 }}>
                      Auxiliary allocated memory during algorithm execution.
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 4: PATTERN */}
              {activeAnalysisTab === 'pattern' && (
                <div className="card" style={{ padding: 16, background: '#0b0f19' }}>
                  <span className="eyebrow" style={{ color: '#c084fc' }}>DETECTED DSA PATTERN</span>
                  <h4 style={{ fontSize: 20, fontWeight: 800, color: '#eef2ff', margin: '6px 0 10px' }}>
                    {submissionData?.pattern?.pattern || codeReview?.detected_pattern || challenge.pattern}
                  </h4>
                  <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.5 }}>
                    <b>Evidence matched:</b> {challenge.prompt}
                  </div>
                </div>
              )}

              {/* TAB 5: LEARNING & MENTOR */}
              {activeAnalysisTab === 'learning' && (
                <div>
                  {submissionData?.learning_feedback ? (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Brain size={16} style={{ color: '#64d98b' }} />
                          <b style={{ color: '#eef2ff', fontSize: 14 }}>Personal AI Mentor Loop Update</b>
                        </div>
                        {submissionData.learning_feedback.updated_mastery !== undefined && (
                          <span style={{ color: '#64d98b', fontSize: 11, background: '#0b0f19', padding: '2px 8px', borderRadius: 4, border: '1px solid #275747' }}>
                            Updated Mastery: {submissionData.learning_feedback.updated_mastery.toFixed(0)}%
                          </span>
                        )}
                      </div>

                      {submissionData.learning_feedback.active_mistake && (
                        <div style={{ padding: 12, borderRadius: 8, background: '#0b0f19', border: '1px solid #374151', marginBottom: 12 }}>
                          <span style={{ color: '#f87171', fontWeight: 700, display: 'block', marginBottom: 4 }}>
                            ⚠️ Recurring Mistake Pattern: {submissionData.learning_feedback.active_mistake.title}
                          </span>
                          <p style={{ color: '#cbd5e1', fontSize: 12, margin: 0 }}>
                            <b>Remedy:</b> {submissionData.learning_feedback.active_mistake.remedy}
                          </p>
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                        <Link href="/progress" className="btn-secondary" style={{ fontSize: 11 }}>
                          View My Mistakes &amp; Profile →
                        </Link>
                        <Link href="/learn" className="btn-secondary" style={{ fontSize: 11 }}>
                          View Updated Roadmap →
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div style={{ color: '#8e98ae', fontSize: 13, padding: 12 }}>
                      Submit your solution to record this attempt in Mistake Memory and calculate Bayesian Knowledge Tracing updates.
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {trace && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn-primary" onClick={() => router.push('/playground?resume=1')} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={14} /> Animate this run in Playground
                </button>
                <button className="btn-secondary" onClick={() => router.push('/playground/debugger')}>
                  Debug this run
                </button>
              </div>
              <div className="panel" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {status === 'pass' ? (
                      <CheckCircle2 color="#64d98b" />
                    ) : status === 'unverified' || status === 'edge_fail' ? (
                      <AlertCircle color="#fbbf24" />
                    ) : (
                      <XCircle color="#f87171" />
                    )}
                    <div>
                      <b style={{ color: status === 'pass' ? '#64d98b' : status === 'unverified' || status === 'edge_fail' ? '#fbbf24' : '#f87171' }}>
                        {status === 'pass'
                          ? 'ALL TESTS PASSED'
                          : status === 'edge_fail'
                          ? 'EDGE CASE FAILURE'
                          : status === 'unverified'
                          ? 'UNVERIFIED'
                          : 'NEEDS REVIEW'}
                      </b>
                      <div style={{ fontSize: 11, color: '#8e98ae' }}>
                        Trace provider: {trace.provider_used} • {trace.steps.length} events
                      </div>
                    </div>
                  </div>
                  <Code2 size={20} color="#7c86f8" />
                </div>

                {status === 'unverified' && (
                  <div style={{ margin: '10px 0', padding: 10, border: '1px solid #fbbf24', borderRadius: 8, color: '#fde68a', fontSize: 12 }}>
                    This trace is not an execution of your code, so it cannot prove your solution is correct. {trace.trace_notice} Run the Python version for a real, verified result.
                  </div>
                )}
                {status === 'review' && trace.trace_notice && (
                  <div style={{ margin: '10px 0', padding: 10, border: '1px solid #f87171', borderRadius: 8, color: '#fecaca', fontSize: 12 }}>
                    {trace.trace_notice}
                  </div>
                )}
                <p className="body-text" style={{ fontSize: 12 }}>{trace.explanation_summary}</p>
                <div style={{ maxHeight: 250, overflow: 'auto', display: 'grid', gap: 6 }}>
                  {trace.steps.map(s => (
                    <div key={s.step} className="card" style={{ padding: 10, display: 'grid', gridTemplateColumns: '55px 65px 1fr', gap: 8, fontSize: 11 }}>
                      <span style={{ color: '#8e98ae' }}>#{s.step}</span>
                      <span style={{ color: '#9da7ff' }}>line {s.line}</span>
                      <span style={{ color: '#c3c9d7' }}>{s.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense fallback={<div className="page-container"><p className="body-text">Loading Practice Lab...</p></div>}>
      <PracticeContent />
    </Suspense>
  );
}
