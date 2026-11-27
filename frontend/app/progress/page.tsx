'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  BarChart3, Flame, Trophy, Calendar, CheckCircle2, RotateCcw,
  Sparkles, ShieldCheck, BookmarkCheck, Brain, TrendingUp,
  TrendingDown, AlertTriangle, ChevronRight, Clock, Zap, Target,
  ShieldAlert, Award, ArrowUpRight, Check, X
} from 'lucide-react';
import { apiSafe } from '../../lib/api';
import { getCurrentSession, UserSession, saveSession } from '../../lib/supabase';
import {
  learningStore, Recommendation, RevisionPlanItem, Weakness,
  LearnerProfile, MistakeItem, SkillMasteryItem
} from '../../lib/learningStore';

interface TopicMastery {
  topic_id: string;
  topic_name: string;
  mastery_score: number;
  problems_solved: number;
  total_problems: number;
  status: 'mastered' | 'practicing' | 'learning';
}

interface RevisionCard {
  id: string;
  concept_key: string;
  concept_title: string;
  topic_id: string;
  difficulty: 'easy' | 'good' | 'hard';
  next_review_due: string;
  notes?: string;
}

const DEFAULT_TOPICS: TopicMastery[] = [
  { topic_id: 'arrays', topic_name: 'Arrays & Hashing', mastery_score: 92, problems_solved: 24, total_problems: 26, status: 'mastered' },
  { topic_id: 'binary_search', topic_name: 'Binary Search', mastery_score: 84, problems_solved: 18, total_problems: 22, status: 'mastered' },
  { topic_id: 'two_pointers', topic_name: 'Two Pointers', mastery_score: 80, problems_solved: 15, total_problems: 18, status: 'mastered' },
  { topic_id: 'sliding_window', topic_name: 'Sliding Window', mastery_score: 78, problems_solved: 14, total_problems: 18, status: 'practicing' },
  { topic_id: 'linked_lists', topic_name: 'Linked Lists', mastery_score: 76, problems_solved: 16, total_problems: 20, status: 'practicing' },
  { topic_id: 'stack_queue', topic_name: 'Stacks & Queues', mastery_score: 72, problems_solved: 12, total_problems: 16, status: 'practicing' },
  { topic_id: 'trees', topic_name: 'Trees & BST', mastery_score: 61, problems_solved: 14, total_problems: 24, status: 'practicing' },
  { topic_id: 'graphs', topic_name: 'Graphs (BFS/DFS/Dijkstra)', mastery_score: 48, problems_solved: 9, total_problems: 22, status: 'learning' },
  { topic_id: 'recursion', topic_name: 'Recursion & Backtracking', mastery_score: 55, problems_solved: 8, total_problems: 15, status: 'learning' },
  { topic_id: 'dynamic_programming', topic_name: 'Dynamic Programming', mastery_score: 32, problems_solved: 5, total_problems: 25, status: 'learning' },
];

const DEFAULT_REVISION_ITEMS: RevisionCard[] = [
  { id: 'rev-1', concept_key: 'binary_search_bounds', concept_title: 'Binary Search: Left vs Mid Bound Updates', topic_id: 'binary_search', difficulty: 'hard', next_review_due: 'Today', notes: 'Always use left = mid + 1 and right = mid - 1 for standard 3-way compare to avoid infinite loops.' },
  { id: 'rev-2', concept_key: 'sliding_window_shrink', concept_title: 'Sliding Window: Shrink Condition Logic', topic_id: 'sliding_window', difficulty: 'good', next_review_due: 'Today', notes: 'Contract the left pointer while the constraint is violated.' },
  { id: 'rev-3', concept_key: 'cycle_detection_fast_slow', concept_title: "Floyd's Cycle Finding: Fast & Slow Pointer", topic_id: 'two_pointers', difficulty: 'easy', next_review_due: 'In 3 days', notes: 'Fast moves 2 steps, slow moves 1 step.' },
];

