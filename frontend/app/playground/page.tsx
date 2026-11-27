'use client';

import { loadExecutionSession } from '../../lib/execution-session';
import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  BrainCircuit, ChevronLeft, ChevronRight, Pause, Play,
  RotateCcw, Send, Volume2, VolumeX, SkipForward,
  Zap, MessageSquare, Lightbulb, HelpCircle, Columns, Maximize2, SplitSquareVertical,
  Sparkles, Code, PlayCircle, X, ArrowLeft, Shuffle, BarChart2, Swords
} from 'lucide-react';
import { api } from '../../lib/api';
import {
  algorithms, algorithmsByCategory, AlgorithmId, Step
} from '../../lib/traces';
import {
  speak, speakAsync, speakText, cancelNarration, setVoiceEnabled, setVoiceLanguage,
  setVoiceRate, estimateSpeechMs, NarrationLanguage,
  getAvailableVoices, setSelectedVoice, getSelectedVoiceURI,
  setTeachingTone, getTeachingTone, TeachingTone, testVoice
} from '../../lib/voice';
import { VisualCanvas } from '../../components/VisualCanvas';
import { buildTeachingBeats, teachingBeatLabel, TEACHING_BEAT_ALGORITHMS } from '../../lib/teachingBeats';
import { CodeEditorViewer } from '../../components/CodeEditorViewer';
import { learningStore } from '../../lib/learningStore';

const STARTER_TEMPLATES: Record<string, { code: string; lang: string; input: string }> = {
  bubble: {
    code: `def custom_bubble_sort(arr):
    n = len(arr)
    for i in range(n):
        for j in range(n - i - 1):
            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
    return arr`,
    lang: 'python',
    input: '8, 3, 7, 2, 5, 1'
  },
  two_pointers: {
    code: `def two_sum_sorted(arr, target):
    left, right = 0, len(arr) - 1
    while left < right:
        s = arr[left] + arr[right]
        if s == target:
            return [left, right]
        elif s < target:
            left += 1
        else:
            right -= 1
    return []`,
    lang: 'python',
    input: '2, 5, 8, 11, 15, 18'
  },
  sliding_window: {
    code: `function maxSumSubarray(nums, k) {
    let maxSum = 0, windowSum = 0;
    for (let i = 0; i < k; i++) windowSum += nums[i];
    maxSum = windowSum;
    for (let i = k; i < nums.length; i++) {
        windowSum += nums[i] - nums[i - k];
        maxSum = Math.max(maxSum, windowSum);
    }
    return maxSum;
}`,
    lang: 'javascript',
    input: '2, 1, 5, 1, 3, 2'
  },
  selection: {
    code: `void selectionSort(vector<int>& arr) {
    int n = arr.size();
    for (int i = 0; i < n - 1; ++i) {
        int minIdx = i;
        for (int j = i + 1; j < n; ++j) {
            if (arr[j] < arr[minIdx]) minIdx = j;
        }
        if (minIdx != i) swap(arr[i], arr[minIdx]);
    }
}`,
    lang: 'cpp',
    input: '29, 10, 14, 37, 13'
  }
};

const CATEGORIES = [
  'All', 'Sorting', 'Searching', 'Patterns', 'Data Structures', 'Trees', 'Graphs', 'Problem Solving', 'Optimization'
];

