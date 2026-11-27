'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  BarChart3, Flame, Trophy, Calendar, CheckCircle2, RotateCcw,
  Sparkles, ShieldCheck, BookmarkCheck, Brain, TrendingUp,
  TrendingDown, AlertTriangle, ChevronRight, Clock, Zap, Target
} from 'lucide-react';
import { apiSafe } from '../../lib/api';
import { getCurrentSession, UserSession, saveSession } from '../../lib/supabase';
import { learningStore, Recommendation, RevisionPlanItem, Weakness } from '../../lib/learningStore';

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
  const [activeTab, setActiveTab] = useState<'overview' | 'mastery' | 'revision' | 'history'>('overview');

  // Phase 4 state
  const [p4Mastery, setP4Mastery] = useState<Record<string, number>>({});
  const [p4Recs, setP4Recs] = useState<Recommendation[]>([]);
  const [p4Plan, setP4Plan] = useState<RevisionPlanItem[]>([]);
  const [p4Weaknesses, setP4Weaknesses] = useState<Weakness[]>([]);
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

    // Phase 4 data
    const [mastery, recs, plan] = await Promise.all([
      learningStore.fetchMastery(),
      learningStore.fetchRecommendations(),
      learningStore.fetchRevisionPlan(),
    ]);
    setP4Mastery(mastery);
    setP4Recs(recs);
    setP4Plan(plan);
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
  };

  const overallMastery = topics.length
    ? Math.round(topics.reduce((acc, t) => acc + t.mastery_score, 0) / topics.length) : 0;

  const p4AlgoMastery = Object.entries(p4Mastery).filter(([k]) => k.startsWith('algo:'));
  const p4PatternMastery = Object.entries(p4Mastery).filter(([k]) => k.startsWith('pattern:'));
  const p4ConceptMastery = Object.entries(p4Mastery).filter(([k]) => k.startsWith('concept:'));

  const sortedTopicsAsc = [...topics].sort((a, b) => a.mastery_score - b.mastery_score);
  const strongest = [...topics].sort((a, b) => b.mastery_score - a.mastery_score).slice(0, 3);
  const weakest = sortedTopicsAsc.slice(0, 3);

  const totalPlanMins = p4Plan.reduce((s, i) => s + i.estimated_minutes, 0);

  const tabs = ['overview', 'mastery', 'revision', 'history'] as const;

  return (
    <div className="page-container">
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Brain size={24} style={{ color: '#7c86f8' }} />
            <span className="eyebrow">ADAPTIVE LEARNING PROFILE · PHASE 4</span>
          </div>
          <h1 className="heading-xl" style={{ margin: '8px 0 6px' }}>Learning Profile</h1>
          <p className="body-text">Mastery, weaknesses, and recommendations — driven by real activity via LangGraph.</p>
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
          { label: 'Overall Mastery', value: `${overallMastery}%`, sub: 'Across all topics', color: '#64d98b', icon: <ShieldCheck size={16} /> },
          { label: 'Total XP', value: userXp.toLocaleString(), sub: '+15 XP per card', color: '#9da7ff', icon: <Sparkles size={16} /> },
          { label: 'Study Streak', value: `${streakDays}d`, sub: 'Active daily learner', color: '#ffb66f', icon: <Flame size={16} /> },
          { label: 'Daily Revisions', value: `${reviewedCount}/${revisionItems.length}`, sub: 'Spaced repetition', color: '#f0abfc', icon: <BookmarkCheck size={16} /> },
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

      {/* Tab nav */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 18 }}>
        {tabs.map(t => (
          <button key={t} className="btn-secondary" onClick={() => setActiveTab(t)}
            style={{ borderColor: activeTab === t ? '#7c86f8' : '#1e2637', color: activeTab === t ? '#fff' : '#8e98ae', textTransform: 'capitalize' }}>
            {t}
          </button>
        ))}
      </div>

      {/* ---- OVERVIEW TAB ---- */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
          {/* Strongest / Weakest */}
          <div className="panel" style={{ padding: 20 }}>
            <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
              <TrendingUp size={13} style={{ color: '#64d98b' }} /> STRONGEST SKILLS
            </span>
            {strongest.map(t => (
              <div key={t.topic_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 13, color: '#eef2ff' }}>{t.topic_name}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#64d98b' }}>{t.mastery_score}%</span>
              </div>
            ))}
            <div style={{ borderTop: '1px solid #1e2637', margin: '14px 0' }} />
            <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
              <TrendingDown size={13} style={{ color: '#f87171' }} /> NEEDS WORK
            </span>
            {weakest.map(t => (
              <div key={t.topic_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 13, color: '#eef2ff' }}>{t.topic_name}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#f87171' }}>{t.mastery_score}%</span>
              </div>
            ))}
          </div>

          {/* AI Recommendations */}
          <div className="panel" style={{ padding: 20 }}>
            <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
              <Zap size={13} style={{ color: '#fbbf24' }} /> RECOMMENDED NEXT
            </span>
            {p4Recs.length === 0 && (
              <div style={{ color: '#8e98ae', fontSize: 13, padding: '20px 0', textAlign: 'center' }}>
                Complete activities to generate personalised recommendations.
              </div>
            )}
            {p4Recs.slice(0, 3).map((rec, i) => {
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
            })}

            {/* Weaknesses */}
            {p4Weaknesses.length > 0 && (
              <>
                <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '14px 0 10px' }}>
                  <AlertTriangle size={13} style={{ color: '#fbbf24' }} /> DETECTED WEAKNESSES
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
          {/* Legacy topic mastery */}
          <div className="panel" style={{ padding: 20 }}>
            <span className="eyebrow" style={{ marginBottom: 14, display: 'block' }}>TOPIC MASTERY (DETERMINISTIC BKT)</span>
            <div style={{ display: 'grid', gap: 12 }}>
              {topics.map(t => (
                <div key={t.topic_id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                    <b style={{ fontSize: 13, color: '#eef2ff' }}>{t.topic_name}</b>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: '#8e98ae' }}>{t.problems_solved}/{t.total_problems}</span>
                      <b style={{ fontSize: 13, color: t.mastery_score >= 80 ? '#64d98b' : t.mastery_score >= 60 ? '#ffb66f' : '#9da7ff' }}>{t.mastery_score}%</b>
                    </div>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${t.mastery_score}%`, background: t.mastery_score >= 80 ? 'linear-gradient(90deg,#275747,#64d98b)' : t.mastery_score >= 60 ? 'linear-gradient(90deg,#6875f5,#9da7ff)' : 'linear-gradient(90deg,#f87171,#fbbf24)' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Phase 4 granular mastery */}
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
                    ? <p style={{ color: '#8e98ae', fontSize: 12 }}>No data yet. Complete activities.</p>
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

      {/* ---- REVISION TAB ---- */}
      {activeTab === 'revision' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
          {/* Smart Revision Plan */}
          <div className="panel" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span className="eyebrow" style={{ color: '#7c86f8' }}>TODAY'S REVISION PLAN · ~{totalPlanMins} min</span>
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
                        <button className="chip" onClick={() => handlePlanAction(item, 'done')} style={{ color: '#86efac', borderColor: '#275747' }}>✓ Done</button>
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
              <span className="eyebrow" style={{ color: '#64d98b' }}>SPACED REPETITION · TODAY</span>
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
            <div style={{ marginTop: 16, background: '#111724', padding: 12, borderRadius: 10, border: '1px solid #1e2637', display: 'flex', alignItems: 'center', gap: 12 }}>
              <Trophy size={22} style={{ color: '#fbbf24', flexShrink: 0 }} />
              <div><b style={{ fontSize: 13, color: '#eef2ff' }}>Achievement: Binary Search Master</b><small style={{ display: 'block', color: '#8e98ae', fontSize: 11 }}>Unlocked after 80%+ on boundaries.</small></div>
            </div>
          </div>
        </div>
      )}

      {/* ---- HISTORY TAB ---- */}
      {activeTab === 'history' && (
        <div className="panel" style={{ padding: 20 }}>
          <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16 }}>
            <Calendar size={13} style={{ color: '#7c86f8' }} /> LEARNING ACTIVITY HISTORY
          </span>
          {activityHistory.length === 0
            ? <p style={{ color: '#8e98ae', fontSize: 13 }}>No activity yet. Complete any practice, pattern, or debugger activity to build history.</p>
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
