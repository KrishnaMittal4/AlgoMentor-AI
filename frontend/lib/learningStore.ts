/**
 * Phase 4 — Learning Store
 * Central localStorage abstraction for all learning persistence.
 * Designed so Supabase can replace localStorage in Phase 5
 * without changing any UI component code.
 */

export type EventType =
  | 'PRACTICE_SUCCESS'
  | 'PRACTICE_FAILURE'
  | 'PREDICTION_CORRECT'
  | 'PREDICTION_INCORRECT'
  | 'PATTERN_CORRECT'
  | 'PATTERN_INCORRECT'
  | 'HINT_USED'
  | 'DEBUGGING_ERROR'
  | 'EDGE_CASE_FAILURE'
  | 'COMPLEXITY_MISUNDERSTANDING'
  | 'ALGORITHM_COMPLETED'
  | 'QUIZ_CORRECT'
  | 'QUIZ_INCORRECT';

export interface LearningEvent {
  event_type: EventType;
  algorithm: string;
  pattern?: string;
  concept?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  outcome?: 'success' | 'failure' | 'partial' | 'unknown';
  hints_used?: number;
  error_category?: string;
  score?: number;
  source_feature?: string;
  session_id?: string;
  metadata?: Record<string, unknown>;
}

export interface ActivityRecord {
  event_type: string;
  algorithm: string;
  pattern?: string;
  outcome?: string;
  source_feature?: string;
  timestamp: string;
}

export interface Weakness {
  weakness_type: string;
  related_algorithm?: string;
  related_pattern?: string;
  related_concept?: string;
  frequency: number;
  severity: 'low' | 'medium' | 'high';
  last_occurrence: string;
}

export interface Recommendation {
  algorithm?: string;
  pattern?: string;
  concept?: string;
  activity_type: string;
  difficulty: string;
  priority_score: number;
  reasons: string[];
  mastery_snapshot: number;
}

export interface RevisionPlanItem {
  topic: string;
  concept?: string;
  estimated_minutes: number;
  mastery_pct: number;
  reason: string;
  due: boolean;
  action: string;
}

export interface LearningAnalysisResult {
  session_id: string;
  algorithm: string;
  pattern?: string;
  concept?: string;
  updated_mastery: Record<string, number>;
  detected_weaknesses: Weakness[];
  needs_intervention: boolean;
  teaching_intervention?: {
    trigger: string;
    algorithm?: string;
    concept?: string;
    message: string;
    provider_used: string;
    socratic_question?: string;
  };
  recommendations: Recommendation[];
  revision_plan: RevisionPlanItem[];
  graph_trace: Array<{ node: string; status: string; ms: number }>;
}

export interface MistakeItem {
  id?: string;
  mistake_key: string;
  topic: string;
  pattern?: string;
  occurrence_count: number;
  recent_count: number;
  severity: 'low' | 'medium' | 'high';
  trend: 'new' | 'recurring' | 'improving' | 'chronic';
  title: string;
  description: string;
  remedy: string;
  last_context?: string;
}

export interface SkillMasteryItem {
  topic?: string;
  pattern?: string;
  title?: string;
  mastery_score: number;
  attempts_count: number;
  confidence_level: 'not_assessed' | 'low' | 'medium' | 'high';
  status: 'assessed' | 'not_assessed';
}

export interface LearnerProfile {
  readiness: {
    overall_score: number;
    topic_coverage_score: number;
    core_mastery_score: number;
    pattern_score: number;
    independent_rate_score: number;
    revision_retention_score: number;
    assessed_topics_count: number;
    total_core_topics: number;
    confidence: 'not_assessed' | 'calibrating' | 'confident';
  };
  topics: SkillMasteryItem[];
  patterns: SkillMasteryItem[];
  stats: {
    total_attempts: number;
    passed_attempts: number;
    independent_solves: number;
    hinted_solves: number;
    success_rate: number;
    independence_rate: number;
  };
  recent_attempts: Array<{
    id: string;
    problem_title: string;
    language: string;
    status: string;
    tests_passed: number;
    tests_total: number;
    estimated_time?: string;
    estimated_space?: string;
    pattern?: string;
    topic?: string;
    review_score?: number;
    created_at: string;
  }>;
}

export interface RoadmapTask {
  type: 'revision' | 'practice';
  title: string;
  topic: string;
  difficulty?: string;
  estimated_minutes: number;
  priority: 'high' | 'medium' | 'low';
  reason: string;
  action: string;
}

export interface PersonalizedRoadmap {
  title: string;
  total_time_minutes: number;
  tasks_count: number;
  tasks: RoadmapTask[];
  recommendations: Recommendation[];
  active_mistakes_focus: string[];
}

// ----------------------------------------------------------------
// Keys
// ----------------------------------------------------------------
const KEYS = {
  mastery:         'algomentor_mastery_v4',
  weaknesses:      'algomentor_weaknesses_v4',
  recommendations: 'algomentor_recommendations_v4',
  revisionPlan:    'algomentor_revision_plan_v4',
  activityHistory: 'algomentor_activity_history_v4',
} as const;

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

// ----------------------------------------------------------------
// Local helpers
// ----------------------------------------------------------------
function localGet<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function localSet(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota exceeded — ignore
  }
}

// ----------------------------------------------------------------
// Learning Store public API
// ----------------------------------------------------------------