export default function PlaygroundPage() {
  // PHASE2_RESUME: shared Practice/Debugger execution handoff.
  const [handoffSession] = useState(() => typeof window !== 'undefined' ? loadExecutionSession() : null);
  const [algId, setAlgId] = useState<AlgorithmId>('binary');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [raw, setRaw] = useState('2,5,8,12,16,23,38');
  const [target, setTarget] = useState(23);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [viewMode, setViewMode] = useState<'split' | 'ide' | 'canvas' | 'code'>('split');
  const [q, setQ] = useState('Why does this step work?');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [voiceLang, setVoiceLang] = useState<NarrationLanguage>('english');
  const [voiceSpeed, setVoiceSpeed] = useState(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURIState] = useState<string>('');
  const [tone, setTone] = useState<TeachingTone>('mentor');
  const [lessonMode, setLessonMode] = useState<'teacher' | 'quick'>('teacher');
  const [beatIdx, setBeatIdx] = useState(0);
  const [predictionAnswer, setPredictionAnswer] = useState<number | null>(null);
  const [aiHighlights, setAiHighlights] = useState<number[]>([]);
  const [aiNodeHighlights, setAiNodeHighlights] = useState<string[]>([]);

  // AI Custom Code State
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const phase2Handoff = handoffSession;
  const [customCode, setCustomCode] = useState<string>(STARTER_TEMPLATES.bubble.code);
  const [customInputData, setCustomInputData] = useState<string>(STARTER_TEMPLATES.bubble.input);
  const [customLang, setCustomLang] = useState<string>('python');
  const [customTraceData, setCustomTraceData] = useState<any | null>(null);
  const [aiGenLoading, setAiGenLoading] = useState<boolean>(false);
  const [aiGenError, setAiGenError] = useState<string | null>(null);

  // Interview Mode State
  const [interviewMode, setInterviewMode] = useState<boolean>(false);
  const [interviewQ, setInterviewQ] = useState<string>('');
  const [interviewA, setInterviewA] = useState<string>('');
  const [interviewLoading, setInterviewLoading] = useState<boolean>(false);

  const isCustomMode = !!customTraceData;

  // Phase 2: resume the exact Practice/Debugger execution without rerunning it.
  useEffect(() => {
    if (typeof window === 'undefined' || !phase2Handoff) return;
    const resume = new URLSearchParams(window.location.search).get('resume');
    if (resume !== '1') return;
    setCustomCode(phase2Handoff.code || '');
    setCustomLang(phase2Handoff.language || 'python');
    setCustomInputData(phase2Handoff.input || '');
    if (phase2Handoff.trace) {
      setCustomTraceData(phase2Handoff.trace);
      setIdx(phase2Handoff.selectedStep || 0);
    }
  }, [phase2Handoff]);

  // Support deep links like /playground?alg=dp
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('alg') as AlgorithmId | null;
    if (param && algorithms[param]) {
      setAlgId(param);
    }
  }, []);

  const algDef = useMemo(() => {
    if (isCustomMode && customTraceData) {
      return {
        id: 'custom_ai' as any,
        name: customTraceData.algorithm_name || 'AI Custom Algorithm',
        category: 'AI Custom Code',
        code: customTraceData.code_lines || customCode.split('\n'),
        codeByLang: undefined,
        trace: () => customTraceData.steps,
        needsTarget: false,
        complexity: customTraceData.complexity || { time: 'O(n)', space: 'O(1)' },
        description: customTraceData.explanation_summary || 'Custom user code execution trace simulated and synchronized via LLM.'
      };
    }
    return algorithms[algId] || algorithms.binary;
  }, [isCustomMode, customTraceData, algId, customCode]);

  const nums = useMemo(() => {
    return raw.split(',').map(Number).filter(Number.isFinite).slice(0, 16);
  }, [raw]);

  const steps = useMemo(() => {
    if (isCustomMode && customTraceData?.steps) {
      return customTraceData.steps;
    }
    return algDef.trace(nums, target);
  }, [isCustomMode, customTraceData, algDef, nums, target]);

  const step: Step = steps[Math.min(idx, steps.length - 1)] || {
    array: [], active: [], line: 1, message: 'Ready.', vars: {}
  };

  const teachingBeats = useMemo(() => {
    if (isCustomMode || lessonMode === 'quick') return [];
    return buildTeachingBeats(algDef.id as AlgorithmId, step);
  }, [isCustomMode, lessonMode, algDef.id, step]);
  const activeBeat = teachingBeats[Math.min(beatIdx, Math.max(0, teachingBeats.length - 1))];
  const beatFocus = activeBeat?.focusIndices?.length ? activeBeat.focusIndices : aiHighlights;

  useEffect(() => { setBeatIdx(0); }, [idx, algId, lessonMode, isCustomMode]);

  // Reset inputs when switching standard algorithms
  useEffect(() => {
    if (isCustomMode) return;
    setIdx(0);
    setPlaying(false);
    setPredictionAnswer(null);
    setAiHighlights([]);
    setAiNodeHighlights([]);
    if (algId === 'binary') {
      setRaw('2,5,8,12,16,23,38'); setTarget(23);
    } else if (algId === 'linear_search') {
      setRaw('4,9,12,16,21,28'); setTarget(16);
    } else if (algId === 'bubble' || algId === 'selection_sort' || algId === 'insertion_sort') {
      setRaw('8,3,7,2,5');
    } else if (algId === 'sliding_window') {
      setRaw('2,1,5,1,3,2'); setTarget(3);
    } else if (algId === 'two_pointers') {
      setRaw('2,5,8,11,13,17'); setTarget(18);
    } else if (algId === 'prefix_sum') {
      setRaw('3,1,4,2,5');
    } else if (algId === 'bst') {
      setRaw('15,10,22,5,12,18,27'); setTarget(18);
    } else if (algId === 'linked_list') {
      setRaw('10,20,30,40');
    } else if (algId === 'stack' || algId === 'queue') {
      setRaw('10,25,40,55');
    } else if (algId === 'recursion') {
      setRaw('4');
    } else if (algId === 'dp') {
      setRaw('6');
    } else if (algId === 'two_sum') {
      setRaw('2,7,11,15'); setTarget(9);
    } else {
      setRaw('8,3,7,2,5');
    }
  }, [algId, isCustomMode]);

  // Narration-driven teaching loop. In Teacher mode, each deterministic
  // execution step is expanded into Focus -> Why -> Action beats. Quick mode
  // keeps the original one-narration-per-step behavior.
  const playbackRun = useRef(0);
  const wasPlayingRef = useRef(false);
  const lastManualIdxRef = useRef<number>(-1);

  useEffect(() => {
    if (!playing) return;
    wasPlayingRef.current = true;
    const runId = ++playbackRun.current;
    let disposed = false;
    const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

    const speakOrRead = async (english: string, hinglish: string) => {
      const text = voiceLang === 'hinglish' ? hinglish : english;
      setVoiceLanguage(voiceLang); setVoiceRate(voiceSpeed);
      if (voiceOn) await speakAsync({ english, hinglish });
      else await sleep(Math.max(650, Math.min(4200, estimateSpeechMs(text, 1))) / Math.max(0.5, speed));
    };

    const run = async () => {
      setPredictionAnswer(null);
      if (teachingBeats.length) {
        const beat = teachingBeats[beatIdx] || teachingBeats[0];
        await speakOrRead(beat.english, beat.hinglish);
        if (disposed || runId !== playbackRun.current) return;
        await sleep(Math.max(160, 380 / Math.max(0.5, speed)));
        if (disposed || runId !== playbackRun.current) return;
        if (beatIdx < teachingBeats.length - 1) { setBeatIdx(beatIdx + 1); return; }
      } else {
        const narration = step.narration;
        if (narration) await speakOrRead(narration.english, narration.hinglish);
        else await sleep(Math.max(650, Math.min(4200, estimateSpeechMs(step.message || '', 1))) / Math.max(0.5, speed));
      }
      if (disposed || runId !== playbackRun.current) return;
      await sleep(Math.max(180, 500 / Math.max(0.5, speed)));
      if (disposed || runId !== playbackRun.current) return;
      if (idx >= steps.length - 1) { setPlaying(false); return; }
      setBeatIdx(0); setIdx(idx + 1);
    };
    run();
    return () => { disposed = true; playbackRun.current++; cancelNarration(); };
  }, [playing, idx, step, steps.length, speed, voiceOn, voiceLang, voiceSpeed, teachingBeats, beatIdx]);

  // Manual Previous/Next/Restart narrates the selected step once (without repeating when auto-play finishes).
  useEffect(() => {
    setPredictionAnswer(null);
    if (playing) return;
    if (wasPlayingRef.current) {
      wasPlayingRef.current = false;
      lastManualIdxRef.current = idx;
      return;
    }
    if (lastManualIdxRef.current === idx) return;
    lastManualIdxRef.current = idx;
    if (step.narration && voiceOn) {
      setVoiceLanguage(voiceLang);
      setVoiceRate(voiceSpeed);
      const manualBeat = teachingBeats[0];
      if (manualBeat) speak({ english: manualBeat.english, hinglish: manualBeat.hinglish });
      else speak(step.narration);
    } else {
      cancelNarration();
    }
  }, [idx, playing, voiceOn, voiceLang, voiceSpeed, teachingBeats, step.narration]);

  useEffect(() => () => {
    playbackRun.current++;
    cancelNarration();
  }, []);

  const goTo = useCallback((i: number) => {
    cancelNarration();
    setIdx(Math.max(0, Math.min(steps.length - 1, i)));
  }, [steps.length]);

  // Generate Live Animation from LLM
  async function generateAiAnimation() {
    if (!customCode.trim()) {
      setAiGenError('Please paste or write some code first.');
      return;
    }
    setAiGenLoading(true);
    setAiGenError(null);
    try {
      const res = await api<any>('/api/ai/visualize-code', {
        method: 'POST',
        body: JSON.stringify({
          code: customCode,
          language: customLang,
          input_data: customInputData,
          algorithm_name: 'AI Custom Code'
        })
      });
      if (res && res.steps && res.steps.length > 0) {
        setCustomTraceData(res);
        setIdx(0);
        setPlaying(false);
        setShowAiModal(false);
      } else {
        setAiGenError('Failed to simulate execution trace. Please check your input.');
      }
    } catch (err: any) {
      setAiGenError(err?.status === 422 && err?.message ? err.message : err?.message ? `Simulation failed: ${err.message}. Make sure the backend is running on port 8000.` : 'Could not reach backend on port 8000.');
    } finally {
      setAiGenLoading(false);
    }
  }

  function loadTemplate(key: string) {
    const t = STARTER_TEMPLATES[key];
    if (t) {
      setCustomCode(t.code);
      setCustomLang(t.lang);
      setCustomInputData(t.input);
    }
  }

  function clearCustomAi() {
    setCustomTraceData(null);
    setIdx(0);
    setPlaying(false);
  }

  // Stress Test Presets
  function applyStressTest(preset: 'reversed' | 'sorted' | 'duplicates' | 'alternating') {
    const n = nums.length || 6;
    if (preset === 'reversed') setRaw(Array.from({ length: n }, (_, i) => n - i).join(','));
    else if (preset === 'sorted') setRaw(Array.from({ length: n }, (_, i) => i + 1).join(','));
    else if (preset === 'duplicates') setRaw(Array.from({ length: n }, () => 5).join(','));
    else if (preset === 'alternating') setRaw(Array.from({ length: n }, (_, i) => i % 2 === 0 ? n - i : i + 1).join(','));
    setIdx(0); setPlaying(false);
  }

  // Interview Mode Ask
  async function askInterview() {
    if (!interviewQ.trim()) return;
    setInterviewLoading(true);
    setInterviewA('');
    try {
      const r = await api<any>('/api/ai/explain', {
        method: 'POST',
        body: JSON.stringify({
          algorithm_id: algDef.id,
          topic_id: algDef.category.toLowerCase(),
          step_number: idx + 1,
          total_steps: steps.length,
          current_line: step.line,
          variables: step.vars,
          data_state: { array: step.array },
          user_question: interviewQ,
          mode: 'interview',
          student_level: 'intermediate',
        }),
      });
      setInterviewA(r.content + `\n\n— ${r.provider_used}`);
    } catch {
      setInterviewA('Great attempt! In an interview, explain the invariant clearly: what stays true before and after each step. Try again.');
    } finally {
      setInterviewLoading(false);
    }
  }

  // Stats summary at completion
  const completionStats = useMemo(() => {
    if (!steps || steps.length === 0) return null;
    const comparisons = (steps as Step[]).filter((s: Step) => s.type === 'compare').length;
    const swaps = (steps as Step[]).filter((s: Step) => s.type === 'swap').length;
    const found = (steps as Step[]).some((s: Step) => s.type === 'found');
    return { comparisons, swaps, found, total: steps.length };
  }, [steps]);

  useEffect(() => {
    setSelectedVoiceURIState(getSelectedVoiceURI() || '');
    setTone(getTeachingTone());
    const loadVoices = () => setVoices(getAvailableVoices());
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  async function ask(mode = 'socratic', questionOverride?: string) {
    const tonePrefix =
      tone === 'interviewer' ? '[Strict Interviewer tone] ' :
      tone === 'cram' ? '[Concise Exam-Cram tone] ' : '';
    const promptText = tonePrefix + (questionOverride ?? q);
    setLoading(true);
    setAiHighlights([]);
    setAiNodeHighlights([]);
    try {
      const r = await api<any>('/api/ai/explain', {
        method: 'POST',
        body: JSON.stringify({
          algorithm_id: algDef.id,
          topic_id: algDef.category.toLowerCase(),
          step_number: idx + 1,
          total_steps: steps.length,
          current_line: step.line,
          code_snippet: algDef.code.join('\n'),
          variables: step.vars,
          data_state: { array: step.array },
          user_question: promptText,
          mode,
          student_level: 'intermediate',
        }),
      });
      const text = r.content + `\n\n— ${r.provider_used}`;
      setAnswer(text);
      if (voiceOn && r.content) {
        setVoiceRate(voiceSpeed);
        speakText(r.content);
      }
      if (r.highlight_indices && Array.isArray(r.highlight_indices)) {
        setAiHighlights(r.highlight_indices);
      }
      if (r.highlight_nodes && Array.isArray(r.highlight_nodes)) {
        setAiNodeHighlights(r.highlight_nodes);
      }
    } catch {
      setAnswer('Backend is in local fallback mode. Core visual lesson remains fully operational.');
    } finally {
      setLoading(false);
    }
  }

  const hasPrediction = step.prediction && predictionAnswer === null;
  const currentCodeStatement = algDef.code[step.line - 1] || '';

  // Filter algorithms by category
  const filteredAlgorithms = useMemo(() => {
    if (selectedCategory === 'All') return Object.values(algorithms);
    return Object.values(algorithms).filter(a => a.category.toLowerCase() === selectedCategory.toLowerCase());
  }, [selectedCategory]);

  // Subcomponent: Visual Canvas Pane
  const renderVisualPane = () => (
    <div className="pane-visual">
      <div className="panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600, color: '#eef2ff' }}>Visual Canvas</span>
          <span style={{ fontSize: 11, color: isCustomMode ? '#f0abfc' : '#64d98b', background: isCustomMode ? 'rgba(240,171,252,0.1)' : 'rgba(100,217,139,0.1)', padding: '2px 6px', borderRadius: 4 }}>
            {isCustomMode ? (customTraceData?.provider_used === 'python-sys-settrace' ? '⚡ Exact Python Runtime' : customTraceData?.provider_used === 'cpp-deterministic-pattern-tracer' ? '⚙ Simulated C++ Pattern (not executed)' : '✨ AI-Assisted Trace (not executed)') : (lessonMode === 'teacher' && TEACHING_BEAT_ALGORITHMS.includes(algDef.id as AlgorithmId) ? '🎓 Teaching Beats' : 'Synchronized')}
          </span>
        </div>
        <small style={{ color: '#8e98ae', fontFamily: 'JetBrains Mono, monospace' }}>
          {step.type?.toUpperCase() || 'STEP'}
        </small>
      </div>
      {isCustomMode && customTraceData?.trace_notice && (
        <div style={{ margin: '6px 12px 0', padding: '6px 10px', fontSize: 11, borderRadius: 6, color: '#fde68a', background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.35)' }}>
          {customTraceData.trace_notice}
        </div>
      )}

      {/* Dynamic Interactive Canvas with Physical Motion & Live Code HUD */}
      <div style={{ flex: 1, minHeight: 280, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(circle at 50% 50%, #0e1424 0, #080b12 80%)' }}>
        <VisualCanvas
          step={step}
          algId={algDef.id}
          currentCodeLine={currentCodeStatement}
          aiHighlights={beatFocus}
          aiNodeHighlights={aiNodeHighlights}
          traceMode={customTraceData?.trace_mode}
          traceBadge={customTraceData?.trace_badge}
          operationsSummary={customTraceData?.operations_summary}
          warnings={customTraceData?.warnings}
        />
      </div>

      {activeBeat && (
        <div style={{ padding: '10px 18px', background: '#0d1322', borderTop: '1px solid #242c44', borderLeft: '3px solid #7c86f8' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 4 }}>
            <b style={{ color: '#aeb5ff', fontSize: 12 }}>Teacher Beat · {teachingBeatLabel(activeBeat.kind)}</b>
            <span style={{ color: '#69738a', fontSize: 11 }}>{beatIdx + 1}/{teachingBeats.length}</span>
          </div>
          <p style={{ color: '#eef2ff', fontSize: 13, margin: 0, lineHeight: 1.55 }}>
            {voiceLang === 'hinglish' ? activeBeat.hinglish : activeBeat.english}
          </p>
        </div>
      )}

      {/* Operational Invariant Message */}
      <div style={{ padding: '12px 18px', background: '#0a0e17', borderTop: '1px solid #1e2637' }}>
        <b style={{ color: '#9da7ff', fontSize: 12.5, display: 'block', marginBottom: 4 }}>
          Operation Invariant:
        </b>
        <p className="body-text" style={{ fontSize: 13, color: '#eef2ff', margin: 0 }}>
          {step.message}
        </p>
      </div>

      {/* Live Variable Tracker Strip directly underneath the Canvas */}
      <div className="var-strip">
        <span style={{ color: '#5a6378', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>State Variables:</span>
        {Object.entries(step.vars).map(([k, v]) => {
          const changed = Boolean(step.changed_vars && step.changed_vars[k]);
          return (
            <motion.span key={k} className="var-pill"
              animate={{ scale: changed ? [1, 1.14, 1] : 1, y: changed ? [0, -3, 0] : 0 }}
              transition={{ duration: 0.5 }}
              style={changed ? { boxShadow: '0 0 14px rgba(100,217,139,0.35)', borderColor: '#64d98b' } : undefined}>
              {k} = <b>{String(v)}</b>{changed ? <small style={{ color: '#64d98b', marginLeft: 5 }}>updated</small> : null}
            </motion.span>
          );
        })}
      </div>

      {isCustomMode && step.condition && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} style={{ margin: '10px 16px 0', padding: '9px 12px', borderRadius: 8, background: '#0b111d', border: `1px solid ${step.condition.result ? '#275747' : '#55303a'}`, fontFamily: 'JetBrains Mono, monospace', fontSize: 11.5 }}>
          <span style={{ color: '#8e98ae' }}>Condition </span>
          <b style={{ color: '#eef2ff' }}>{step.condition.expression || 'expression'}</b>
          <span style={{ marginLeft: 8, color: step.condition.result ? '#64d98b' : '#ff7b86', fontWeight: 800 }}>{step.condition.result ? 'TRUE ✓' : 'FALSE ✕'}</span>
        </motion.div>
      )}

      {isCustomMode && (
        <div style={{ margin: '10px 16px 2px', padding: '9px 10px', border: '1px solid #1e2637', borderRadius: 8, background: '#080c14' }}>
          <div style={{ color: '#69738a', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 7 }}>Execution timeline · click to time-travel</div>
          <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 }}>
            {steps.map((timelineStep: Step, timelineIdx: number) => (
              <button key={timelineIdx} onClick={() => goTo(timelineIdx)} title={`Line ${timelineStep.line}: ${timelineStep.message}`} style={{ minWidth: 28, height: 28, borderRadius: 6, border: timelineIdx === idx ? '1px solid #7c86f8' : '1px solid #242b3d', background: timelineIdx === idx ? '#1c234a' : timelineIdx < idx ? '#12251e' : '#0d121c', color: timelineIdx === idx ? '#bdc4ff' : timelineIdx < idx ? '#64d98b' : '#69738a', cursor: 'pointer', fontSize: 10, fontWeight: 800 }}>
                {timelineIdx + 1}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Prediction Mode Prompt inside Canvas Pane */}
      {hasPrediction && step.prediction && (
        <div className="prediction-card" style={{ margin: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <Zap size={15} style={{ color: '#ffb66f' }} />
            <b style={{ fontSize: 13, color: '#ffb66f' }}>Prediction Prompt: What happens next?</b>
          </div>
          <p style={{ fontSize: 13, marginBottom: 10, color: '#eef2ff' }}>{step.prediction.question}</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {step.prediction.options.map((opt, oi) => (
              <div
                key={oi}
                className="prediction-option"
                onClick={() => {
                  setPredictionAnswer(oi);
                  const isCorrect = oi === step.prediction!.correctIndex;
                  learningStore.submitEvent({
                    event_type: isCorrect ? 'PREDICTION_CORRECT' : 'PREDICTION_INCORRECT',
                    algorithm: String(algId),
                    concept: 'algorithm_prediction',
                    outcome: isCorrect ? 'success' : 'failure',
                    source_feature: 'prediction',
                  }).catch(() => {});
                }}
                style={{ fontSize: 12, padding: '8px 12px' }}
              >
                <b>{String.fromCharCode(65 + oi)}.</b> {opt}
              </div>
            ))}
          </div>
        </div>
      )}

      {predictionAnswer !== null && step.prediction && (
        <div style={{
          margin: '12px 16px', padding: 12, borderRadius: 8,
          border: `1px solid ${predictionAnswer === step.prediction.correctIndex ? '#64d98b' : '#ff6b6b'}`,
          background: predictionAnswer === step.prediction.correctIndex ? 'rgba(100,217,139,0.08)' : 'rgba(255,107,107,0.06)'
        }}>
          <b style={{ color: predictionAnswer === step.prediction.correctIndex ? '#64d98b' : '#ff6b6b', fontSize: 13 }}>
            {predictionAnswer === step.prediction.correctIndex ? '✓ Correct Reasoning!' : '✗ Educational Insight:'}
          </b>
          <p className="body-text" style={{ fontSize: 12, marginTop: 4 }}>{step.prediction.explanation}</p>
        </div>
      )}
    </div>
  );

  // Subcomponent: Synchronized Code Editor + Tutor Pane
  const renderCodeTutorPane = () => (
    <div className="pane-code-tutor">
      {/* Top: Synchronized Monaco / Syntax Code Editor */}
      <div className="pane-code-box">
        <CodeEditorViewer
          code={algDef.code}
          codeByLang={algDef.codeByLang}
          activeLine={step.line}
          algorithmName={algDef.id}
          language={isCustomMode ? (customLang === 'python' ? 'python' : customLang === 'cpp' || customLang === 'java' ? 'cpp' : 'typescript') : undefined}
          onEditInStudio={(codeText, lang) => {
            setCustomCode(codeText);
            setCustomLang(lang);
            setCustomInputData(raw);
            setShowAiModal(true);
          }}
        />
      </div>

      {/* Bottom: Contextual Socratic AI Tutor */}
      <div className="pane-tutor-box">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BrainCircuit size={16} style={{ color: '#7c86f8' }} />
            <span style={{ fontWeight: 600, color: '#eef2ff', fontSize: 12.5 }}>Socratic AI Tutor</span>
          </div>
          <small style={{ color: '#8e98ae' }}>Context Aware</small>
        </div>

        <div style={{ padding: 14 }}>
          {/* Instant Prompt Chips */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            <button className="chip" onClick={() => { const p = 'Why did this operation happen?'; setQ(p); ask('why', p); }}>
              <HelpCircle size={11} /> Why this step?
            </button>
            <button className="chip" onClick={() => { const p = 'Give me a Socratic hint without spoiling.'; setQ(p); ask('hint', p); }}>
              <Lightbulb size={11} /> Hint
            </button>
            <button className="chip" onClick={() => { const p = 'Explain in Hinglish.'; setQ(p); ask('hinglish', p); }}>
              Hinglish
            </button>
            <button className="chip" onClick={() => { const p = 'Explain simply for a beginner.'; setQ(p); ask('simple', p); }}>
              Explain simply
            </button>
          </div>

          {/* AI Response Display */}
          {(answer || loading) && (
            <div className="ai-message" style={{ marginBottom: 12, maxHeight: 180, overflowY: 'auto', position: 'relative' }}>
              {!loading && answer && (
                <button
                  onClick={() => { setVoiceRate(voiceSpeed); speakText(answer.split('\n\n—')[0]); }}
                  title="Read explanation aloud"
                  style={{
                    float: 'right', background: '#151b29', border: '1px solid #242c44',
                    borderRadius: 6, color: '#9da7ff', padding: '3px 7px', cursor: 'pointer',
                    display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, marginLeft: 8
                  }}
                >
                  <Volume2 size={12} /> Speak
                </button>
              )}
              {loading ? 'Evaluating algorithm invariant…' : answer}
            </div>
          )}

          {/* Input Prompt Box */}
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              value={q}
              onChange={e => setQ(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && ask()}
              placeholder="Ask about this exact step…"
              style={{ fontSize: 12.5, padding: '7px 12px' }}
            />
            <button className="btn-primary" onClick={() => ask()} disabled={loading} style={{ padding: '7px 14px', borderRadius: 8 }}>
              <Send size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="page-container" style={{ padding: '20px 28px 60px' }}>
      
      {/* 1. TOP HEADER & CATEGORY TABS & ALGORITHM SELECTOR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, marginBottom: 14 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="eyebrow" style={{ color: '#7c86f8' }}>{algDef.category}</span>
            <span style={{ color: '#3a4258' }}>•</span>
            <span style={{ fontSize: 12, color: '#8e98ae' }}>
              Time: <b style={{ color: '#9da7ff' }}>{algDef.complexity.time}</b> | Space: <b style={{ color: '#9da7ff' }}>{algDef.complexity.space}</b>
            </span>
          </div>
          <h1 className="heading-lg" style={{ margin: '4px 0', display: 'flex', alignItems: 'center', gap: 10 }}>
            {algDef.name}
            {isCustomMode && (
              <button onClick={clearCustomAi} className="chip" style={{ fontSize: 11, background: '#1c234a', color: '#bdc4ff' }}>
                <ArrowLeft size={12} /> Back to Library
              </button>
            )}
          </h1>
          <p className="body-text" style={{ fontSize: 13, maxWidth: 650 }}>{algDef.description}</p>
        </div>

        {/* AI Custom Code Button */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Link
            href="/practice"
            className="btn-secondary"
            style={{ fontSize: 12, padding: '7px 12px', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6 }}
          >
            ← Back to Practice Lab
          </Link>
          <button
            onClick={() => setShowAiModal(true)}
            className="btn-primary"
            style={{
              background: 'linear-gradient(135deg, #7c86f8, #9333ea)',
              boxShadow: '0 0 20px rgba(124, 134, 248, 0.4)',
              padding: '8px 16px',
              fontSize: 12.5,
              fontWeight: 700
            }}
          >
            <Sparkles size={15} /> ✨ AI Code-to-Animation
          </button>
        </div>
      </div>

      {/* Category Filter Tabs & Algorithm Quick Switcher */}
      {!isCustomMode && (
        <div style={{ marginBottom: 16 }}>
          {/* Category Tabs */}
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 8 }}>
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: selectedCategory === cat ? '1px solid #7c86f8' : '1px solid #1e2637',
                  background: selectedCategory === cat ? '#182038' : '#0b101a',
                  color: selectedCategory === cat ? '#fff' : '#8e98ae',
                  fontSize: 11.5,
                  fontWeight: selectedCategory === cat ? 700 : 500,
                  cursor: 'pointer'
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Algorithm Pills for Selected Category */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {filteredAlgorithms.map(a => (
              <button
                key={a.id}
                onClick={() => setAlgId(a.id)}
                className={`chip ${algId === a.id ? 'active' : ''}`}
                style={{ fontSize: 11.5, padding: '4px 10px' }}
              >
                {a.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 2. UNIFIED COMMAND & PLAYBACK BAR */}
      <div className="workspace-command-bar" style={{ marginBottom: 8 }}>
        {/* Playback Stepper */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button className="control-btn" onClick={() => goTo(0)} title="Restart"><RotateCcw size={14} /></button>
          <button className="control-btn" onClick={() => goTo(idx - 1)} title="Previous Step"><ChevronLeft size={16} /></button>
          <button className="control-btn play" onClick={() => setPlaying(!playing)} title={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button className="control-btn" onClick={() => goTo(idx + 1)} title="Next Step"><ChevronRight size={16} /></button>
          <button className="control-btn" onClick={() => goTo(steps.length - 1)} title="End"><SkipForward size={14} /></button>

          <span style={{ fontSize: 12, color: '#c3c9d7', marginLeft: 8, fontFamily: 'JetBrains Mono, monospace' }}>
            Step <b style={{ color: '#9da7ff' }}>{idx + 1}</b> / {steps.length}
          </span>

          {/* Voice Waveform HUD */}
          {voiceOn && playing && (
            <div className="voice-waveform" aria-hidden="true">
              {[1,2,3,4,5].map(i => <span key={i} className={`waveform-bar bar-${i}`} />)}
            </div>
          )}
        </div>

        {/* Speed Slider */}
        <div className="speed-slider">
          <span>Speed</span>
          <input type="range" min="0.5" max="3" step="0.25" value={speed} onChange={e => setSpeed(Number(e.target.value))} />
          <span style={{ color: '#9da7ff', minWidth: 28 }}>{speed}x</span>
        </div>

        {/* Lesson depth */}
        <div style={{ display: 'flex', gap: 4 }}>
          <button className={`voice-btn ${lessonMode === 'teacher' ? 'active' : ''}`} onClick={() => setLessonMode('teacher')} title="Focus → Why → Action teaching beats">Teacher</button>
          <button className={`voice-btn ${lessonMode === 'quick' ? 'active' : ''}`} onClick={() => setLessonMode('quick')} title="One explanation per execution step">Quick</button>
        </div>

        {/* Voice Narration Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className={`voice-btn ${voiceOn ? 'active' : ''}`}
            onClick={() => { setVoiceOn(!voiceOn); setVoiceEnabled(!voiceOn); }}
          >
            {voiceOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
            {voiceOn ? 'Voice On' : 'Voice Off'}
          </button>
          <button
            className={`voice-btn ${voiceLang === 'hinglish' ? 'active' : ''}`}
            onClick={() => setVoiceLang(voiceLang === 'english' ? 'hinglish' : 'english')}
          >
            {voiceLang === 'english' ? 'EN' : 'Hinglish'}
          </button>
          <select
            value={voiceSpeed}
            onChange={e => {
              const r = Number(e.target.value);
              setVoiceSpeed(r);
              setVoiceRate(r);
            }}
            title="Voice narration speed"
            style={{
              background: '#0b101a', color: '#9da7ff', border: '1px solid #1e2637',
              borderRadius: 6, padding: '4px 6px', fontSize: 11, cursor: 'pointer'
            }}
          >
            <option value={0.85}>0.85x</option>
            <option value={1}>1x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>
          {voices.length > 0 && (
            <select
              value={selectedVoiceURI}
              onChange={e => {
                const uri = e.target.value;
                setSelectedVoiceURIState(uri);
                setSelectedVoice(uri || null);
              }}
              title="Choose teacher voice"
              style={{
                background: '#0b101a', color: '#c3c9d7', border: '1px solid #1e2637',
                borderRadius: 6, padding: '4px 6px', fontSize: 11, maxWidth: 135, cursor: 'pointer'
              }}
            >
              <option value="">Auto Voice ({voices.length} available)</option>
              {voices.map(v => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name.replace(/Microsoft |Google /g, '')} ({v.lang})
                </option>
              ))}
            </select>
          )}
          <button
            className="voice-btn"
            onClick={() => { setVoiceRate(voiceSpeed); setVoiceLanguage(voiceLang); testVoice(); }}
            title="Preview selected teacher voice"
          >
            Test
          </button>
          <select
            value={tone}
            onChange={e => {
              const t = e.target.value as TeachingTone;
              setTone(t);
              setTeachingTone(t);
            }}
            title="Teacher persona / tone"
            style={{
              background: '#0b101a', color: '#f0abfc', border: '1px solid #1e2637',
              borderRadius: 6, padding: '4px 6px', fontSize: 11, cursor: 'pointer'
            }}
          >
            <option value="mentor">Friendly Mentor</option>
            <option value="interviewer">Strict Interviewer</option>
            <option value="cram">Exam Cram</option>
          </select>
          {/* Interview Mode Toggle */}
          <button
            className={`voice-btn ${interviewMode ? 'active' : ''}`}
            onClick={() => setInterviewMode(!interviewMode)}
            title="FAANG Interview Mode — AI asks probing follow-up questions"
            style={{ borderColor: interviewMode ? '#f0abfc' : undefined, color: interviewMode ? '#f0abfc' : undefined }}
          >
            <Swords size={12} /> Interview
          </button>
        </div>

        {/* Input Parameters Config */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {!isCustomMode && algId !== 'dijkstra' && algId !== 'bst' && algId !== 'bfs' && algId !== 'dfs' && (
            <input
              className="input"
              value={raw}
              onChange={e => setRaw(e.target.value)}
              style={{ width: 140, padding: '6px 10px', fontSize: 12 }}
              placeholder="e.g. 2,5,8,12,16"
            />
          )}
          {!isCustomMode && algDef.needsTarget && (
            <input
              className="input"
              type="number"
              value={target}
              onChange={e => setTarget(Number(e.target.value))}
              style={{ width: 65, padding: '6px 10px', fontSize: 12 }}
              placeholder="Target"
            />
          )}

          {/* View mode toggle with Side-by-Side and IDE Reverse options */}
          <div style={{ display: 'flex', gap: 4, background: '#080b12', padding: 2, borderRadius: 6, border: '1px solid #1e2637' }}>
            <button
              onClick={() => setViewMode('split')}
              className={`btn-ghost ${viewMode === 'split' ? 'active' : ''}`}
              style={{ padding: '4px 6px', fontSize: 11, background: viewMode === 'split' ? '#151b29' : 'transparent', color: viewMode === 'split' ? '#9da7ff' : '#8e98ae' }}
              title="Side-by-Side (Canvas Left, Code Right)"
            >
              <Columns size={13} />
            </button>
            <button
              onClick={() => setViewMode('ide')}
              className={`btn-ghost ${viewMode === 'ide' ? 'active' : ''}`}
              style={{ padding: '4px 6px', fontSize: 11, background: viewMode === 'ide' ? '#151b29' : 'transparent', color: viewMode === 'ide' ? '#9da7ff' : '#8e98ae' }}
              title="IDE Mode (Code Left, Canvas Right)"
            >
              <SplitSquareVertical size={13} />
            </button>
            <button
              onClick={() => setViewMode('canvas')}
              className={`btn-ghost ${viewMode === 'canvas' ? 'active' : ''}`}
              style={{ padding: '4px 6px', fontSize: 11, background: viewMode === 'canvas' ? '#151b29' : 'transparent', color: viewMode === 'canvas' ? '#9da7ff' : '#8e98ae' }}
              title="Canvas Focus"
            >
              <Maximize2 size={13} />
            </button>
            <button
              onClick={() => setViewMode('code')}
              className={`btn-ghost ${viewMode === 'code' ? 'active' : ''}`}
              style={{ padding: '4px 6px', fontSize: 11, background: viewMode === 'code' ? '#151b29' : 'transparent', color: viewMode === 'code' ? '#9da7ff' : '#8e98ae' }}
              title="Code & Tutor Focus"
            >
              <Code size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* TIME-TRAVEL SCRUBBER */}
      <div className="scrubber-row" style={{ marginBottom: 8 }}>
        <div className="scrubber-track">
          {(steps as Step[]).map((s: Step, i: number) => (
            <div
              key={i}
              onClick={() => goTo(i)}
              title={`Step ${i+1}: ${s.type || 'step'}`}
              className={`scrubber-pip ${i === idx ? 'active' : ''}`}
              style={{
                background: i <= idx
                  ? (s.type === 'found' ? '#64d98b' : s.type === 'swap' ? '#f0abfc' : s.type === 'compare' ? '#7c86f8' : '#3b4a6e')
                  : '#1e2637'
              }}
            />
          ))}
        </div>
        {/* Stress Test Buttons — only in non-custom, non-graph/tree modes */}
        {!isCustomMode && algId !== 'dijkstra' && algId !== 'bst' && algId !== 'bfs' && algId !== 'dfs' && algId !== 'recursion' && algId !== 'dp' && algId !== 'linked_list' && (
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            <span style={{ fontSize: 10, color: '#5a6378', display: 'flex', alignItems: 'center', gap: 4, marginRight: 2 }}>
              <Shuffle size={10} /> Stress:
            </span>
            {(['reversed','sorted','duplicates','alternating'] as const).map(p => (
              <button
                key={p}
                onClick={() => applyStressTest(p)}
                style={{
                  fontSize: 10, padding: '2px 7px', background: '#0b101a',
                  border: '1px solid #242c44', borderRadius: 4, color: '#8e98ae',
                  cursor: 'pointer', textTransform: 'capitalize'
                }}
              >
                {p === 'alternating' ? 'Alt.' : p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* COMPLETION STATS PANEL */}
      {idx === steps.length - 1 && completionStats && (
        <div className="stats-panel" style={{ marginBottom: 12 }}>
          <span style={{ color: '#64d98b', fontWeight: 700, fontSize: 12, display: 'flex', alignItems: 'center', gap: 5 }}>
            <BarChart2 size={13} /> Run Complete
          </span>
          <div className="stats-pill"><b>{completionStats.total}</b> steps</div>
          <div className="stats-pill compare"><b>{completionStats.comparisons}</b> comparisons</div>
          {completionStats.swaps > 0 && <div className="stats-pill swap"><b>{completionStats.swaps}</b> swaps</div>}
          <div className="stats-pill" style={{ color: completionStats.found ? '#64d98b' : '#8e98ae' }}>
            {completionStats.found ? '✓ Found' : '✗ Not Found'}
          </div>
          <div className="stats-pill" style={{ marginLeft: 'auto', color: '#ffb66f' }}>
            {algDef.complexity.time} time · {algDef.complexity.space} space
          </div>
        </div>
      )}

      {/* INTERVIEW MODE PANEL */}
      {interviewMode && (
        <div style={{
          marginBottom: 12, padding: '12px 16px',
          background: 'linear-gradient(135deg, #1a0d2e 0%, #0d101a 100%)',
          border: '1px solid #3d1f6e', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 10
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Swords size={14} style={{ color: '#f0abfc' }} />
            <b style={{ fontSize: 12.5, color: '#f0abfc' }}>FAANG Interview Mode</b>
            <span style={{ fontSize: 11, color: '#8e98ae' }}>— AI acts as strict interviewer. Explain your reasoning.</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              'What is the time complexity here and why?',
              'What invariant is maintained at this step?',
              'What would happen with a worst-case input?',
              'How would you optimize this further?'
            ].map(q => (
              <button key={q} className="chip" onClick={() => setInterviewQ(q)} style={{ fontSize: 11 }}>{q}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={interviewQ}
              onChange={e => setInterviewQ(e.target.value)}
              placeholder="Answer the interviewer's question or type your own..."
              style={{ flex: 1, padding: '6px 10px', fontSize: 12 }}
              onKeyDown={e => e.key === 'Enter' && askInterview()}
            />
            <button className="btn-primary" onClick={askInterview} disabled={interviewLoading} style={{ padding: '6px 14px', fontSize: 12 }}>
              {interviewLoading ? '…' : <Send size={13} />}
            </button>
          </div>
          {interviewA && (
            <div style={{ background: '#080b12', border: '1px solid #2a1d50', borderRadius: 8, padding: '10px 12px', fontSize: 12.5, color: '#eef2ff', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
              {interviewA}
            </div>
          )}
        </div>
      )}

      {/* 3. MAIN SYNCHRONIZED SIDE-BY-SIDE WORKSPACE */}
      <div
        className={`workspace-dual-pane ${viewMode === 'ide' ? 'ide-mode' : ''}`}
        style={{
          gridTemplateColumns: viewMode === 'canvas' || viewMode === 'code' ? '1fr' : undefined
        }}
      >
        {viewMode === 'split' && (
          <>
            {renderVisualPane()}
            {renderCodeTutorPane()}
          </>
        )}

        {viewMode === 'ide' && (
          <>
            {renderCodeTutorPane()}
            {renderVisualPane()}
          </>
        )}

        {viewMode === 'canvas' && renderVisualPane()}
        {viewMode === 'code' && renderCodeTutorPane()}
      </div>

      {/* 4. AI CODE-TO-ANIMATION STUDIO MODAL */}
      {showAiModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(5, 8, 15, 0.82)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          padding: 20
        }}>
          <div style={{
            background: '#0d121e',
            border: '1px solid #242c44',
            borderRadius: 16,
            width: '100%',
            maxWidth: 760,
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 12px 40px rgba(0, 0, 0, 0.6)'
          }}>
            {/* Header */}
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid #1e2637',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sparkles size={18} style={{ color: '#f0abfc' }} />
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: '#eef2ff', margin: 0 }}>
                    Live AI Code-to-Animation Studio
                  </h3>
                  <small style={{ color: '#8e98ae' }}>
                    Type or paste any algorithm code. The LLM simulates runtime traces and generates physical animation.
                  </small>
                </div>
              </div>
              <button onClick={() => setShowAiModal(false)} style={{ background: 'transparent', border: 0, color: '#8e98ae', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
              
              {/* Starter Templates */}
              <div>
                <label style={{ fontSize: 11, color: '#8e98ae', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', marginBottom: 6 }}>
                  Or Pick a Starter Template:
                </label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className="chip" onClick={() => loadTemplate('bubble')}>Bubble Sort</button>
                  <button className="chip" onClick={() => loadTemplate('two_pointers')}>Two Pointers (Sorted)</button>
                  <button className="chip" onClick={() => loadTemplate('sliding_window')}>Sliding Window</button>
                  <button className="chip" onClick={() => loadTemplate('selection')}>Selection Sort (C++)</button>
                </div>
              </div>

              {/* Language & Input Configuration */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
                <div>
                  <label style={{ fontSize: 11, color: '#8e98ae', display: 'block', marginBottom: 4 }}>Language</label>
                  <select
                    className="input"
                    value={customLang}
                    onChange={e => setCustomLang(e.target.value)}
                    style={{ width: '100%', padding: '6px 10px' }}
                  >
                    <option value="python">Python</option>
                    <option value="javascript">JavaScript</option>
                    <option value="typescript">TypeScript</option>
                    <option value="cpp">C++</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: '#8e98ae', display: 'block', marginBottom: 4 }}>Sample Input Array</label>
                  <input
                    className="input"
                    value={customInputData}
                    onChange={e => setCustomInputData(e.target.value)}
                    placeholder="e.g. 8, 3, 7, 2, 5"
                    style={{ width: '100%', padding: '6px 10px' }}
                  />
                </div>
              </div>

              {/* Code Textarea */}
              <div>
                <label style={{ fontSize: 11, color: '#8e98ae', display: 'block', marginBottom: 4 }}>
                  Algorithm Source Code
                </label>
                <textarea
                  value={customCode}
                  onChange={e => setCustomCode(e.target.value)}
                  rows={9}
                  style={{
                    width: '100%',
                    background: '#080b12',
                    border: '1px solid #1e2637',
                    borderRadius: 8,
                    padding: 12,
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12.5,
                    color: '#eef2ff',
                    resize: 'vertical',
                    outline: 'none',
                    lineHeight: 1.5
                  }}
                  placeholder="Enter algorithm function..."
                />
              </div>

              {aiGenError && (
                <div style={{ padding: '8px 12px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', borderRadius: 6, color: '#fca5a5', fontSize: 12 }}>
                  {aiGenError}
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{ padding: '14px 20px', borderTop: '1px solid #1e2637', display: 'flex', justifyContent: 'flex-end', gap: 10, background: '#0a0e17' }}>
              <button
                className="btn-secondary"
                onClick={() => setShowAiModal(false)}
                disabled={aiGenLoading}
                style={{ fontSize: 12 }}
              >
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={generateAiAnimation}
                disabled={aiGenLoading}
                style={{
                  background: 'linear-gradient(135deg, #7c86f8, #9333ea)',
                  padding: '8px 18px',
                  fontSize: 12.5,
                  fontWeight: 700
                }}
              >
                {aiGenLoading ? (
                  <span>Simulating with LLM…</span>
                ) : (
                  <>
                    <Sparkles size={14} /> Generate Live Animation
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}