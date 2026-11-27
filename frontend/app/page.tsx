'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, BrainCircuit, Bug, Code2, Target,
  Sparkles, Flame, Zap, GitBranch, BarChart3,
  TrendingUp, CheckCircle2, AlertTriangle, RotateCcw,
  BookOpen, Compass, ChevronRight, Clock
} from 'lucide-react';
import { learningStore, LearnerProfile, Recommendation, RevisionPlanItem, Weakness } from '../lib/learningStore';

export default function DashboardPage() {
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [revisionPlan, setRevisionPlan] = useState<RevisionPlanItem[]>([]);
  const [weaknesses, setWeaknesses] = useState<Weakness[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [prof, recs, plan] = await Promise.all([
          learningStore.fetchLearnerProfile(),
          learningStore.fetchRecommendations(),
          learningStore.fetchRevisionPlan(),
        ]);
        setProfile(prof);
        setRecommendations(recs);
        setRevisionPlan(plan);
        setWeaknesses(learningStore.getWeaknesses());
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  const readiness = profile?.readiness;
  const isColdStart = !readiness || readiness.confidence === 'not_assessed' || (profile?.stats?.total_attempts ?? 0) === 0;
  const overallScore = readiness ? Math.round(readiness.overall_score * 100) : 0;
  const topWeaknesses = weaknesses.slice(0, 3);
  const primaryRec = recommendations[0];

  // Derive strongest and weakest topics from profile topics
  const assessedTopics = (profile?.topics || []).filter(t => t.status === 'assessed');
  const sortedTopics = [...assessedTopics].sort((a, b) => b.mastery_score - a.mastery_score);
  const strongestTopic = sortedTopics[0]?.title || sortedTopics[0]?.topic || null;
  const weakestTopic = sortedTopics[sortedTopics.length - 1]?.title || sortedTopics[sortedTopics.length - 1]?.topic || null;

  return (
    <div className="page-container" style={{ paddingBottom: 40 }}>
      {/* 1. DASHBOARD HEADER */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <div>
          <span className="eyebrow" style={{ color: '#7c86f8' }}>PERSONAL AI DSA MENTOR</span>
          <h1 className="heading-xl" style={{ margin: '8px 0 6px' }}>
            Good evening, <span className="text-accent">Student</span>
          </h1>
          <p className="body-text" style={{ fontSize: 15, maxWidth: 600 }}>
            Continue building your DSA mastery through code execution, visual debugging, and adaptive spaced practice.
          </p>
        </div>

        {/* Real streak indicator if attempts exist */}
        {!isColdStart && (profile?.stats?.total_attempts ?? 0) > 0 && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 14px',
            background: 'rgba(251, 191, 36, 0.1)',
            border: '1px solid #fbbf24',
            borderRadius: 8,
            color: '#fde68a',
            fontSize: 13,
            fontWeight: 700
          }}>
            <Flame size={18} style={{ color: '#f59e0b' }} />
            <span>Active Learner Streak</span>
          </div>
        )}
      </header>

      {/* 2. HERO: YOUR DSA READINESS */}
      <section className="card-accent" style={{
        borderRadius: 16,
        padding: '24px 28px',
        marginBottom: 24,
        background: 'linear-gradient(135deg, #111728 0%, #0c101a 100%)',
        border: '1px solid #242c44',
        display: 'grid',
        gridTemplateColumns: isColdStart ? '1fr' : '1.2fr 1fr',
        alignItems: 'center',
        gap: 24
      }}>
        {isColdStart ? (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Compass size={20} style={{ color: '#7c86f8' }} />
              <span className="eyebrow" style={{ color: '#9da7ff' }}>YOUR DSA READINESS · COLD START</span>
            </div>
            <h2 className="heading-lg" style={{ margin: '6px 0 10px' }}>Not Assessed Yet</h2>
            <p className="body-text" style={{ fontSize: 14, maxWidth: 580, marginBottom: 16 }}>
              Complete a few problems or start your diagnostic to build your personalized mastery model, error signatures, and spaced revision schedule.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link href="/practice" className="btn-primary">
                Start Diagnostic Practice <ArrowRight size={15} />
              </Link>
              <Link href="/learn" className="btn-secondary">
                Explore Roadmap
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div>
              <span className="eyebrow" style={{ color: '#9da7ff' }}>YOUR DSA READINESS</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, margin: '8px 0 12px' }}>
                <span style={{ fontSize: 48, fontWeight: 900, color: '#eef2ff', fontFamily: 'JetBrains Mono, monospace' }}>
                  {overallScore}%
                </span>
                <span style={{
                  fontSize: 12,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: readiness?.confidence === 'confident' ? '#64d98b' : '#ffb66f',
                  background: readiness?.confidence === 'confident' ? 'rgba(100,217,139,0.1)' : 'rgba(255,182,111,0.1)',
                  padding: '2px 8px',
                  borderRadius: 4,
                  border: '1px solid currentColor'
                }}>
                  {readiness?.confidence} Confidence
                </span>
              </div>

              <div className="progress-track" style={{ height: 8, maxWidth: 360, marginBottom: 14 }}>
                <div className="progress-fill" style={{ width: `${overallScore}%`, background: 'linear-gradient(90deg, #7c86f8, #64d98b)' }} />
              </div>

              <div style={{ display: 'flex', gap: 20, fontSize: 13 }}>
                {strongestTopic && (
                  <div>
                    <span style={{ color: '#64748b', fontSize: 11, display: 'block' }}>STRONGEST</span>
                    <b style={{ color: '#86efac' }}>{strongestTopic}</b>
                  </div>
                )}
                {weakestTopic && (
                  <div>
                    <span style={{ color: '#64748b', fontSize: 11, display: 'block' }}>NEEDS ATTENTION</span>
                    <b style={{ color: '#fca5a5' }}>{weakestTopic}</b>
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', borderLeft: '1px solid #1e2637', paddingLeft: 24 }}>
              <span style={{ fontSize: 12, color: '#8e98ae', marginBottom: 10 }}>
                Mastery is evaluated dynamically via Bayesian Knowledge Tracing with hint penalties across all valid submissions.
              </span>
              <Link href="/progress" className="btn-secondary" style={{ fontSize: 12 }}>
                View Full Progress &amp; Mistakes <ChevronRight size={14} />
              </Link>
            </div>
          </>
        )}
      </section>

      {/* 3. CORE LEARNING GRID: TODAY'S PLAN & RECOMMENDED NEXT */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18, marginBottom: 24 }}>
        {/* RECOMMENDED NEXT PROBLEM */}
        <div className="panel" style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className="eyebrow" style={{ color: '#9da7ff' }}>RECOMMENDED NEXT</span>
              <span style={{
                fontSize: 10,
                fontWeight: 800,
                color: '#ffb66f',
                background: 'rgba(255, 182, 111, 0.1)',
                padding: '2px 6px',
                borderRadius: 4,
                border: '1px solid #ffb66f'
              }}>
                {primaryRec?.difficulty || 'MEDIUM'}
              </span>
            </div>

            <h3 style={{ fontSize: 18, fontWeight: 800, color: '#eef2ff', margin: '4px 0 8px' }}>
              {primaryRec?.algorithm || 'Two Sum (Sorted Array)'}
            </h3>

            <p style={{ fontSize: 13, color: '#c3c9d7', lineHeight: 1.5, marginBottom: 12 }}>
              {primaryRec?.reasons?.[0] || 'Reinforces boundary checking and two-pointer invariant tracking before advancing to dynamic sliding windows.'}
            </p>

            <div style={{ display: 'flex', gap: 14, fontSize: 11, color: '#64748b', marginBottom: 16 }}>
              <span>Pattern: <b style={{ color: '#cbd5e1' }}>{primaryRec?.pattern || 'Two Pointers'}</b></span>
              <span>Priority: <b style={{ color: '#cbd5e1' }}>{primaryRec?.priority_score ? `${Math.round(primaryRec.priority_score * 100)}%` : 'Standard'}</b></span>
            </div>
          </div>

          <Link
            href={`/practice?alg=${encodeURIComponent((primaryRec?.pattern || 'two_pointers').toLowerCase().replace(/\s+/g, '_'))}`}
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
          >
            Solve Problem Now <ArrowRight size={14} />
          </Link>
        </div>

        {/* TODAY'S PLAN / REVISION SCHEDULE */}
        <div className="panel" style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className="eyebrow" style={{ color: '#a78bfa' }}>TODAY&apos;S LEARNING PLAN</span>
              <span style={{ fontSize: 11, color: '#8e98ae' }}>
                {revisionPlan.length > 0 ? `${revisionPlan.length} scheduled` : 'Caught up'}
              </span>
            </div>

            {revisionPlan.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '8px 0 16px' }}>
                {revisionPlan.slice(0, 3).map((item, idx) => (
                  <div key={idx} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 6,
                    background: '#080b12',
                    border: '1px solid #1e2637',
                    fontSize: 12
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <RotateCcw size={14} style={{ color: '#a78bfa' }} />
                      <span style={{ color: '#eef2ff', fontWeight: 600 }}>{item.concept || item.topic}</span>
                    </div>
                    <span style={{
                      fontSize: 10,
                      color: item.due ? '#f87171' : '#ffb66f',
                      fontWeight: 700,
                      textTransform: 'uppercase'
                    }}>
                      {item.due ? 'DUE TODAY' : 'UPCOMING'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '16px 0', color: '#8e98ae', fontSize: 13 }}>
                <CheckCircle2 size={24} style={{ color: '#64d98b', marginBottom: 8 }} />
                <p>You&apos;re completely caught up! No spaced revisions are overdue today.</p>
              </div>
            )}
          </div>

          <Link href="/revision" className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>
            Open Revision Schedule <ChevronRight size={14} />
          </Link>
        </div>
      </div>

      {/* 4. NEEDS ATTENTION & WEAKNESSES */}
      <section style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <span className="eyebrow" style={{ color: '#f87171' }}>NEEDS ATTENTION</span>
            <h2 className="heading-md" style={{ marginTop: 2 }}>Recurring Learning Mistakes</h2>
          </div>
          <Link href="/mistakes" style={{ fontSize: 12, color: '#9da7ff', fontWeight: 600 }}>
            View all mistakes →
          </Link>
        </div>

        {topWeaknesses.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
            {topWeaknesses.map((w: Weakness, idx: number) => (
              <div key={idx} className="card" style={{ borderLeft: '3px solid #ef4444', padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                  <b style={{ color: '#eef2ff', fontSize: 14 }}>{w.related_algorithm || w.related_pattern || w.weakness_type}</b>
                  <span style={{
                    fontSize: 9,
                    fontWeight: 800,
                    padding: '2px 6px',
                    borderRadius: 4,
                    background: 'rgba(239, 68, 68, 0.1)',
                    color: '#fca5a5',
                    border: '1px solid #ef4444'
                  }}>
                    {w.severity.toUpperCase()}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 8 }}>
                  {w.weakness_type}
                </div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  {w.frequency} recorded attempts · Severity: <b style={{ color: '#fca5a5' }}>{w.severity}</b>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="panel" style={{ padding: 20, textAlign: 'center', color: '#8e98ae', fontSize: 13 }}>
            <p>No recurring weakness patterns recorded yet. Continue solving practice problems to build this analysis.</p>
          </div>
        )}
      </section>

      {/* 5. EXPLORE THE LEARNING ENGINES */}
      <section>
        <span className="eyebrow">INTEGRATED WORKSPACE ENGINES</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginTop: 10 }}>
          <Link href="/practice" className="card" style={{ padding: 14 }}>
            <Target size={20} style={{ color: '#64d98b', marginBottom: 6 }} />
            <b style={{ color: '#eef2ff', fontSize: 13, display: 'block' }}>Code Lab</b>
            <small style={{ color: '#8e98ae' }}>Write, run, and submit code with instant review.</small>
          </Link>

          <Link href="/playground" className="card" style={{ padding: 14 }}>
            <Sparkles size={20} style={{ color: '#7c86f8', marginBottom: 6 }} />
            <b style={{ color: '#eef2ff', fontSize: 13, display: 'block' }}>Visualizer</b>
            <small style={{ color: '#8e98ae' }}>Execution-aware verified traces &amp; voice guidance.</small>
          </Link>

          <Link href="/playground/debugger" className="card" style={{ padding: 14 }}>
            <Bug size={20} style={{ color: '#f87171', marginBottom: 6 }} />
            <b style={{ color: '#eef2ff', fontSize: 13, display: 'block' }}>Visual Debugger</b>
            <small style={{ color: '#8e98ae' }}>Inspect failure traces &amp; non-shrinking loops.</small>
          </Link>

          <Link href="/learn" className="card" style={{ padding: 14 }}>
            <BookOpen size={20} style={{ color: '#38bdf8', marginBottom: 6 }} />
            <b style={{ color: '#eef2ff', fontSize: 13, display: 'block' }}>Roadmap</b>
            <small style={{ color: '#8e98ae' }}>Adaptive topic progression based on mastery.</small>
          </Link>
        </div>
      </section>
    </div>
  );
}
