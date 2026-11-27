'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen, ArrowRight, BrainCircuit, ChevronRight, Search, Sparkles, Target
} from 'lucide-react';
import { algorithmsByCategory } from '../../lib/traces';
import { api } from '../../lib/api';

const roadmap = [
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

  return (
    <div className="page-container">
      <header style={{ marginBottom: 24 }}>
        <span className="eyebrow">LEARNING PATH</span>
        <h1 className="heading-xl" style={{ margin: '8px 0 12px' }}>
          Structured <span className="text-accent">DSA Curriculum</span>
        </h1>
        <p className="body-text" style={{ maxWidth: 600 }}>
          Follow the roadmap from arrays to dynamic programming. Each topic includes animated lessons, voice narration, prediction exercises, and AI tutoring.
        </p>
      </header>

      {/* Quick Start */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
        <div className="card card-accent" style={{ cursor: 'pointer' }}>
          <BookOpen size={22} style={{ color: '#9da7ff' }} />
          <h3 style={{ margin: '10px 0 4px', fontSize: '15px', fontWeight: 600 }}>Continue Learning</h3>
          <p className="body-text" style={{ fontSize: '13px' }}>Pick up where you left off — Binary Search boundaries</p>
          <Link href="/playground" style={{ color: '#9da7ff', fontWeight: 700, fontSize: '13px', marginTop: 8, display: 'inline-block' }}>
            Resume <ArrowRight size={13} style={{ display: 'inline' }} />
          </Link>
        </div>
        <div className="card">
          <BrainCircuit size={22} style={{ color: '#ffb66f' }} />
          <h3 style={{ margin: '10px 0 4px', fontSize: '15px', fontWeight: 600 }}>Weak Topic</h3>
          <p className="body-text" style={{ fontSize: '13px' }}>Dynamic Programming — 32% mastery. Focus here.</p>
          <Link href="/playground?alg=dp" style={{ color: '#9da7ff', fontWeight: 700, fontSize: '13px', marginTop: 8, display: 'inline-block' }}>
            Start lesson <ArrowRight size={13} style={{ display: 'inline' }} />
          </Link>
        </div>
        <div className="card">
          <ChevronRight size={22} style={{ color: '#64d98b' }} />
          <h3 style={{ margin: '10px 0 4px', fontSize: '15px', fontWeight: 600 }}>Review Today</h3>
          <p className="body-text" style={{ fontSize: '13px' }}>3 concepts due for spaced revision</p>
          <Link href="/progress" style={{ color: '#9da7ff', fontWeight: 700, fontSize: '13px', marginTop: 8, display: 'inline-block' }}>
            Review <ArrowRight size={13} style={{ display: 'inline' }} />
          </Link>
        </div>
      </div>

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
        <h2 className="heading-md" style={{ marginTop: 6, marginBottom: 18 }}>Interactive Roadmap</h2>
        <div style={{ display: 'grid', gap: 10 }}>
          {roadmap.map(item => (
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