export const learningStore = {
  /**
   * Submit a learning event to the backend LangGraph orchestrator.
   * Also caches the result locally for offline/instant access.
   */
  async submitEvent(event: LearningEvent): Promise<LearningAnalysisResult | null> {
    try {
      const res = await fetch(`${API_BASE}/learning/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
      });
      if (!res.ok) return null;
      const data: LearningAnalysisResult = await res.json();

      // Cache locally for instant reads
      if (data.updated_mastery && Object.keys(data.updated_mastery).length > 0) {
        const existing = localGet<Record<string, number>>(KEYS.mastery, {});
        localSet(KEYS.mastery, { ...existing, ...data.updated_mastery });
      }
      if (data.detected_weaknesses?.length) {
        localSet(KEYS.weaknesses, data.detected_weaknesses);
      }
      if (data.recommendations?.length) {
        localSet(KEYS.recommendations, data.recommendations);
      }
      if (data.revision_plan?.length) {
        localSet(KEYS.revisionPlan, data.revision_plan);
      }

      // Append to local activity history
      const history = localGet<ActivityRecord[]>(KEYS.activityHistory, []);
      history.push({
        event_type: event.event_type,
        algorithm: event.algorithm,
        pattern: event.pattern,
        outcome: event.outcome,
        source_feature: event.source_feature,
        timestamp: new Date().toISOString(),
      });
      localSet(KEYS.activityHistory, history.slice(-200));

      return data;
    } catch {
      // Network unavailable — record locally only
      const history = localGet<ActivityRecord[]>(KEYS.activityHistory, []);
      history.push({
        event_type: event.event_type,
        algorithm: event.algorithm,
        pattern: event.pattern,
        outcome: event.outcome,
        source_feature: event.source_feature,
        timestamp: new Date().toISOString(),
      });
      localSet(KEYS.activityHistory, history.slice(-200));
      return null;
    }
  },

  /** Get current mastery map (local cache, refreshed on every submitEvent). */
  getMastery(): Record<string, number> {
    return localGet<Record<string, number>>(KEYS.mastery, {});
  },

  /** Get mastery for a specific key (e.g. "algo:binary_search") */
  getMasteryForKey(key: string): number {
    return this.getMastery()[key] ?? 50;
  },

  getWeaknesses(): Weakness[] {
    return localGet<Weakness[]>(KEYS.weaknesses, []);
  },

  getRecommendations(): Recommendation[] {
    return localGet<Recommendation[]>(KEYS.recommendations, []);
  },

  getRevisionPlan(): RevisionPlanItem[] {
    return localGet<RevisionPlanItem[]>(KEYS.revisionPlan, []);
  },

  getActivityHistory(): ActivityRecord[] {
    return localGet<ActivityRecord[]>(KEYS.activityHistory, []);
  },

  /** Fetch fresh mastery from backend. */
  async fetchMastery(): Promise<Record<string, number>> {
    try {
      const res = await fetch(`${API_BASE}/learning/mastery`);
      if (!res.ok) return this.getMastery();
      const data = await res.json();
      const mastery = data.mastery as Record<string, number>;
      localSet(KEYS.mastery, mastery);
      return mastery;
    } catch {
      return this.getMastery();
    }
  },

  /** Fetch recommendations from backend. */
  async fetchRecommendations(): Promise<Recommendation[]> {
    try {
      const res = await fetch(`${API_BASE}/learning/recommendations`);
      if (!res.ok) return this.getRecommendations();
      const data = await res.json();
      const recs = data.recommendations as Recommendation[];
      localSet(KEYS.recommendations, recs);
      return recs;
    } catch {
      return this.getRecommendations();
    }
  },

  /** Fetch revision plan from backend. */
  async fetchRevisionPlan(): Promise<RevisionPlanItem[]> {
    try {
      const res = await fetch(`${API_BASE}/learning/revision`);
      if (!res.ok) return this.getRevisionPlan();
      const data = await res.json();
      const plan = data.plan as RevisionPlanItem[];
      localSet(KEYS.revisionPlan, plan);
      return plan;
    } catch {
      return this.getRevisionPlan();
    }
  },

  /** Mark a revision item done/skipped. */
  async completeRevisionItem(topic: string, action: 'complete' | 'skip' | 'reschedule'): Promise<void> {
    try {
      await fetch(`${API_BASE}/learning/revision/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, action }),
      });
    } catch { /* offline — ignore */ }
  },

  /** Fetch full unified learner profile (Phase 2). */
  async fetchLearnerProfile(): Promise<LearnerProfile | null> {
    try {
      const res = await fetch(`${API_BASE}/learning/profile`);
      if (!res.ok) return null;
      return (await res.json()) as LearnerProfile;
    } catch {
      return null;
    }
  },

  /** Fetch personalized daily roadmap & time budget (Phase 2). */
  async fetchRoadmap(): Promise<PersonalizedRoadmap | null> {
    try {
      const res = await fetch(`${API_BASE}/learning/roadmap`);
      if (!res.ok) return null;
      return (await res.json()) as PersonalizedRoadmap;
    } catch {
      return null;
    }
  },

  /** Fetch student mistake memory records (Phase 2). */
  async fetchMistakes(): Promise<{ mistakes: MistakeItem[]; summary: any } | null> {
    try {
      const res = await fetch(`${API_BASE}/learning/mistakes`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  /** Record outcome of revision attempt (Phase 2). */
  async recordRevisionResult(topic: string, outcome: 'remembered' | 'forgot' | 'skipped'): Promise<void> {
    try {
      await fetch(`${API_BASE}/learning/revision-result`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, outcome }),
      });
    } catch { /* offline — ignore */ }
  },

  /** Utility: overall mastery percentage across all tracked skills. */
  overallMasteryPct(): number {
    const mastery = this.getMastery();
    const vals = Object.values(mastery);
    if (!vals.length) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  },
};
