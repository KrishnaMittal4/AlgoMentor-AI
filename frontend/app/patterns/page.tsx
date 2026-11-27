'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { BrainCircuit, Database, Loader2, RefreshCw, Search, Sparkles, BookOpen, Play, Target, Zap, CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { learningStore } from '../../lib/learningStore';
import { ALL_PATTERNS, QUESTION_BANK } from '../../lib/questionBank';

type Prediction = { pattern: string; confidence: number };
type PatternResult = {
  recommended_pattern: string;
  confidence: number;
  reasoning_steps: string[];
  signals_matched: string[];
  time_complexity_target: string;
  space_complexity_target: string;
  provider_used: string;
  top_predictions?: Prediction[];
};

const SIGNALS = [
  'Contiguous subarray / substring',
  'Fixed window length',
  'Dynamic window length',
  'Sorted array',
  'Opposite ends pointers',
  'Monotonic search space',
  'Overlapping subproblems',
  'Optimal substructure',
  'Matrix / grid graph',
  'Level-by-level exploration',
  'LIFO / matching',
  'Frequency / complement lookup',
  'Adjacent swaps',
  'Minimum selection',
];

const TRIGGER_WORDS = /\b(contiguous|substring|subarray|window|sorted|monotonic|pivot|peak|minimum|maximum|fewest|ways|distinct|unique|level|tree|bst|graph|shortest|islands|stack|greater|smaller|brackets|duplicate|anagram|frequency|pair|triplet|target|pointers)\b/gi;

