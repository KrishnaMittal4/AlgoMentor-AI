'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, BrainCircuit, Bug, Code2, Eye, Ear, Target,
  Sparkles, Flame, Zap, GitBranch, BarChart3, Volume2,
  TrendingUp, Swords, Gauge, FlaskConical, Shield, CheckCircle2
} from 'lucide-react';
// === Live Hero Binary Search Animation ===
function HeroBinarySearch() {
  const arr = [2, 5, 8, 12, 16, 23, 38];
  const [step, setStep] = useState(0);

  const frames = [
    { left: 0, right: 6, mid: 3, dimmed: [] as number[], found: -1, note: 'Inspect mid=3 (12). 12 < 23 => Eliminate left' },
    { left: 4, right: 6, mid: 5, dimmed: [0, 1, 2, 3], found: -1, note: 'Inspect mid=5 (23). 23 === 23 => Target found!' },
    { left: 5, right: 6, mid: 5, dimmed: [0, 1, 2, 3], found: 5, note: '✓ Target 23 resolved in 2 steps!' },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setStep(s => (s + 1) % (frames.length + 1));
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const frame = frames[Math.min(step, frames.length - 1)];
  const isReset = step >= frames.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <div className="hero-array">
        {arr.map((n, i) => {
          const isDimmed = !isReset && frame.dimmed.includes(i);
          const isFound = !isReset && frame.found === i;
          const isMid = !isReset && frame.mid === i && frame.found === -1;
          const isLeft = !isReset && frame.left === i && frame.found === -1;
          const isRight = !isReset && frame.right === i && frame.found === -1;
          const isActive = isMid || isFound;

          return (
            <div
              key={i}
              className={`hero-cell ${isActive ? 'active' : ''} ${isDimmed ? 'dimmed' : ''}`}
              style={isFound ? { borderColor: '#64d98b', background: '#1a3a2e', transform: 'translateY(-8px)' } : {}}
            >
              <span>{n}</span>
              <span className="hero-pointer">
                {isFound ? '✓' : isMid ? 'M' : isLeft ? 'L' : isRight ? 'R' : ''}
              </span>
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: '#9da7ff', fontFamily: 'JetBrains Mono, monospace', background: '#0a0e17', padding: '4px 12px', borderRadius: 6, border: '1px solid #1e2637' }}>
        {isReset ? 'Halving search space in O(log n)...' : frame.note}
      </div>
    </div>
  );
}

const topics = [
  ['Arrays & Hashing', 92], ['Binary Search', 84], ['Sliding Window', 78],
  ['Trees & BST', 61], ['Graphs', 48], ['Dynamic Programming', 32],
] as const;

export default function HomePage() {
  return (
    <div className="page-container">
      {/* === HERO === */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 32, marginBottom: 24 }}>
        <div style={{ maxWidth: 720 }}>
          <span className="eyebrow" style={{ color: '#7c86f8' }}>VISUAL • INTERACTIVE • VOICE-GUIDED • ADAPTIVE</span>
          <h1 className="heading-xl" style={{ margin: '12px 0 16px' }}>
            Don&apos;t Memorize Algorithms.<br />
            <span className="text-accent">See Them Think.</span>
          </h1>
          <p className="body-text" style={{ fontSize: '16px', maxWidth: 620 }}>
            Master DSA through interactive execution, synchronized code, voice-guided explanations, visual debugging and adaptive AI learning.
          </p>
          <div style={{ display: 'flex', gap: 12, marginTop: 22 }}>
            <Link href="/playground" className="btn-primary">
              Open Visualizer <ArrowRight size={16} />
            </Link>
            <Link href="/learn" className="btn-secondary">
              Explore Roadmap
            </Link>
          </div>
        </div>
      </header>

      {/* === HERO ANIMATION === */}
      <section className="card-accent" style={{
        borderRadius: 18, padding: '32px 36px', marginBottom: 28,
        display: 'grid', gridTemplateColumns: '0.85fr 1.15fr', alignItems: 'center', gap: 24,
        background: 'linear-gradient(135deg, #111728 0%, #0c101a 100%)',
        border: '1px solid #242c44'
      }}>
        <div>
          <div className="chip" style={{ marginBottom: 12 }}>
            <Sparkles size={12} /> Live Interactive Preview
          </div>
          <h2 className="heading-lg">Binary Search (Target = 23)</h2>
          <p className="body-text" style={{ marginTop: 8, fontSize: 14 }}>
            Watch the search space collapse logarithmically while code highlighting, variables, and voice guidance stay synchronized in real time.
          </p>
          <Link href="/playground" style={{ color: '#9da7ff', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 14, fontSize: '14px' }}>
            Launch in Workspace <ArrowRight size={14} />
          </Link>
        </div>
        <HeroBinarySearch />
      </section>

      {/* === UNIQUE LAB SUITE (Every card links to a distinct working feature) === */}
      <section style={{ marginBottom: 36 }}>
        <div style={{ marginBottom: 16 }}>
          <span className="eyebrow">EXPLORE THE PLATFORM</span>
          <h2 className="heading-md" style={{ marginTop: 4 }}>Ten Learning Engines + AI Studio</h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
          {/* 1. Visualizer */}
          <Link href="/playground" className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <Code2 size={22} style={{ color: '#7c86f8' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>Synchronized Visualizer</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              Side-by-side execution canvas with Monaco IDE line highlighting and SpeechSynthesis voice narration.
            </p>
            <span style={{ fontSize: 12, color: '#9da7ff', fontWeight: 600, marginTop: 10 }}>Launch Studio →</span>
          </Link>

          {/* 2. Algorithm Race */}
          <Link href="/playground/race" className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <Swords size={22} style={{ color: '#f0abfc' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>Algorithm Race</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              Run Bubble, Merge, and Quick Sort simultaneously on the exact same dataset to compare operations.
            </p>
            <span style={{ fontSize: 12, color: '#f0abfc', fontWeight: 600, marginTop: 10 }}>Race Algorithms →</span>
          </Link>

          {/* 3. Visual Debugger */}
          <Link href="/playground/debugger" className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <Bug size={22} style={{ color: '#f87171' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>Visual Debugger</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              Detect infinite loops and off-by-one errors with real-time non-shrinking search space diagnostics.
            </p>
            <span style={{ fontSize: 12, color: '#f87171', fontWeight: 600, marginTop: 10 }}>Inspect Bugs →</span>
          </Link>

          {/* 4. Complexity Lab */}
          <Link href="/playground/complexity" className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <Gauge size={22} style={{ color: '#38bdf8' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>Complexity Lab</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              Visualize growth rates from O(1) to O(2ⁿ) with an interactive N slider from 1 to 50,000.
            </p>
            <span style={{ fontSize: 12, color: '#38bdf8', fontWeight: 600, marginTop: 10 }}>Explore Growth →</span>
          </Link>

          {/* 5. What-If Lab */}
          <Link href="/playground/whatif" className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <FlaskConical size={22} style={{ color: '#fbbf24' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>What-If Lab</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              Violate algorithm invariants (unsorted inputs, worst pivots, negative weights) to witness failure modes.
            </p>
            <span style={{ fontSize: 12, color: '#fbbf24', fontWeight: 600, marginTop: 10 }}>Break Invariants →</span>
          </Link>

          {/* 6. Pattern Lab */}
          <Link href="/patterns" className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <GitBranch size={22} style={{ color: '#64d98b' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>NLP Pattern Detector</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              Paste any problem statement to extract structural linguistic signals and identify the right pattern.
            </p>
            <span style={{ fontSize: 12, color: '#64d98b', fontWeight: 600, marginTop: 10 }}>Detect Patterns →</span>
          </Link>

          {/* 7. Build-It-Yourself Mode */}
          <Link href="/practice" className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <Shield size={22} style={{ color: '#67e8f9' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>Build-It-Yourself</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              You are the computer: manually pick elements to compare, swap, and advance through edge cases.
            </p>
            <span style={{ fontSize: 12, color: '#67e8f9', fontWeight: 600, marginTop: 10 }}>Practice Now →</span>
          </Link>

          {/* 8. Spaced Revision */}
          <Link href="/progress" className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <BarChart3 size={22} style={{ color: '#a78bfa' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>Mastery & Spaced Revision</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              Deterministic mastery tracker with daily "Review Today" cards on 1d, 3d, and 7d repetition intervals.
            </p>
            <span style={{ fontSize: 12, color: '#a78bfa', fontWeight: 600, marginTop: 10 }}>View Progress →</span>
          </Link>

          {/* 9. AI Code-to-Animation Studio */}
          <Link href="/playground" className="card" style={{ display: 'flex', flexDirection: 'column', border: '1px solid #3d2060' }}>
            <Sparkles size={22} style={{ color: '#f0abfc' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>AI Code-to-Animation</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              Paste any algorithm code — LLM simulates the runtime trace and generates a physical step-by-step animation.
            </p>
            <span style={{ fontSize: 12, color: '#f0abfc', fontWeight: 600, marginTop: 10 }}>Open Studio →</span>
          </Link>

          {/* 10. FAANG Interview Mode */}
          <Link href="/playground" className="card" style={{ display: 'flex', flexDirection: 'column', border: '1px solid #2a1a3e' }}>
            <Swords size={22} style={{ color: '#fbbf24' }} />
            <h3 style={{ margin: '12px 0 6px', fontSize: 15, fontWeight: 700 }}>FAANG Interview Mode</h3>
            <p className="body-text" style={{ fontSize: 12.5, flex: 1 }}>
              AI acts as a strict FAANG interviewer: asks invariant, complexity and edge-case questions in real time as you step through code.
            </p>
            <span style={{ fontSize: 12, color: '#fbbf24', fontWeight: 600, marginTop: 10 }}>Practice Interview →</span>
          </Link>
        </div>
      </section>

      {/* === DASHBOARD OVERVIEW === */}
      <section className="dashboard-grid">
        <div className="panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <span className="eyebrow">DETERMINISTIC MASTERY</span>
              <h2 className="heading-md" style={{ marginTop: 6 }}>Your learning pulse</h2>
            </div>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center', color: '#ffb66f', fontSize: 13 }}>
              <Flame size={16} /> 5 day streak
            </span>
          </div>
          <div className="mastery-list">
            {topics.map(([name, v]) => (
              <div key={name} className="mastery-item">
                <div className="mastery-row">
                  <span className="mastery-name">{name}</span>
                  <span className="mastery-score">{v}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${v}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 14 }}>
          <div className="panel" style={{ padding: 20 }}>
            <Target size={22} style={{ color: '#9da7ff' }} />
            <span className="eyebrow" style={{ display: 'block', marginTop: 8 }}>RECOMMENDED NEXT LESSON</span>
            <h3 className="heading-md" style={{ marginTop: 6 }}>Dynamic Programming</h3>
            <p className="body-text" style={{ marginTop: 6, fontSize: '13px' }}>
              Your current demo mastery is 32%. Step through recursion $\rightarrow$ memoization $\rightarrow$ tabulation to see redundant work disappear.
            </p>
            <Link href="/playground?alg=dp" className="btn-secondary" style={{ marginTop: 14 }}>
              Begin DP Lesson <ArrowRight size={14} />
            </Link>
          </div>

          <div className="panel" style={{ padding: 20 }}>
            <BarChart3 size={22} style={{ color: '#64d98b' }} />
            <span className="eyebrow" style={{ display: 'block', marginTop: 8 }}>DAILY GOAL COMPLETION</span>
            <h3 className="heading-md" style={{ marginTop: 6 }}>3 of 5 goals completed</h3>
            <div className="progress-track" style={{ marginTop: 12 }}>
              <div className="progress-fill" style={{ width: '60%' }} />
            </div>
            <small style={{ color: '#8e98ae', display: 'block', marginTop: 8 }}>+25 XP upon daily completion</small>
          </div>
        </div>
      </section>
    </div>
  );
}
