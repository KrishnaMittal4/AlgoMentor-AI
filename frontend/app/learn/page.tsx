'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpen, ArrowRight, BrainCircuit, ChevronRight, Search, Sparkles, Target,
  Clock, ShieldAlert, Award, Compass, CheckCircle2
} from 'lucide-react';
import { algorithmsByCategory } from '../../lib/traces';
import { api } from '../../lib/api';
import { learningStore, PersonalizedRoadmap, LearnerProfile } from '../../lib/learningStore';

const roadmapData = [
  { topic: 'Arrays & Linear Search', algId: 'linear_search', status: 'mastered', score: 92, links: ['Two Pointers', 'Binary Search'] },
  { topic: 'Binary Search', algId: 'binary', status: 'mastered', score: 88, links: ['Search on Answer'] },
  { topic: 'Sorting Algorithms (Bubble, Selection, Insertion)', algId: 'bubble', status: 'mastered', score: 85, links: ['Divide & Conquer'] },
  { topic: 'Two Pointers (Sorted Sum)', algId: 'two_pointers', status: 'mastered', score: 82, links: ['Sliding Window'] },
  { topic: 'Sliding Window (Fixed & Dynamic)', algId: 'sliding_window', status: 'practicing', score: 78, links: ['Prefix Sum'] },
  { topic: 'Prefix Sum Array (Range Queries)', algId: 'prefix_sum', status: 'practicing', score: 75, links: ['Hash Map'] },
  { topic: 'Linked Lists & Pointer Reversal', algId: 'linked_list', status: 'practicing', score: 76, links: ['Stack & Queue'] },
  { topic: 'Stacks & Queues (LIFO & FIFO)', algId: 'stack', status: 'practicing', score: 72, links: ['Trees', 'BFS/DFS'] },
  { topic: 'Trees & Binary Search Tree (BST)', algId: 'bst', status: 'learning', score: 61, links: ['Graphs', 'Heap'] },
  { topic: 'Recursion & Call Stack Unwinding', algId: 'recursion', status: 'learning', score: 55, links: ['Backtracking', 'DP'] },
  { topic: 'Graph Algorithms (BFS, DFS, Dijkstra)', algId: 'bfs', status: 'learning', score: 48, links: ['Shortest Path', 'MST'] },
  { topic: 'Dynamic Programming (Tabulation)', algId: 'dp', status: 'learning', score: 32, links: ['Space Optimization'] },
];

const statusColors: Record<string, string> = {
  mastered: '#64d98b',
  practicing: '#ffb66f',
  learning: '#9da7ff',
  not_started: '#5a6378',
};