function HighlightedProblem({ text }: { text: string }) {
  const parts = text.split(TRIGGER_WORDS);
  return (
    <p style={{ fontSize: 12, color: '#c3c9d7', lineHeight: 1.6, margin: 0 }}>
      {parts.map((part, i) =>
        TRIGGER_WORDS.test(part) ? (
          <mark key={i} style={{ background: 'rgba(124,134,248,0.28)', color: '#eef2ff', padding: '1px 4px', borderRadius: 4 }}>
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </p>
  );
}

export default function PatternsPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'analyze' | 'drill'>('analyze');

  // Analyzer state
  const [title, setTitle] = useState(QUESTION_BANK[0].name);
  const [description, setDescription] = useState(QUESTION_BANK[0].prompt);
  const [selected, setSelected] = useState<string[]>(QUESTION_BANK[0].signals);
  const [sampleFilter, setSampleFilter] = useState<string>('All');
  const [userGuess, setUserGuess] = useState<string>('');
  const [masteryUpdate, setMasteryUpdate] = useState<{ before: number; after: number; pattern: string } | null>(null);
  const [result, setResult] = useState<PatternResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Drill mode state (full 45-question bank, filterable by any pattern)
  const [drillFilter, setDrillFilter] = useState<string>('All');
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillPick, setDrillPick] = useState<string | null>(null);
  const [drillFeedback, setDrillFeedback] = useState<{ correct: boolean; expected: string; before: number; after?: number } | null>(null);

  const visibleSamples = useMemo(
    () => (sampleFilter === 'All' ? QUESTION_BANK : QUESTION_BANK.filter(q => q.pattern === sampleFilter)),
    [sampleFilter]
  );

  const drillPool = useMemo(
    () => (drillFilter === 'All' ? QUESTION_BANK : QUESTION_BANK.filter(q => q.pattern === drillFilter)),
    [drillFilter]
  );

  const currentDrill = drillPool[drillIdx % Math.max(1, drillPool.length)] || QUESTION_BANK[0];

  const predictions = useMemo(
    () =>
      result?.top_predictions?.length
        ? result.top_predictions
        : result
        ? [{ pattern: result.recommended_pattern, confidence: result.confidence }]
        : [],
    [result]
  );

  const analyze = async () => {
    if (!description.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setMasteryUpdate(null);
    try {
      const data = await api<PatternResult>('/api/ai/pattern', {
        method: 'POST',
        body: JSON.stringify({
          problem_title: title || 'Untitled problem',
          problem_description: description,
          selected_signals: selected,
        }),
      });
      setResult(data);
      if (userGuess) {
        const isCorrect =
          data.recommended_pattern.toLowerCase().includes(userGuess.toLowerCase()) ||
          userGuess.toLowerCase().includes(data.recommended_pattern.toLowerCase());
        const patKey = `pattern:${data.recommended_pattern}`;
        const before = learningStore.getMasteryForKey(patKey);
        const analysis = await learningStore.submitEvent({
          event_type: isCorrect ? 'PATTERN_CORRECT' : 'PATTERN_INCORRECT',
          algorithm: title ? title.toLowerCase().replace(/\s+/g, '_') : 'pattern_recognition',
          pattern: data.recommended_pattern,
          concept: 'pattern_recognition',
          outcome: isCorrect ? 'success' : 'failure',
          source_feature: 'pattern',
        });
        const after = analysis?.updated_mastery?.[patKey];
        if (typeof after === 'number') {
          setMasteryUpdate({ before: Math.round(before), after: Math.round(after), pattern: data.recommended_pattern });
        }
      }
    } catch (e) {
      setError(
        `Pattern analysis is unavailable because the backend request failed (${e instanceof Error ? e.message : 'unknown error'}). No prediction was fabricated. Start the FastAPI backend and retry.`
      );
    } finally {
      setLoading(false);
    }
  };

  const submitDrillAnswer = async (choice: string) => {
    if (drillPick) return;
    setDrillPick(choice);
    const isCorrect = choice === currentDrill.pattern;
    const patKey = `pattern:${currentDrill.pattern}`;
    const before = Math.round(learningStore.getMasteryForKey(patKey));
    const analysis = await learningStore.submitEvent({
      event_type: isCorrect ? 'PATTERN_CORRECT' : 'PATTERN_INCORRECT',
      algorithm: currentDrill.name.toLowerCase().replace(/\s+/g, '_'),
      pattern: currentDrill.pattern,
      concept: 'pattern_recognition',
      outcome: isCorrect ? 'success' : 'failure',
      source_feature: 'pattern_drill',
    });
    const after = analysis?.updated_mastery?.[patKey];
    setDrillFeedback({
      correct: isCorrect,
      expected: currentDrill.pattern,
      before,
      after: typeof after === 'number' ? Math.round(after) : undefined,
    });
  };

  const nextDrill = () => {
    setDrillIdx(i => (i + 1) % Math.max(1, drillPool.length));
    setDrillPick(null);
    setDrillFeedback(null);
  };

  return (
    <div className="page-container">
      <header style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <BrainCircuit size={24} style={{ color: '#7c86f8' }} />
            <span className="eyebrow">ALL {ALL_PATTERNS.length} PATTERNS • {QUESTION_BANK.length} PROBLEMS • ANIMATED DRILLS</span>
          </div>
          <h1 className="heading-xl" style={{ margin: '8px 0 6px' }}>Pattern Detector</h1>
          <p className="body-text">
            Explore all {QUESTION_BANK.length} problems across {ALL_PATTERNS.length} DSA patterns, analyze signals with ML, or train in Pattern Drill mode.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className={mode === 'analyze' ? 'btn-primary' : 'btn-secondary'} onClick={() => setMode('analyze')}>
            <Search size={14} /> Analyzer
          </button>
          <button className={mode === 'drill' ? 'btn-primary' : 'btn-secondary'} onClick={() => setMode('drill')}>
            <Zap size={14} /> Pattern Drill ({drillPool.length})
          </button>
        </div>
      </header>

      {mode === 'drill' ? (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
            <button
              className={drillFilter === 'All' ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: 11, padding: '5px 10px' }}
              onClick={() => { setDrillFilter('All'); setDrillIdx(0); setDrillPick(null); setDrillFeedback(null); }}
            >
              All ({QUESTION_BANK.length})
            </button>
            {ALL_PATTERNS.map(p => (
              <button
                key={p}
                className={drillFilter === p ? 'btn-primary' : 'btn-secondary'}
                style={{ fontSize: 11, padding: '5px 10px' }}
                onClick={() => { setDrillFilter(p); setDrillIdx(0); setDrillPick(null); setDrillFeedback(null); }}
              >
                {p} ({QUESTION_BANK.filter(q => q.pattern === p).length})
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentDrill.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.2 }}
                className="panel"
                style={{ padding: 22 }}
              >
                <span className="eyebrow">
                  DRILL #{(drillIdx % Math.max(1, drillPool.length)) + 1} OF {drillPool.length} · {currentDrill.difficulty.toUpperCase()}
                </span>
                <h2 style={{ margin: '8px 0', color: '#eef2ff' }}>{currentDrill.name}</h2>
                <p className="body-text" style={{ fontSize: 13 }}>{currentDrill.prompt}</p>
                <div style={{ marginTop: 12, fontSize: 12, color: '#8e98ae' }}>
                  Sample Input: <code style={{ color: '#9da7ff' }}>[{currentDrill.input}]</code>
                </div>
                <div style={{ marginTop: 14 }}>
                  <span className="eyebrow">PROBLEM SIGNALS</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {currentDrill.signals.map(s => (
                      <span key={s} style={{ padding: '5px 9px', borderRadius: 6, background: '#111724', color: '#9da7ff', fontSize: 11 }}>
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="panel" style={{ padding: 22 }}>
              <span className="eyebrow">WHICH PATTERN FITS BEST?</span>
              <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                {ALL_PATTERNS.map(p => {
                  const picked = drillPick === p;
                  const isAns = p === currentDrill.pattern;
                  let border = '#1e2637';
                  if (drillFeedback) {
                    if (isAns) border = '#64d98b';
                    else if (picked) border = '#f87171';
                  }
                  return (
                    <motion.button
                      key={p}
                      whileHover={!drillFeedback ? { scale: 1.01 } : undefined}
                      whileTap={!drillFeedback ? { scale: 0.99 } : undefined}
                      className="card"
                      onClick={() => submitDrillAnswer(p)}
                      disabled={!!drillFeedback}
                      style={{ textAlign: 'left', cursor: drillFeedback ? 'default' : 'pointer', borderColor: border, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <span style={{ color: '#eef2ff', fontSize: 13 }}>{p}</span>
                      {drillFeedback && isAns && <CheckCircle2 size={16} color="#64d98b" />}
                      {drillFeedback && picked && !isAns && <XCircle size={16} color="#f87171" />}
                    </motion.button>
                  );
                })}
              </div>

              {drillFeedback && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{ marginTop: 14, padding: 12, borderRadius: 8, border: `1px solid ${drillFeedback.correct ? '#275747' : '#f87171'}`, background: drillFeedback.correct ? 'rgba(100,217,139,0.08)' : 'rgba(248,113,113,0.08)' }}
                >
                  <b style={{ color: drillFeedback.correct ? '#64d98b' : '#f87171', fontSize: 13 }}>
                    {drillFeedback.correct ? '✓ Spot on!' : `✗ Expected: ${drillFeedback.expected}`}
                  </b>
                  {drillFeedback.after !== undefined && (
                    <div style={{ fontSize: 12, color: '#c3c9d7', marginTop: 4 }}>
                      {drillFeedback.expected} mastery: <b>{drillFeedback.before}% → {drillFeedback.after}%</b>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <button className="btn-primary" onClick={nextDrill} style={{ fontSize: 12 }}>Next Drill →</button>
                    <button
                      className="btn-secondary"
                      onClick={() => router.push(`/practice?pattern=${encodeURIComponent(drillFeedback.expected)}`)}
                      style={{ fontSize: 12 }}
                    >
                      <Target size={13} /> Practice {drillFeedback.expected}
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={() => router.push('/playground')}
                      style={{ fontSize: 12 }}
                    >
                      <Play size={13} /> Animate
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div className="panel" style={{ padding: 22 }}>
            <span className="eyebrow">PROBLEM</span>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Problem title"
              style={{ width: '100%', marginTop: 10, marginBottom: 10, padding: 12, borderRadius: 8, background: '#080b12', border: '1px solid #1e2637', color: '#eef2ff' }}
            />
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={5}
              placeholder="Paste the problem statement..."
              style={{ width: '100%', padding: 12, borderRadius: 8, background: '#080b12', border: '1px solid #1e2637', color: '#eef2ff', resize: 'vertical' }}
            />
            <div style={{ marginTop: 14 }}>
              <span className="eyebrow">ALL SIGNALS</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 9 }}>
                {SIGNALS.map(s => (
                  <button
                    key={s}
                    onClick={() => setSelected(v => (v.includes(s) ? v.filter(x => x !== s) : [...v, s]))}
                    className="btn-secondary"
                    style={{ fontSize: 11, borderColor: selected.includes(s) ? '#7c86f8' : '#1e2637', color: selected.includes(s) ? '#fff' : '#8e98ae' }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <span className="eyebrow">YOUR PATTERN GUESS (OPTIONAL — UPDATES MASTERY)</span>
              <select
                value={userGuess}
                onChange={e => setUserGuess(e.target.value)}
                style={{ width: '100%', marginTop: 8, padding: 10, borderRadius: 8, background: '#080b12', border: '1px solid #1e2637', color: '#eef2ff', fontSize: 12 }}
              >
                <option value="">Skip guess</option>
                {ALL_PATTERNS.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button className="btn-primary" onClick={analyze} disabled={loading}>
                {loading ? <Loader2 size={15} /> : <Search size={15} />} {loading ? 'Analyzing...' : 'Analyze Pattern'}
              </button>
              <button
                className="btn-secondary"
                onClick={() => {
                  setTitle('');
                  setDescription('');
                  setSelected([]);
                  setUserGuess('');
                  setMasteryUpdate(null);
                  setResult(null);
                  setError(null);
                }}
              >
                <RefreshCw size={14} /> Clear
              </button>
            </div>

            <div style={{ marginTop: 18 }}>
              <span className="eyebrow">PROBLEM BANK SAMPLES ({visibleSamples.length})</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8, marginBottom: 10 }}>
                <button
                  className={sampleFilter === 'All' ? 'btn-primary' : 'btn-secondary'}
                  style={{ fontSize: 10, padding: '4px 8px' }}
                  onClick={() => setSampleFilter('All')}
                >
                  All
                </button>
                {ALL_PATTERNS.map(p => (
                  <button
                    key={p}
                    className={sampleFilter === p ? 'btn-primary' : 'btn-secondary'}
                    style={{ fontSize: 10, padding: '4px 8px' }}
                    onClick={() => setSampleFilter(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div style={{ display: 'grid', gap: 7, maxHeight: 260, overflowY: 'auto' }}>
                {visibleSamples.map(s => (
                  <button
                    key={s.id}
                    className="card"
                    style={{ textAlign: 'left', cursor: 'pointer', padding: 10 }}
                    onClick={() => {
                      setTitle(s.name);
                      setDescription(s.prompt);
                      setSelected(s.signals);
                      setResult(null);
                      setError(null);
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <b style={{ color: '#eef2ff', fontSize: 12 }}>{s.name}</b>
                      <span style={{ fontSize: 10, color: '#9da7ff' }}>{s.pattern}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="panel" style={{ padding: 22 }}>
            {!result && !error && (
              <div style={{ padding: '70px 20px', textAlign: 'center', color: '#8e98ae' }}>
                <Sparkles size={30} style={{ margin: '0 auto 12px' }} />
                <p>Run the detector to see evidence-backed candidates.</p>
              </div>
            )}
            {error && (
              <div style={{ padding: 16, border: '1px solid #f87171', background: 'rgba(248,113,113,.08)', borderRadius: 9, color: '#fca5a5' }}>
                {error}
              </div>
            )}
            {result && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <span className="eyebrow">TOP MATCH</span>
                    <h2 style={{ margin: '5px 0', color: '#eef2ff' }}>{result.recommended_pattern}</h2>
                  </div>
                  <span style={{ fontSize: 11, color: '#9da7ff' }}>Provider: {result.provider_used}</span>
                </div>
                <div style={{ display: 'grid', gap: 10, margin: '18px 0' }}>
                  {predictions.map((p, i) => (
                    <div key={p.pattern}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#c3c9d7' }}>
                        <span>#{i + 1} {p.pattern}</span>
                        <b>{Math.round(p.confidence * 100)}%</b>
                      </div>
                      <div style={{ height: 7, background: '#111724', borderRadius: 20, overflow: 'hidden', marginTop: 5 }}>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(3, p.confidence * 100)}%` }}
                          transition={{ duration: 0.4, delay: i * 0.08 }}
                          style={{ height: '100%', background: '#7c86f8' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
                  <div className="card">
                    <small style={{ color: '#8e98ae' }}>Target Time</small>
                    <b style={{ display: 'block', color: '#eef2ff' }}>{result.time_complexity_target}</b>
                  </div>
                  <div className="card">
                    <small style={{ color: '#8e98ae' }}>Target Space</small>
                    <b style={{ display: 'block', color: '#eef2ff' }}>{result.space_complexity_target}</b>
                  </div>
                </div>
                <span className="eyebrow">DETECTED TRIGGER CLUES IN PROBLEM</span>
                <div style={{ margin: '8px 0 14px', padding: 10, borderRadius: 8, background: '#080b12', border: '1px solid #1e2637' }}>
                  <HighlightedProblem text={description} />
                </div>
                <span className="eyebrow">WHY</span>
                {result.reasoning_steps.map((x, i) => (
                  <p key={i} className="body-text" style={{ fontSize: 13 }}>• {x}</p>
                ))}
                <div style={{ marginTop: 14 }}>
                  <span className="eyebrow">MATCHED SIGNALS</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {result.signals_matched.map(x => (
                      <span key={x} style={{ padding: '5px 8px', borderRadius: 6, background: '#111724', color: '#c3c9d7', fontSize: 11 }}>
                        {x}
                      </span>
                    ))}
                  </div>
                </div>
                {masteryUpdate && (
                  <div style={{ marginTop: 14, padding: 10, borderRadius: 8, background: 'rgba(100,217,139,0.08)', border: '1px solid #275747', fontSize: 12, color: '#86efac' }}>
                    {masteryUpdate.pattern} mastery: <b>{masteryUpdate.before}% → {masteryUpdate.after}%</b>
                  </div>
                )}
                <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button className="btn-secondary" onClick={() => router.push('/learn')} style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <BookOpen size={14} /> Learn Pattern
                  </button>
                  <button className="btn-secondary" onClick={() => router.push('/playground')} style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Play size={14} /> Visualize Example
                  </button>
                  <button
                    className="btn-primary"
                    onClick={() => router.push(`/practice?pattern=${encodeURIComponent(result.recommended_pattern)}`)}
                    style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <Target size={14} /> Practice Pattern
                  </button>
                </div>
                <div style={{ marginTop: 16, display: 'flex', gap: 8, alignItems: 'center', color: '#8e98ae', fontSize: 11 }}>
                  <Database size={14} /> Confidence is model/provider output, not a guarantee of correctness.
                </div>
              </motion.div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