function formatKey(key: string) {
  return key.replace(/^(algo:|pattern:|concept:)/, '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export default function ProgressPage() {
  const [session, setSession] = useState<UserSession>({ isLoggedIn: false, isDemo: true, fullName: 'Demo Learner' });
  const [topics, setTopics] = useState<TopicMastery[]>(DEFAULT_TOPICS);
  const [revisionItems, setRevisionItems] = useState<RevisionCard[]>(DEFAULT_REVISION_ITEMS);
  const [userXp, setUserXp] = useState<number>(1420);
  const [streakDays, setStreakDays] = useState<number>(5);
  const [reviewedCount, setReviewedCount] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'overview' | 'mastery' | 'mistakes' | 'revision' | 'history'>('overview');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const paramTab = new URLSearchParams(window.location.search).get('tab');
      if (paramTab && ['overview', 'mastery', 'mistakes', 'revision', 'history'].includes(paramTab)) {
        setActiveTab(paramTab as any);
      }
    }
  }, []);

  // Phase 2 / Phase 4 State
  const [p4Mastery, setP4Mastery] = useState<Record<string, number>>({});
  const [p4Recs, setP4Recs] = useState<Recommendation[]>([]);
  const [p4Plan, setP4Plan] = useState<RevisionPlanItem[]>([]);
  const [p4Weaknesses, setP4Weaknesses] = useState<Weakness[]>([]);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [activityHistory, setActivityHistory] = useState<Array<{event_type:string;algorithm:string;outcome?:string;source_feature?:string;timestamp:string}>>([]);
  const [planRevealedItems, setPlanRevealedItems] = useState<Record<string, 'done'|'skipped'>>({});

  const loadAll = useCallback(async () => {
    setSession(getCurrentSession());
    const { data: progData } = await apiSafe<any>('/api/progress');
    if (progData) {
      if (progData.topics) setTopics(progData.topics);
      if (progData.xp) setUserXp(progData.xp);
      if (progData.streak_days) setStreakDays(progData.streak_days);
    }
    const { data: revData } = await apiSafe<RevisionCard[]>('/api/revision');
    if (revData && Array.isArray(revData)) setRevisionItems(revData);

    // Phase 2 / Phase 4 data
    const [mastery, recs, plan, prof, mData] = await Promise.all([
      learningStore.fetchMastery(),
      learningStore.fetchRecommendations(),
      learningStore.fetchRevisionPlan(),
      learningStore.fetchLearnerProfile(),
      learningStore.fetchMistakes(),
    ]);

    setP4Mastery(mastery);
    setP4Recs(recs);
    setP4Plan(plan);
    setProfile(prof);
    setMistakes(mData?.mistakes || []);
    setP4Weaknesses(learningStore.getWeaknesses());
    setActivityHistory(learningStore.getActivityHistory().reverse().slice(0, 30));
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const recordRating = async (conceptKey: string, rating: 'easy' | 'good' | 'hard') => {
    setRevisionItems(prev => prev.map(item =>
      item.concept_key === conceptKey
        ? { ...item, difficulty: rating, next_review_due: rating === 'easy' ? 'In 7 days' : rating === 'good' ? 'In 3 days' : 'Tomorrow' }
        : item
    ));
    setReviewedCount(c => c + 1);
    setUserXp(x => x + 15);
    await apiSafe('/api/revision/result', { method: 'POST', body: JSON.stringify({ concept_key: conceptKey, rating }) });
    await learningStore.recordRevisionResult(conceptKey, rating === 'hard' ? 'forgot' : 'remembered');
  };

  const toggleLoginDemo = () => {
    const next = session.isLoggedIn
      ? { isLoggedIn: false, isDemo: true, fullName: 'Demo Learner', email: 'demo@algomentor.dev' }
      : { isLoggedIn: true, isDemo: false, fullName: 'Alex Rivera', email: 'alex@example.com' };
    setSession(next); saveSession(next);
  };

  const handlePlanAction = async (item: RevisionPlanItem, action: 'done' | 'skipped') => {
    setPlanRevealedItems(prev => ({ ...prev, [item.topic]: action }));
    await learningStore.completeRevisionItem(item.topic, action === 'done' ? 'complete' : 'skip');
    await learningStore.recordRevisionResult(item.topic, action === 'done' ? 'remembered' : 'skipped');
  };

  const readiness = profile?.readiness;
  const overallMastery = readiness?.overall_score ?? (topics.length
    ? Math.round(topics.reduce((acc, t) => acc + t.mastery_score, 0) / topics.length) : 0);

  const p4AlgoMastery = Object.entries(p4Mastery).filter(([k]) => k.startsWith('algo:'));
  const p4PatternMastery = Object.entries(p4Mastery).filter(([k]) => k.startsWith('pattern:'));
  const p4ConceptMastery = Object.entries(p4Mastery).filter(([k]) => k.startsWith('concept:'));

  const strongest = [...topics].sort((a, b) => b.mastery_score - a.mastery_score).slice(0, 3);
  const weakest = [...topics].sort((a, b) => a.mastery_score - b.mastery_score).slice(0, 3);
  const totalPlanMins = p4Plan.reduce((s, i) => s + i.estimated_minutes, 0);

  const tabs = ['overview', 'mastery', 'mistakes', 'revision', 'history'] as const;

  return (
    <div className="page-container">
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Brain size={24} style={{ color: '#7c86f8' }} />
            <span className="eyebrow">PERSONAL AI MENTOR · PHASE 2</span>
          </div>
          <h1 className="heading-xl" style={{ margin: '8px 0 6px' }}>Learner Intelligence &amp; Mastery</h1>
          <p className="body-text">Deterministic BKT knowledge tracing, mistake recurrence memory, and adaptive recommendations.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="panel" style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#eef2ff' }}>
                {session.fullName} {session.isDemo && <span style={{ color: '#64d98b', fontSize: 11 }}>(Demo)</span>}
              </div>
              <small style={{ color: '#8e98ae' }}>{session.email || 'Recruiter Sandbox'}</small>
            </div>
            <button className="btn-secondary" style={{ padding: '5px 10px', fontSize: 11 }} onClick={toggleLoginDemo}>
              {session.isLoggedIn ? 'Demo' : 'Login'}
            </button>
          </div>
          <button className="btn-secondary" onClick={loadAll} style={{ gap: 6, display: 'flex', alignItems: 'center' }}>
            <RotateCcw size={13} /> Refresh
          </button>
        </div>
      </header>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { label: 'Overall DSA Readiness', value: `${overallMastery}%`, sub: `${readiness?.confidence || 'Calibrating'} Confidence`, color: '#64d98b', icon: <ShieldCheck size={16} /> },
          { label: 'Submissions Recorded', value: `${profile?.stats?.total_attempts ?? 0}`, sub: `${profile?.stats?.passed_attempts ?? 0} Passed`, color: '#9da7ff', icon: <Sparkles size={16} /> },
          { label: 'Solve Independence', value: `${profile?.stats?.independence_rate ?? 0}%`, sub: 'Solved with 0 hints', color: '#ffb66f', icon: <Award size={16} /> },
          { label: 'Mistakes Tracked', value: `${mistakes.length}`, sub: `${mistakes.filter(m => m.trend === 'chronic').length} Chronic`, color: '#f0abfc', icon: <BookmarkCheck size={16} /> },
        ].map(k => (
          <div key={k.label} className="card card-accent" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow" style={{ fontSize: 9 }}>{k.label.toUpperCase()}</span>
              <span style={{ color: k.color }}>{k.icon}</span>
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: k.color, margin: '6px 0 2px' }}>{k.value}</div>
            <small style={{ color: '#8e98ae', fontSize: 11 }}>{k.sub}</small>
          </div>
        ))}
      </div>

      {/* Tab Navigation */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 18, borderBottom: '1px solid #1e2637', paddingBottom: 8 }}>
        {tabs.map(t => (
          <button key={t} className="btn-secondary" onClick={() => setActiveTab(t)}
            style={{
              borderColor: activeTab === t ? '#7c86f8' : '#1e2637',
              color: activeTab === t ? '#fff' : '#8e98ae',
              background: activeTab === t ? 'rgba(124,134,248,0.12)' : 'transparent',
              textTransform: 'capitalize',
              fontWeight: activeTab === t ? 700 : 500,
            }}>
            {t === 'mistakes' ? 'Mistake Memory' : t}
          </button>
        ))}
      </div>

      {/* ---- OVERVIEW TAB ---- */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 18 }}>
          {/* Readiness Pillar Breakdown */}
          <div className="panel" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} style={{ color: '#64d98b' }} /> DSA READINESS ASSESSMENT
              </span>
              <span style={{
                fontSize: 11,
                padding: '2px 8px',
                borderRadius: 4,
                background: readiness?.confidence === 'confident' ? 'rgba(100,217,139,0.15)' : 'rgba(124,134,248,0.15)',
                color: readiness?.confidence === 'confident' ? '#64d98b' : '#9da7ff',
                textTransform: 'capitalize',
                fontWeight: 600,
              }}>
                {readiness?.confidence || 'Calibrating'}
              </span>
            </div>

            <div style={{ display: 'grid', gap: 14 }}>
              {[
                { label: 'Topic Coverage (25%)', val: readiness?.topic_coverage_score ?? 60, desc: `${readiness?.assessed_topics_count ?? 3}/${readiness?.total_core_topics ?? 8} core topics assessed >= 50%` },
                { label: 'Core Concept Mastery (30%)', val: readiness?.core_mastery_score ?? 68, desc: 'Weighted average across assessed topics' },
                { label: 'Pattern Recognition (20%)', val: readiness?.pattern_score ?? 65, desc: 'Two Pointers, Sliding Window, Binary Search' },
                { label: 'Independent Solve Rate (15%)', val: readiness?.independent_rate_score ?? 80, desc: 'Solutions completed without requesting hints' },
                { label: 'Revision Retention (10%)', val: readiness?.revision_retention_score ?? 75, desc: 'Spaced repetition recall consistency' },
              ].map(p => (
                <div key={p.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                    <span style={{ color: '#eef2ff', fontWeight: 600 }}>{p.label}</span>
                    <span style={{ color: '#9da7ff', fontWeight: 700 }}>{p.val}%</span>
                  </div>
                  <div className="progress-track" style={{ height: 6 }}>
                    <div className="progress-fill" style={{ width: `${p.val}%`, background: '#7c86f8' }} />
                  </div>
                  <small style={{ color: '#8e98ae', fontSize: 11, marginTop: 2, display: 'block' }}>{p.desc}</small>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid #1e2637', margin: '20px 0 14px' }} />

            {/* Strongest & Weakest */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
                  <TrendingUp size={12} style={{ color: '#64d98b' }} /> STRONGEST
                </span>
                {strongest.map(t => (
                  <div key={t.topic_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span style={{ color: '#c3c9d7' }}>{t.topic_name}</span>
                    <b style={{ color: '#64d98b' }}>{t.mastery_score}%</b>
                  </div>
                ))}
              </div>
              <div>
                <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
                  <TrendingDown size={12} style={{ color: '#f87171' }} /> NEEDS ATTENTION
                </span>
                {weakest.map(t => (
                  <div key={t.topic_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                    <span style={{ color: '#c3c9d7' }}>{t.topic_name}</span>
                    <b style={{ color: '#f87171' }}>{t.mastery_score}%</b>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* AI Mentor Recommendations */}
          <div className="panel" style={{ padding: 20 }}>
            <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
              <Zap size={13} style={{ color: '#fbbf24' }} /> TARGETED RECOMMENDATIONS
            </span>
            {p4Recs.length === 0 ? (
              <p style={{ color: '#8e98ae', fontSize: 13, padding: '20px 0', textAlign: 'center' }}>
                Complete code submissions to generate adaptive recommendations.
              </p>
            ) : (
              p4Recs.slice(0, 3).map((rec, i) => {
                const name = rec.algorithm || rec.pattern || rec.concept || 'Unknown';
                return (
                  <div key={i} className="card" style={{ padding: 12, marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <b style={{ fontSize: 13, color: '#eef2ff' }}>{formatKey(name)}</b>
                      <span style={{ fontSize: 11, color: '#9da7ff', background: 'rgba(124,134,248,.1)', padding: '2px 7px', borderRadius: 4 }}>
                        {rec.mastery_snapshot.toFixed(0)}% mastery
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: '#8e98ae', marginBottom: 8 }}>
                      {rec.reasons.slice(0, 2).map((r, ri) => <div key={ri}>• {r}</div>)}
                    </div>
                    <span style={{ fontSize: 11, color: '#64d98b' }}>
                      {rec.activity_type === 'practice' ? '→ Practice recommended' : '→ Review recommended'}
                    </span>
                  </div>
                );
              })
            )}

            {/* Active Weaknesses Strip */}
            {p4Weaknesses.length > 0 && (
              <>
                <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '16px 0 10px' }}>
                  <AlertTriangle size={13} style={{ color: '#fbbf24' }} /> ACTIVE WEAKNESSES
                </span>
                {p4Weaknesses.slice(0, 3).map((w, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, padding: '8px 10px', background: '#0a0e17', borderRadius: 7, border: '1px solid #1e2637' }}>
                    <span style={{ fontSize: 12, color: '#eef2ff' }}>{formatKey(w.weakness_type)}</span>
                    <span style={{ fontSize: 11, color: w.severity === 'high' ? '#f87171' : w.severity === 'medium' ? '#fbbf24' : '#8e98ae' }}>
                      {w.severity} · {w.frequency}×
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* ---- MASTERY TAB ---- */}
      {activeTab === 'mastery' && (
        <div style={{ display: 'grid', gap: 18 }}>
          {/* Topic Mastery with Confidence Levels */}
          <div className="panel" style={{ padding: 20 }}>
            <span className="eyebrow" style={{ marginBottom: 14, display: 'block' }}>
              TOPIC MASTERY (BAYESIAN KNOWLEDGE TRACING)
            </span>
            <div style={{ display: 'grid', gap: 12 }}>
              {(profile?.topics && profile.topics.length > 0 ? profile.topics : topics.map(t => ({
                topic: t.topic_id,
                title: t.topic_name,
                mastery_score: t.mastery_score,
                attempts_count: t.problems_solved,
                confidence_level: 'medium',
                status: 'assessed',
              }))).map(t => (
                <div key={t.topic || t.title}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <b style={{ fontSize: 13, color: '#eef2ff' }}>{t.title || formatKey(t.topic || '')}</b>
                      <span style={{
                        fontSize: 10,
                        padding: '1px 6px',
                        borderRadius: 3,
                        background: t.confidence_level === 'not_assessed' ? 'rgba(90,99,120,0.2)' : 'rgba(124,134,248,0.15)',
                        color: t.confidence_level === 'not_assessed' ? '#8e98ae' : '#9da7ff',
                        textTransform: 'capitalize',
                      }}>
                        {t.confidence_level.replace('_', ' ')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: '#8e98ae' }}>{t.attempts_count} attempts</span>
                      <b style={{ fontSize: 13, color: t.mastery_score >= 80 ? '#64d98b' : t.mastery_score >= 60 ? '#ffb66f' : t.mastery_score > 0 ? '#9da7ff' : '#5a6378' }}>
                        {t.status === 'not_assessed' ? 'Not Assessed' : `${t.mastery_score.toFixed(0)}%`}
                      </b>
                    </div>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{
                      width: `${t.mastery_score}%`,
                      background: t.mastery_score >= 80 ? 'linear-gradient(90deg,#275747,#64d98b)' : t.mastery_score >= 60 ? 'linear-gradient(90deg,#6875f5,#9da7ff)' : 'linear-gradient(90deg,#f87171,#fbbf24)'
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Granular Mastery: Algorithms / Patterns / Concepts */}
          {Object.keys(p4Mastery).length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
              {[
                { label: 'Algorithm Mastery', items: p4AlgoMastery, color: '#7c86f8' },
                { label: 'Pattern Mastery', items: p4PatternMastery, color: '#64d98b' },
                { label: 'Concept Mastery', items: p4ConceptMastery, color: '#fbbf24' },
              ].map(section => (
                <div key={section.label} className="panel" style={{ padding: 16 }}>
                  <span className="eyebrow" style={{ marginBottom: 12, display: 'block', color: section.color }}>{section.label.toUpperCase()}</span>
                  {section.items.length === 0
                    ? <p style={{ color: '#8e98ae', fontSize: 12 }}>No data yet. Complete submissions.</p>
                    : section.items.map(([k, v]) => (
                      <div key={k} style={{ marginBottom: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#c3c9d7', marginBottom: 4 }}>
                          <span>{formatKey(k)}</span>
                          <b style={{ color: v >= 75 ? '#64d98b' : v >= 50 ? '#ffb66f' : '#f87171' }}>{v.toFixed(0)}%</b>
                        </div>
                        <div className="progress-track" style={{ height: 5 }}>
                          <div className="progress-fill" style={{ width: `${v}%`, background: section.color }} />
                        </div>
                      </div>
                    ))
                  }
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---- MISTAKE MEMORY TAB (PHASE 2) ---- */}
      {activeTab === 'mistakes' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="panel" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <span className="eyebrow" style={{ color: '#f87171' }}>PERSISTENT MISTAKE MEMORY</span>
                <h3 style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 700, color: '#f3f4f6' }}>
                  Habitual Error Detection &amp; Recurrence Tracking
                </h3>
              </div>
              <span style={{ fontSize: 12, color: '#8e98ae' }}>
                {mistakes.length} error patterns indexed
              </span>
            </div>

            {mistakes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0', color: '#8e98ae' }}>
                <CheckCircle2 size={32} style={{ color: '#64d98b', margin: '0 auto 8px' }} />
                <p style={{ fontSize: 14, color: '#eef2ff' }}>No recurring mistakes logged yet!</p>
                <small style={{ fontSize: 12 }}>Submit your code in Practice mode to analyze boundary and logic patterns.</small>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
                {mistakes.map((m, idx) => (
                  <div key={idx} className="card" style={{ padding: 16, borderLeft: m.severity === 'high' ? '4px solid #f87171' : m.severity === 'medium' ? '4px solid #fbbf24' : '4px solid #7c86f8' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <div>
                        <b style={{ fontSize: 14, color: '#f3f4f6' }}>{m.title || formatKey(m.mistake_key)}</b>
                        <div style={{ fontSize: 11, color: '#8e98ae', marginTop: 2 }}>
                          Topic: {formatKey(m.topic)} {m.pattern && `· Pattern: ${m.pattern}`}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <span style={{
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          padding: '2px 6px',
                          borderRadius: 3,
                          background: m.severity === 'high' ? 'rgba(248,113,113,0.15)' : m.severity === 'medium' ? 'rgba(251,191,36,0.15)' : 'rgba(124,134,248,0.15)',
                          color: m.severity === 'high' ? '#f87171' : m.severity === 'medium' ? '#fbbf24' : '#9da7ff',
                        }}>
                          {m.severity} severity
                        </span>
                        <span style={{
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          padding: '2px 6px',
                          borderRadius: 3,
                          background: m.trend === 'chronic' ? 'rgba(236,72,153,0.15)' : m.trend === 'improving' ? 'rgba(100,217,139,0.15)' : 'rgba(148,163,184,0.15)',
                          color: m.trend === 'chronic' ? '#f472b6' : m.trend === 'improving' ? '#64d98b' : '#cbd5e1',
                        }}>
                          {m.trend} ({m.occurrence_count}×)
                        </span>
                      </div>
                    </div>

                    <p style={{ fontSize: 12, color: '#c3c9d7', marginBottom: 10, lineHeight: 1.4 }}>
                      {m.description}
                    </p>

                    {m.last_context && (
                      <div style={{ fontSize: 11, color: '#fca5a5', background: 'rgba(248,113,113,0.06)', padding: '6px 8px', borderRadius: 5, marginBottom: 10 }}>
                        Context: {m.last_context}
                      </div>
                    )}

                    <div style={{ borderTop: '1px solid #1e2637', paddingTop: 10 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#64d98b', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                        <Target size={12} /> Mentor Remedy:
                      </div>
                      <p style={{ fontSize: 12, color: '#94a3b8', margin: 0, lineHeight: 1.4 }}>
                        {m.remedy}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---- REVISION TAB ---- */}
      {activeTab === 'revision' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
          {/* Smart Revision Plan */}
          <div className="panel" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span className="eyebrow" style={{ color: '#7c86f8' }}>TODAY&apos;S REVISION PLAN · ~{totalPlanMins} min</span>
              <Clock size={14} style={{ color: '#8e98ae' }} />
            </div>
            {p4Plan.length === 0
              ? <p style={{ color: '#8e98ae', fontSize: 13 }}>No plan yet. Complete practice activities to generate a personalised plan.</p>
              : p4Plan.map((item, i) => {
                const done = planRevealedItems[item.topic];
                return (
                  <div key={i} className="card" style={{ padding: 12, marginBottom: 10, opacity: done ? 0.5 : 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                      <div>
                        <b style={{ fontSize: 13, color: '#eef2ff' }}>{item.topic}</b>
                        {item.concept && <div style={{ fontSize: 11, color: '#8e98ae' }}>{item.concept}</div>}
                      </div>
                      <span style={{ fontSize: 11, color: '#9da7ff' }}>{item.estimated_minutes} min</span>
                    </div>
                    <div style={{ fontSize: 11, color: '#8e98ae', marginBottom: 8 }}>
                      {item.mastery_pct > 0 && <span>Mastery: {item.mastery_pct.toFixed(0)}% · </span>}
                      {item.reason}
                    </div>
                    {!done && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="chip" onClick={() => handlePlanAction(item, 'done')} style={{ color: '#86efac', borderColor: '#275747' }}>✓ Remembered</button>
                        <button className="chip" onClick={() => handlePlanAction(item, 'skipped')} style={{ color: '#8e98ae' }}>Skip</button>
                      </div>
                    )}
                    {done && <span style={{ fontSize: 11, color: done === 'done' ? '#64d98b' : '#8e98ae' }}>{done === 'done' ? '✓ Completed' : '→ Skipped'}</span>}
                  </div>
                );
              })
            }
          </div>

          {/* Spaced Repetition Cards */}
          <div className="panel" style={{ padding: 20, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span className="eyebrow" style={{ color: '#64d98b' }}>SPACED REPETITION (LEITNER INTERVALS)</span>
              <span style={{ fontSize: 11, color: '#8e98ae' }}>{revisionItems.length} cards</span>
            </div>
            <div style={{ display: 'grid', gap: 12, flex: 1 }}>
              {revisionItems.map(card => (
                <div key={card.id} className="card" style={{ padding: 14, background: '#0a0e17' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                    <b style={{ fontSize: 13, color: '#eef2ff' }}>{card.concept_title}</b>
                    <span style={{ fontSize: 11, color: '#64d98b', background: 'rgba(100,217,139,.1)', padding: '2px 6px', borderRadius: 4 }}>{card.next_review_due}</span>
                  </div>
                  {card.notes && <p className="body-text" style={{ fontSize: 12, color: '#8e98ae', marginBottom: 10 }}>{card.notes}</p>}
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['hard', 'good', 'easy'] as const).map(r => (
                      <button key={r} className="chip" onClick={() => recordRating(card.concept_key, r)}
                        style={{ borderColor: card.difficulty === r ? (r === 'hard' ? '#f87171' : r === 'good' ? '#fbbf24' : '#64d98b') : '#242b3d', color: r === 'hard' ? '#fca5a5' : r === 'good' ? '#fef08a' : '#86efac' }}>
                        {r === 'hard' ? 'Hard (1d)' : r === 'good' ? 'Good (3d)' : 'Easy (7d)'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ---- HISTORY TAB ---- */}
      {activeTab === 'history' && (
        <div className="panel" style={{ padding: 20 }}>
          <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16 }}>
            <Calendar size={13} style={{ color: '#7c86f8' }} /> SUBMISSION &amp; ACTIVITY TIMELINE
          </span>
          {activityHistory.length === 0
            ? <p style={{ color: '#8e98ae', fontSize: 13 }}>No activity yet. Complete submissions in Practice mode.</p>
            : (
              <div style={{ display: 'grid', gap: 8 }}>
                {activityHistory.map((ev, i) => {
                  const isSuccess = ev.outcome === 'success' || ev.event_type.includes('SUCCESS') || ev.event_type.includes('CORRECT');
                  const isFailure = ev.outcome === 'failure' || ev.event_type.includes('FAILURE') || ev.event_type.includes('INCORRECT') || ev.event_type.includes('ERROR');
                  const icon = isSuccess ? <CheckCircle2 size={14} color="#64d98b" /> : isFailure ? <AlertTriangle size={14} color="#fbbf24" /> : <ChevronRight size={14} color="#8e98ae" />;
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: '#080b12', borderRadius: 8, border: '1px solid #1e2637' }}>
                      {icon}
                      <div style={{ flex: 1 }}>
                        <span style={{ fontSize: 13, color: '#eef2ff' }}>{formatKey(ev.algorithm)}</span>
                        <span style={{ fontSize: 11, color: '#8e98ae', marginLeft: 8 }}>{ev.event_type.replace(/_/g, ' ')}</span>
                        {ev.source_feature && <span style={{ fontSize: 11, color: '#7c86f8', marginLeft: 8 }}>via {ev.source_feature}</span>}
                      </div>
                      <span style={{ fontSize: 11, color: '#8e98ae' }}>{new Date(ev.timestamp).toLocaleTimeString()}</span>
                    </div>
                  );
                })}
              </div>
            )
          }
        </div>
      )}
    </div>
  );
}