export default function LearnPage() {
  const [problemText, setProblemText] = useState('');
  const [detecting, setDetecting] = useState(false);
  const [detected, setDetected] = useState<{ recommended_pattern: string; confidence: number; time_complexity_target: string } | null>(null);

  // Phase 2 state
  const [roadmap, setRoadmap] = useState<PersonalizedRoadmap | null>(null);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [loadingPhase2, setLoadingPhase2] = useState(true);

  useEffect(() => {
    async function loadPhase2() {
      try {
        const [rData, pData] = await Promise.all([
          learningStore.fetchRoadmap(),
          learningStore.fetchLearnerProfile(),
        ]);
        setRoadmap(rData);
        setProfile(pData);
      } finally {
        setLoadingPhase2(false);
      }
    }
    loadPhase2();
  }, []);

  const detectPattern = async () => {
    if (!problemText.trim()) return;
    setDetecting(true);
    try {
      const res = await api<any>('/api/ai/pattern', {
        method: 'POST',
        body: JSON.stringify({ problem_title: 'Learn Quick Check', problem_description: problemText, selected_signals: [] }),
      });
      setDetected(res);
    } catch {
      setDetected(null);
    } finally {
      setDetecting(false);
    }
  };

  const readinessScore = profile?.readiness?.overall_score ?? 0;
  const isColdStart = profile?.readiness?.confidence === 'not_assessed' || (profile?.stats?.total_attempts ?? 0) === 0;

  return (
    <div className="page-container">
      <header style={{ marginBottom: 24 }}>
        <span className="eyebrow">PERSONAL AI MENTOR · PHASE 2</span>
        <h1 className="heading-xl" style={{ margin: '8px 0 12px' }}>
          Personalized <span className="text-accent">DSA Roadmap</span>
        </h1>
        <p className="body-text" style={{ maxWidth: 650 }}>
          Your learning loop continuously adapts based on your code submissions, mistake memory,
          and spaced repetition schedule.
        </p>
      </header>

      {/* Adaptive Learning Banner / Cold-Start Diagnostic */}
      {isColdStart ? (
        <div className="panel card-accent" style={{ padding: 20, marginBottom: 28, borderLeft: '4px solid #7c86f8' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Compass size={18} style={{ color: '#7c86f8' }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: '#9da7ff', letterSpacing: '0.05em' }}>
                  COLD-START DIAGNOSTIC ASSESSMENT
                </span>
              </div>
              <h3 style={{ margin: '4px 0 8px', fontSize: 17, fontWeight: 600, color: '#f3f4f6' }}>
                Establish Your DSA Mastery Baseline
              </h3>
              <p className="body-text" style={{ fontSize: 13, maxWidth: 600 }}>
                We haven’t assessed your code yet. Solve 3 quick benchmark problems across Two Pointers,
                Binary Search, and Sliding Window to calibrate your knowledge profile and detect any hidden boundary habits.
              </p>
            </div>
            <Link href="/practice" className="btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              Start Diagnostic <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      ) : (
        <div className="panel" style={{ padding: 20, marginBottom: 28, background: 'rgba(124,134,248,0.04)', borderColor: '#2e384d' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, alignItems: 'center' }}>
            <div>
              <span className="eyebrow">OVERALL READINESS</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
                <span style={{ fontSize: 32, fontWeight: 800, color: '#7c86f8' }}>{readinessScore}%</span>
                <span style={{ fontSize: 12, color: '#9da7ff', textTransform: 'capitalize' }}>
                  ({profile?.readiness?.confidence || 'calibrating'} confidence)
                </span>
              </div>
            </div>
            <div>
              <span className="eyebrow">TODAY&apos;S TIME BUDGET</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, color: '#eef2ff', fontWeight: 600 }}>
                <Clock size={16} style={{ color: '#ffb66f' }} />
                <span>{roadmap?.total_time_minutes ?? 35} Minutes Planned</span>
              </div>
            </div>
            <div>
              <span className="eyebrow">INDEPENDENT SOLVE RATE</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, color: '#eef2ff', fontWeight: 600 }}>
                <Award size={16} style={{ color: '#64d98b' }} />
                <span>{profile?.stats?.independence_rate ?? 0}% Without Hints</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Today's Adaptive Action Plan */}
      {roadmap && roadmap.tasks.length > 0 && (
        <section style={{ marginBottom: 30 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <span className="eyebrow">TODAY&apos;S ACTION PLAN</span>
              <h2 className="heading-md" style={{ marginTop: 4 }}>Targeted Practice &amp; Revision</h2>
            </div>
            <Link href="/progress" style={{ fontSize: 12, color: '#9da7ff', display: 'flex', alignItems: 'center', gap: 4 }}>
              View Full Progress <ChevronRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
            {roadmap.tasks.map((task, idx) => (
              <div key={idx} className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{
                      fontSize: 10,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '2px 8px',
                      borderRadius: 4,
                      background: task.type === 'revision' ? 'rgba(255,182,111,0.15)' : 'rgba(124,134,248,0.15)',
                      color: task.type === 'revision' ? '#ffb66f' : '#9da7ff',
                    }}>
                      {task.type} · {task.estimated_minutes} min
                    </span>
                    <span style={{
                      fontSize: 10,
                      fontWeight: 600,
                      color: task.priority === 'high' ? '#f87171' : '#94a3b8',
                      textTransform: 'uppercase',
                    }}>
                      {task.priority} Priority
                    </span>
                  </div>
                  <h3 style={{ fontSize: 15, fontWeight: 600, color: '#f3f4f6', margin: '4px 0 6px' }}>
                    {task.title}
                  </h3>
                  <p style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.4 }}>
                    {task.reason}
                  </p>
                </div>
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #1e2637', display: 'flex', justifyContent: 'flex-end' }}>
                  <Link
                    href={task.type === 'revision' ? '/progress' : `/practice?topic=${encodeURIComponent(task.topic)}`}
                    className="btn-secondary"
                    style={{ fontSize: 12, padding: '6px 12px' }}
                  >
                    Start {task.type === 'revision' ? 'Review' : 'Practice'} <ArrowRight size={12} style={{ display: 'inline', marginLeft: 4 }} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Embedded Pattern Detector Router */}
      <section className="panel" style={{ padding: 18, marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Sparkles size={16} style={{ color: '#9da7ff' }} />
          <span className="eyebrow">INSTANT PROBLEM → PATTERN ROUTER</span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            value={problemText}
            onChange={e => setProblemText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && detectPattern()}
            placeholder="Paste any LeetCode/interview problem statement (e.g. 'Find longest substring without repeating characters')..."
            style={{ flex: 1, minWidth: 260, background: '#080b12', border: '1px solid #1e2637', borderRadius: 8, color: '#eef2ff', padding: '10px 12px', fontSize: 13 }}
          />
          <button className="btn-primary" onClick={detectPattern} disabled={detecting}>
            <Search size={14} /> {detecting ? 'Detecting...' : 'Detect Pattern'}
          </button>
        </div>
        {detected && (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: 'rgba(124,134,248,0.08)', border: '1px solid #7c86f8', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <b style={{ color: '#eef2ff', fontSize: 14 }}>{detected.recommended_pattern}</b>
              <span style={{ fontSize: 12, color: '#9da7ff', marginLeft: 10 }}>
                {Math.round(detected.confidence * 100)}% match · Target {detected.time_complexity_target}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link href="/playground" className="btn-secondary" style={{ fontSize: 12 }}>Visualize</Link>
              <Link href={`/practice?pattern=${encodeURIComponent(detected.recommended_pattern)}`} className="btn-primary" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Target size={13} /> Practice {detected.recommended_pattern}
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* DSA Roadmap */}
      <section>
        <span className="eyebrow">DSA KNOWLEDGE GRAPH</span>
        <h2 className="heading-md" style={{ marginTop: 6, marginBottom: 18 }}>Structured Curriculum</h2>
        <div style={{ display: 'grid', gap: 10 }}>
          {roadmapData.map(item => (
            <Link href={`/playground?alg=${item.algId}`} key={item.topic}>
              <div className="card" style={{ display: 'grid', gridTemplateColumns: '1fr auto 100px', alignItems: 'center', gap: 16, padding: '14px 18px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{
                      width: 8, height: 8, borderRadius: '50%',
                      background: statusColors[item.status] || '#5a6378',
                    }} />
                    <span style={{ fontSize: '14px', fontWeight: 600 }}>{item.topic}</span>
                    <span style={{ fontSize: '11px', color: statusColors[item.status], textTransform: 'capitalize' }}>
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  {item.links.length > 0 && (
                    <div style={{ fontSize: '11px', color: '#5a6378', marginTop: 4, marginLeft: 16 }}>
                      → {item.links.join(', ')}
                    </div>
                  )}
                </div>
                <div className="progress-track" style={{ width: 120 }}>
                  <div className="progress-fill" style={{ width: `${item.score}%` }} />
                </div>
                <span style={{ textAlign: 'right', fontSize: '14px', fontWeight: 700, color: '#9da7ff' }}>
                  {item.score}%
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Algorithm Library */}
      <section style={{ marginTop: 32 }}>
        <span className="eyebrow">ALGORITHM LIBRARY</span>
        <h2 className="heading-md" style={{ marginTop: 6, marginBottom: 18 }}>All Available Visualizers</h2>
        {Object.entries(algorithmsByCategory).map(([cat, algs]) => (
          <div key={cat} style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: '13px', fontWeight: 700, color: '#5a6378', marginBottom: 8 }}>{cat}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
              {algs.map(a => (
                <Link href={`/playground?alg=${a.id}`} key={a.id}>
                  <div className="card" style={{ padding: '14px 16px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>{a.name}</div>
                    <div style={{ fontSize: '12px', color: '#5a6378', marginTop: 4 }}>
                      {a.complexity.time} · {a.complexity.space}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
