import { AlgorithmId, Step } from './traces';

export type TeachingBeatKind = 'focus' | 'reason' | 'action' | 'result';
export interface TeachingBeat {
  kind: TeachingBeatKind;
  english: string;
  hinglish: string;
  focusIndices?: number[];
  dimIndices?: number[];
}

export const TEACHING_BEAT_ALGORITHMS: AlgorithmId[] = [
  'binary', 'bubble', 'selection_sort', 'insertion_sort',
  'sliding_window', 'two_pointers', 'bfs', 'dfs'
];

const labels: Record<TeachingBeatKind, string> = {
  focus: 'Focus', reason: 'Why?', action: 'Action', result: 'Result'
};
export const teachingBeatLabel = (kind: TeachingBeatKind) => labels[kind];

function varsText(step: Step) {
  return Object.entries(step.vars).slice(0, 4).map(([k, v]) => `${k} = ${v}`).join(', ');
}

export function buildTeachingBeats(algId: AlgorithmId, step: Step): TeachingBeat[] {
  if (!TEACHING_BEAT_ALGORITHMS.includes(algId)) return [];
  const active = step.active || [];
  const dimmed = step.dimmed || [];
  const narration = step.narration || { english: step.message, hinglish: step.message };
  const focus: TeachingBeat = {
    kind: 'focus',
    english: active.length ? `Focus on the highlighted state. ${varsText(step)}` : `Focus on the current state. ${varsText(step)}`,
    hinglish: active.length ? `Highlighted state par focus karo. ${varsText(step)}` : `Current state par focus karo. ${varsText(step)}`,
    focusIndices: active,
    dimIndices: dimmed,
  };
  const reason: TeachingBeat = {
    kind: 'reason', english: narration.english, hinglish: narration.hinglish,
    focusIndices: active, dimIndices: dimmed,
  };

  let actionEn = step.message;
  let actionHi = step.message;
  if (algId === 'binary' && step.type === 'eliminate') {
    actionEn = 'Now remove the impossible half from the search space and move the boundary.';
    actionHi = 'Ab impossible half ko search space se hata kar boundary move karte hain.';
  } else if (['bubble','selection_sort','insertion_sort'].includes(algId) && step.type === 'swap') {
    actionEn = 'Now perform the swap and watch the array state change.';
    actionHi = 'Ab swap perform karo aur array ka state change dekho.';
  } else if (algId === 'sliding_window' && step.type === 'window') {
    actionEn = 'Now slide the window while reusing the previous window result.';
    actionHi = 'Ab previous result reuse karke window ko aage slide karte hain.';
  } else if (algId === 'two_pointers' && (step.type === 'compare' || step.type === 'eliminate')) {
    actionEn = 'Use the comparison to decide which pointer can safely move inward.';
    actionHi = 'Comparison se decide karte hain ki kaunsa pointer safely andar move karega.';
  } else if ((algId === 'bfs' || algId === 'dfs') && step.type === 'visit') {
    actionEn = algId === 'bfs' ? 'Visit this node, then continue in queue order.' : 'Visit this node, then continue deeper before backtracking.';
    actionHi = algId === 'bfs' ? 'Is node ko visit karke queue order mein continue karo.' : 'Is node ko visit karke pehle depth mein jao, phir backtrack karo.';
  }

  const action: TeachingBeat = {
    kind: step.type === 'done' || step.type === 'found' ? 'result' : 'action',
    english: actionEn, hinglish: actionHi, focusIndices: active, dimIndices: dimmed,
  };

  // Keep lessons compact: init/done states need two beats; operational states get three.
  return step.type === 'init' || step.type === 'done' || step.type === 'found'
    ? [focus, reason]
    : [focus, reason, action];
}
