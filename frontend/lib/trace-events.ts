export type TraceEventKind = 'comparison'|'swap'|'pointer_move'|'variable_change'|'condition'|'function_call'|'function_return'|'node_visit'|'edge_visit'|'runtime_error'|'state'|'array_read'|'array_write'|'warning'|'array_insert';

export type RawTraceStep = {
  step: number;
  line: number;
  type?: string;
  event?: string;
  array?: (number | null)[];
  active?: number[];
  vars?: Record<string, unknown>;
  changed_vars?: Record<string, unknown>;
  pointers?: Record<string, number | string>;
  read?: { target?: string; index?: number; value?: unknown };
  write?: { target?: string; index?: number; value?: unknown; previous_value?: unknown };
  condition?: { expression?: string; result?: boolean };
  warning?: string;
  socratic_hint?: string;
  explanation?: { what?: string; why?: string; code?: string; concept?: string };
  trace_mode?: string;
  trace_badge?: string;
  message?: string;
};

export type TraceEvent = RawTraceStep & { kind: TraceEventKind };

export function normalizeTraceStep(s: RawTraceStep): TraceEvent {
  const t = (s.event || s.type || '').toLowerCase();
  const m = (s.message || '').toLowerCase();
  let kind: TraceEventKind = 'state';

  if (s.warning || /warning|did not shrink|value lost/.test(m)) kind = 'warning';
  else if (/error|exception|out.of.bounds|indexerror/.test(m)) kind = 'runtime_error';
  else if (s.write || t === 'array_write' || t === 'write') kind = 'array_write';
  else if (s.read || t === 'array_read' || t === 'read') kind = 'array_read';
  else if (t === 'swap' || /swap/.test(m)) kind = 'swap';
  else if (s.condition || t === 'condition') kind = 'condition';
  else if (t === 'compare' || t === 'comparison' || /compare/.test(m)) kind = 'comparison';
  else if (t === 'insert' || t === 'array_insert' || /insert/.test(m)) kind = 'array_insert';
  else if (t === 'visit' || /visit/.test(m)) kind = 'node_visit';
  else if (/edge/.test(m)) kind = 'edge_visit';
  else if (/call/.test(m)) kind = 'function_call';
  else if (/return/.test(m)) kind = 'function_return';
  else if (s.changed_vars && Object.keys(s.changed_vars).length) kind = 'variable_change';
  else if (s.pointers || /left|right|mid|pointer|\bi\b|\bj\b/.test(m)) kind = 'pointer_move';

  return { ...s, kind };
}

export const normalizeTrace = (steps: RawTraceStep[] = []): TraceEvent[] => steps.map(normalizeTraceStep);
